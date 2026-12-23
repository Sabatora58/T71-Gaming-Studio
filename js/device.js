// T71 との対話(接続・読み出し・書き込み)をまとめたクラス。通信路(transport)は差し替え可能。
import * as P from './protocol.js';
import { $t } from './i18n.js';

const { CMD, EQ_GROUP } = P;
const GROUP_KEYS = ['usr', 'spk'];
const sleep = ms => new Promise(r => setTimeout(r, ms));

export class DeviceError extends Error {}

export class T71Device extends EventTarget {
  constructor(transport) {
    super();
    this.transport = transport;
    this.waiters = new Set();
    this.assembler = new P.EqPresetAssembler();
    this.busy = Promise.resolve();
    this.reset();
    transport.onReport = (id, body) => this.#onReport(id, body);
    transport.onClose = reason => this.#onClosed(reason);
  }

  reset() {
    this.connected = false;
    this.info = null;
    this.production = null;
    this.status = {};
    this.config = {};
    this.eq = { usr: { names: {} }, spk: { names: {} } };
    this.applying = false;
  }

  get firmware() { const v = this.info?.version; return v ? `${v.major}.${v.minor}.${v.revision}` : ''; }
  // USB の動作モード: 0=2.0ch 1=7.1ch 2=PS5 3=Switch
  get usbModeIndex() {
    const u = this.config.usb;
    if (!u) return -1;
    return u.chMode === 1 ? 1 : u.uacMode === 1 ? 2 : u.uacMode === 2 ? 3 : 0;
  }
  get is71() { return this.usbModeIndex === 1; }

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  #log(dir, cmd, data) { this.#emit('log', { dir, cmd, data, time: Date.now() }); }

  async #send(cmd, data) {
    if (!this.transport.isOpen) throw new DeviceError($t('T71 と接続されていません'));
    this.#log('tx', cmd, data ? Uint8Array.from(data) : new Uint8Array());
    await this.transport.send(P.frameCommand(cmd, data, this.transport.reportSize));
  }

  // 応答待ち。predicate が真を返したパケットで解決する。
  #wait(cmd, predicate = () => true, timeout = 2500) {
    let waiter;
    const promise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.waiters.delete(waiter); reject(new DeviceError($t('T71 からの応答がありません (0x{0})', [cmd.toString(16)]))); }, timeout);
      waiter = { cmd, predicate, resolve: v => { clearTimeout(timer); this.waiters.delete(waiter); resolve(v); } };
      this.waiters.add(waiter);
    });
    promise.catch(() => {});
    return promise;
  }

  async #request(cmd, data, rspCmd, predicate, timeout) {
    const w = this.#wait(rspCmd, predicate, timeout);
    await this.#send(cmd, data);
    return w;
  }

  // 書き込み系の処理が互いに割り込まないよう直列化する
  #exclusive(fn) {
    const run = this.busy.then(fn, fn);
    this.busy = run.catch(() => {});
    return run;
  }

  #onReport(reportId, body) {
    if (reportId !== 1) return;                         // 5 = デバッグ文字列、3 = ファームウェア更新用
    const pkt = P.unframeReport(body);
    if (!pkt) return;
    this.#log('rx', pkt.cmd, pkt.data);
    try { this.#handle(pkt.cmd, pkt.data); } catch (e) { this.#emit('error', { message: $t('受信データを解釈できません: {0}', [e.message]) }); }
    for (const w of [...this.waiters]) if (w.cmd === pkt.cmd && w.predicate(pkt.data)) w.resolve(pkt.data);
  }

  #handle(cmd, d) {
    switch (cmd) {
      case CMD.RspDevStatus: this.#mergeStatus(P.decodeStatus(d).parts); break;
      case CMD.RspDevConfig: this.#mergeConfig(P.decodeConfig(d).parts); break;
      case CMD.RspDevInfo: this.#notiDef(d, 0); break;
      case CMD.RspProductionData: if (d.length >= P.STRUCT.production.size) this.production = P.STRUCT.production.decode(d); break;
      case CMD.RspEqPreset: {
        const done = this.assembler.push(d);
        if (done) {
          const key = GROUP_KEYS[done.group];
          if (key) { this.eq[key].preset = P.decodeEqPreset(done.bytes); this.eq[key].presetBytes = done.bytes; this.#emit('change', { what: 'eq', group: key }); }
        }
        break;
      }
      case CMD.RspEqPresetName: {
        const n = P.decodePresetName(d);
        const key = n && GROUP_KEYS[n.group];
        if (key && this.eq[key].names[n.index] !== n.name) { this.eq[key].names[n.index] = n.name; this.#emit('change', { what: 'names', group: key }); }
        break;
      }
      case CMD.Notification:
        if (!d.length) break;
        if (d[0] < 0x80) this.#notiDef(d, 1);
        else if (!this.applying) this.#scheduleEqRefresh();
        break;
      case CMD.Warning: this.#emit('error', { message: $t('T71 から警告が届きました (コード {0})', [d[0]]) }); break;
      case CMD.Disconnect: this.#emit('error', { message: $t('T71 側から切断されました') }); this.disconnect(); break;
      default: break;
    }
  }

  #notiDef(d, offset) {
    if (d.length - offset < 1) return;
    let p = offset;
    const mask = d[p++];
    if (mask & 1) { const s = P.decodeStatus(d, p); p += s.consumed; this.#mergeStatus(s.parts); }
    if (mask & 2) this.#mergeConfig(P.decodeConfig(d, p).parts);
  }

  // 本体の処理(2.0ch / 7.1ch)が切り替わると、読み書きの対象になる USR EQ も入れ替わるので読み直す
  #mergeStatus(parts) {
    const prev = this.status.aud?.procMode;
    Object.assign(this.status, parts);
    this.#emit('change', { what: 'status' });
    if (this.connected && !this.applying && prev !== undefined && parts.aud && (parts.aud.procMode & 3) !== (prev & 3)) this.#scheduleEqRefresh();
  }

  #mergeConfig(parts) {
    const { eq, ...rest } = parts;
    const prevMode = this.config.usb?.chMode;
    // 本体は同じ内容の設定通知を繰り返し送ってくることがある。中身が変わったときだけ画面へ知らせる
    const snapshot = () => JSON.stringify([this.config, GROUP_KEYS.map(g => [this.eq[g].groupCfg, this.eq[g].presetCfg])]);
    const before = snapshot();
    Object.assign(this.config, rest);
    if (eq) for (const g of GROUP_KEYS) Object.assign(this.eq[g], eq[g]);
    if (snapshot() !== before) this.#emit('change', { what: 'config' });
    if (prevMode !== undefined && rest.usb && rest.usb.chMode !== prevMode) this.#scheduleEqRefresh();
  }

  #scheduleEqRefresh() {
    clearTimeout(this.eqTimer);
    this.eqTimer = setTimeout(() => { if (this.connected) this.refreshEq().catch(() => {}); }, 250);
  }

  #onClosed(reason) {
    const was = this.connected;
    clearTimeout(this.eqTimer);
    this.reset();
    if (was) this.#emit('disconnected', { reason });
  }

  // ------------------------------------------------------------ 接続
  async connect() {
    await this.transport.open();
    this.assembler = new P.EqPresetAssembler();
    const raw = await this.#request(CMD.InitReq, P.build.init(), CMD.RspInitData, undefined, 4000);
    const init = P.decodeInit(raw);
    if (!init.ok) throw new DeviceError($t('T71 が接続要求を拒否しました'));
    if (init.deviceId !== P.DEVICE_ID_T71) throw new DeviceError($t('対応していない機種です (ID 0x{0})。このツールは Qudelix-T71 専用です', [init.deviceId.toString(16)]));
    this.info = init;
    Object.assign(this.status, init.status);
    await this.#send(CMD.ReqProductionData).catch(() => {});
    await this.refreshConfig();
    const missing = 0x7f & ~init.statusMask;
    if (missing) await this.refreshStatus(missing);
    this.connected = true;
    await this.refreshEq();
    this.#emit('change', { what: 'connected' });
    return this;
  }

  async disconnect() {
    try { if (this.transport.isOpen && this.connected) await this.#send(CMD.Disconnect); } catch { /* 既に抜かれている */ }
    await this.transport.close().catch(() => {});
    this.#onClosed('user');
  }

  async refreshConfig() {
    for (const mask of P.splitMask(P.configItems(), 0xff)) await this.#request(CMD.ReqDevConfig, [mask], CMD.RspDevConfig, d => d[0] === mask);
  }
  async refreshStatus(wanted = 0x7f) {
    for (const mask of P.splitMask(P.statusItems(), wanted)) await this.#request(CMD.ReqDevStatus, [mask], CMD.RspDevStatus, d => d[0] === mask);
  }

  async refreshEq() {
    for (const key of GROUP_KEYS) await this.#readOneEq(key);
    await this.refreshNames();
  }

  async refreshNames() {
    let changed = false;
    for (const key of GROUP_KEYS) {
      const mask = this.eq[key].presetCfg?.nameMask ?? 0;
      const prev = this.eq[key].names ?? {};
      const names = {};
      for (let i = 0; i < 20; i++) {
        if (!(mask & (1 << i))) continue;
        // USB モード切り替え直後などは、名前があるのに空で返る・応答が無いことがある。少し待って読み直す。
        let name = '';
        for (let attempt = 0; attempt < 3 && !name; attempt++) {
          if (attempt) await sleep(350);
          try {
            const d = await this.#request(CMD.ReqEqPresetName, [EQ_GROUP[key], i], CMD.RspEqPresetName, r => r[0] === EQ_GROUP[key] && r[1] === i, 1500);
            name = P.decodePresetName(d)?.name ?? '';
          } catch { /* 応答なし: 再試行 */ }
        }
        names[i] = name || prev[i] || '';
      }
      if (JSON.stringify(names) !== JSON.stringify(prev)) changed = true;
      this.eq[key].names = names;
    }
    if (changed) this.#emit('change', { what: 'names' });
  }

  // 現在のモードで本体が受け付けるチャンネル数
  expectedChannels(key) { return this.eq[key].preset?.nCh ?? (key === 'usr' ? (this.is71 ? 5 : 1) : 2); }
  // n 系統の USR EQ をいま書き込めるか(7.1ch 用は、USB モードが 7.1ch なら一時的に固定して書ける)
  canWriteUsr(n) { return n === this.expectedChannels('usr') || (n === 5 && this.usbModeIndex === 1); }
  customSlotCount(key) { return key === 'usr' ? 10 : (this.expectedChannels('spk') === 2 ? 20 : 5); }

  // ------------------------------------------------------------ EQ の書き込み
  /**
   * EQ を本体へ書き込み、読み戻して一致を確認する。
   * preset: decodeEqPreset と同じ形。opts.enable / opts.headroom(dB) は省略時現状維持。
   * opts.save = { slot, name } を付けると、書き込んだ直後に本体のカスタム枠へも保存する
   * (7.1ch 用を一時的な固定で書くときも、固定を戻す前に保存するので、確実に書いた内容が枠に入る)。
   */
  applyEq(key, preset, opts = {}) {
    return this.#exclusive(async () => {
      // USB モードが 7.1ch でも、7.1ch 処理への固定がオフで 7.1ch の音声が流れていないと本体は 2.0ch 処理になり、
      // 7.1ch 用の USR EQ を読み書きできない。その場合は一時的に固定して書き込み、終わったら固定を元に戻す。
      let restoreLock = false;
      if (key === 'usr' && preset.channels.length === 5 && this.expectedChannels('usr') !== 5 && this.usbModeIndex === 1 && !this.config.usb?.chLock) {
        restoreLock = true;
        await this.#enterSurroundProcessing();
      }
      try {
        if (opts.save) this.#checkSlot(key, opts.save.slot, opts.save.name);
        const ok = await this.#writeEq(key, preset, opts);
        if (opts.save) await this.#saveSlot(key, opts.save.slot, opts.save.name);
        return ok;
      } finally {
        if (restoreLock) {
          try { await this.#send(CMD.SetUsbChLock, [0]); await sleep(250); await this.refreshConfig(); } catch { /* 切断された場合など。固定がオンのまま残るだけで害はない */ }
        }
      }
    });
  }

  async #enterSurroundProcessing() {
    await this.#send(CMD.SetUsbChLock, [1]);
    for (let i = 0; i < 8; i++) {
      await sleep(500);
      try { await this.refreshConfig(); await this.#readOneEq('usr'); } catch { continue; }
      if (this.expectedChannels('usr') === 5) return;
    }
    await this.#send(CMD.SetUsbChLock, [0]).catch(() => {});
    throw new DeviceError($t('7.1ch 処理へ切り替えられませんでした。7.1ch の音声を再生している状態でもう一度お試しください'));
  }

  async #writeEq(key, preset, opts) {
    const group = EQ_GROUP[key];
    const want = this.expectedChannels(key);
    if (preset.channels.length !== want) {
      throw new DeviceError($t('この EQ は {0} チャンネル用ですが、T71 は現在 {1} チャンネルの状態です(USB モードを確認してください)', [preset.channels.length, want]));
    }
    const cur = this.eq[key].groupCfg ?? { ver: 1, headroom: 0, presetIdx: 0, enable: 1, invMask: 0, _rsv1: 0 };
    const cfg = {
      ...cur,
      enable: opts.enable === undefined ? cur.enable : (opts.enable ? 1 : 0),
      headroom: opts.headroom === undefined ? cur.headroom : Math.round(Math.min(12, Math.max(-12, opts.headroom)) * 10),
      presetIdx: P.PRESET_INDEX.UNKNOWN,
    };
    const bytes = P.encodeEqPreset(preset);
    this.applying = true;
    try {
      await this.#send(CMD.SetDevConfig, P.build.eqGroupConfig(group, cfg));
      for (const chunk of P.chunkEqPreset(group, bytes)) await this.#send(CMD.SetEqPreset, chunk);
      await sleep(120);
      await this.refreshConfig();
      await this.#readOneEq(key);
    } finally { this.applying = false; }
    const got = this.eq[key].presetBytes;
    if (!got || P.hex(got) !== P.hex(bytes)) throw new DeviceError($t('書き込んだ EQ と T71 から読み戻した EQ が一致しません。もう一度お試しください'));
    if (this.eq[key].groupCfg?.enable !== cfg.enable) throw new DeviceError($t('EQ の有効/無効が T71 に反映されませんでした'));
    return true;
  }

  async #readOneEq(key) {
    const done = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.removeEventListener('change', on); reject(new DeviceError($t('EQ データを読み戻せませんでした'))); }, 3000);
      const on = e => { if (e.detail.what === 'eq' && e.detail.group === key) { clearTimeout(timer); this.removeEventListener('change', on); resolve(); } };
      this.addEventListener('change', on);
    });
    done.catch(() => {});
    await this.#send(CMD.ReqEqPreset, [1 << EQ_GROUP[key]]);
    return done;
  }

  setEqEnable(key, on) {
    return this.#exclusive(async () => {
      await this.#send(CMD.SetEqEnable, P.build.eqByte(EQ_GROUP[key], on ? 1 : 0));
      await sleep(120); await this.refreshConfig();
    });
  }

  // index: 0〜21 = 内蔵プリセット、22〜 = カスタム枠
  loadPreset(key, index) {
    return this.#exclusive(async () => {
      this.applying = true;
      try {
        await this.#send(CMD.LoadEqPreset, P.build.eqByte(EQ_GROUP[key], index));
        await sleep(200); await this.refreshConfig(); await this.#readOneEq(key);
      } finally { this.applying = false; }
    });
  }

  // 現在の EQ をカスタム枠(slot: 0 始まり)へ保存し、名前を付ける
  savePreset(key, slot, name) {
    return this.#exclusive(async () => { this.#checkSlot(key, slot, name); await this.#saveSlot(key, slot, name); });
  }
  #checkSlot(key, slot, name) {
    if (!(Number.isInteger(slot) && slot >= 0 && slot < this.customSlotCount(key))) throw new DeviceError($t('保存先の番号が範囲外です'));
    if (!String(name ?? '').trim()) throw new DeviceError($t('保存する名前を入力してください'));
  }
  async #saveSlot(key, slot, name) {
    const group = EQ_GROUP[key];
    await this.#send(CMD.SaveEqPreset, P.build.eqByte(group, P.PRESET_INDEX.Custom1 + slot));
    await sleep(150);
    await this.#send(CMD.SetEqPresetName, P.build.eqPresetName(group, slot, String(name).trim()));
    await sleep(200);
    await this.refreshConfig(); await this.refreshNames();
  }

  deletePresetName(key, slot) {
    return this.#exclusive(async () => {
      await this.#send(CMD.SetEqPresetName, P.build.eqPresetName(EQ_GROUP[key], slot, ''));
      await sleep(200); await this.refreshConfig(); await this.refreshNames();
    });
  }

  // ------------------------------------------------------------ 音量・本体設定
  // ch: 1..8 = FL,FR,C,LFE,BL,BR,SL,SR。dB は -80〜0。マスター音量(ch 0)は安全のため扱わない。
  setChannelVolume(ch, dB) {
    return this.#exclusive(async () => {
      if (!(ch >= 1 && ch <= 8)) throw new DeviceError($t('チャンネル番号が範囲外です'));
      const v = Math.min(0, Math.max(-80, Math.round(dB * 2) / 2));
      await this.#send(CMD.SetVolume, P.build.sinkChannelVolume(ch, v));
    });
  }
  async applyChannelVolumes(list) {
    for (let i = 0; i < 8; i++) if (Number.isFinite(list[i])) await this.setChannelVolume(i + 1, list[i]);
    await sleep(150); await this.refreshStatus(P.STATUS_MASK.vol);
  }
  setBassBoost(level) {
    return this.#exclusive(async () => { await this.#send(CMD.SetVolume, P.build.bassBoost(level)); await sleep(150); await this.refreshStatus(P.STATUS_MASK.vol); });
  }

  // 音量まわりの小さな設定。送ったあと状態を読み直し、本体が受け付けた値を画面に出す
  #volumeCommand(payload) {
    return this.#exclusive(async () => { await this.#send(CMD.SetVolume, payload); await sleep(150); await this.refreshStatus(P.STATUS_MASK.vol); });
  }
  // 本体音量の上限(dB、-40〜0)。上げる方向には使わない
  setVolumeLimit(dB) { return this.#volumeCommand(P.build.volumeLimit(Math.min(0, Math.max(-40, Math.round(dB))))); }
  setMasterMute(on) { return this.#volumeCommand(P.build.channelMute(0, on)); }
  setMicVolume(dB) { return this.#volumeCommand(P.build.micVolume(Math.min(12, Math.max(-12, Math.round(dB * 2) / 2)))); }
  setMicMute(on) { return this.#volumeCommand(P.build.micMute(on)); }

  // クロスフィード(USR EQ の一部。index: 0=前 1=後、value: 0〜50)。EQ が無効だと本体は受け付けない
  setCrossfeed(index, value) {
    return this.#exclusive(async () => {
      if (index !== 0 && index !== 1) throw new DeviceError($t('チャンネル番号が範囲外です'));
      await this.#send(CMD.SetEqXfeed, P.build.eqXfeed(EQ_GROUP.usr, index, value));
      await sleep(150); await this.#readOneEq('usr');
    });
  }

  // 画面の向き(0 か 180 度)
  setScreenRotate(degrees) {
    return this.#exclusive(async () => { const v = degrees ? 180 : 0; await this.#send(CMD.SetScreenRotate, [v >> 8, v & 255]); await sleep(200); await this.refreshConfig(); });
  }

  // 1 バイト引数の設定コマンド(DAC フィルターなど)
  setByte(cmd, value) {
    return this.#exclusive(async () => { await this.#send(cmd, [value & 255]); await sleep(200); await this.refreshConfig(); });
  }

  // USB モードの切り替え。T71 は USB を再接続するため、いったん切断される。
  setUsbMode(modeIdx) {
    return this.#exclusive(async () => {
      if (!(modeIdx >= 0 && modeIdx <= 3)) throw new DeviceError($t('モード番号が範囲外です'));
      await this.#send(CMD.SetUsbMode, P.build.usbMode(modeIdx, this.config.usb?.fsMode ?? 2));
    });
  }
}
