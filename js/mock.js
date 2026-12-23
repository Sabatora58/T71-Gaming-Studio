// 実機の代わりに応答する模擬 T71(デモモードと自動テスト用)。
// 応答の形はファームウェア v1.5.9 の実機で観測したものに合わせている。
import * as P from './protocol.js';

const { CMD, STRUCT } = P;

function defaults() {
  const volBlock = pre => ({
    [pre + 'maxCh_dB60']: 0, [pre + 'master_dB60']: -1200, [pre + 'limit_dB60']: 0,
    [pre + 'ch_dB60']: Array(8).fill(0), [pre + 'trim_dB10']: Array(8).fill(0),
    [pre + 'masterMute']: 0, [pre + 'chMuteMask']: 0, [pre + 'lfeBoost']: 0, [pre + '_rsv']: 0,
  });
  return {
    version: { major: 1, minor: 5, revision: 9, year: 26, month: 3, day: 4, hour: 0, min: 0, sec: 0, _rsv: 0 },
    status: {
      sys: { armClock: 0, dspClock: 0, powerSource: 0, errCode: 0, errArg: 0, crashed: 0, _rsv: 0 },
      batt: { voltage: 4100, level: 87, _rsv1: 0, current: 0, logIndex: 0, _rsv2: 0, vin: 1, charging: 0, chgCurrent: 0, chgEnable: 1, _rsv3: 0, battTemp10: 285, dieTemp10: 310 },
      usb: { speed: 2, attach: 1, enumerated: 1, activeSpeaker: 1, activeMic: 0, chMode: 0, fsMode: 2, uacMode: 0, chgMode: 0, bitMode: 2, _rsv: 0 },
      aud: { state: 1, nCh: 2, fs: 48000, procMode: 4, outMode: 1, chBitmap: 3, bitPerSample: 32, _rsv1: 0, rms: Array(8).fill(0), rxCbufSpace: 0, txCbufData: 0, isDoP: 0, _rsv2: 0 },
      lcd: { viewIdx: 0, on: 1, _rsv: 0 },
      vol: { ...volBlock('src_'), ...volBlock('snk_'), micSrc_dB60: 0, micSrc_mute: 0, micSrc__rsv: 0, micSnk_dB60: 0, micSnk_mute: 0, micSnk__rsv: 0, vrms_x1000: 120, mode: 0, _rsv: 0 },
      playTime: { timeInSec: 3600 * 42 },
    },
    config: {
      sys: { ver: 2, powerSource: 0, btnBrightness: 50, _rsv1: 0 },
      batt: { ver: 4, logIndex: 0, logNData: 0, chgEnable: 1, chgLimit: 0, _rsv: 0 },
      usb: { ver: 5, fsMode: 2, chMode: 0, uacMode: 0, chLock: 0, modeHotKeyMask: 3, bitMode: 1 },
      aud: { ver: 1, procMode: 4, chMode: 0, outSel: 7, enAGND: 0, _rsv1: 0, xfeedLevel: 0, qxGainL: 0, qxGainH: 0, qxTrimL: 0, qxTrimH: 0, impedance: 320, sensitivity: 1000, _rsv2: 0 },
      lcd: { ver: 3, rotateDegree: 0, brightness: 100, onAtEvent: 1, _rsv1: 0, onTimeInSec: [600, 30, 30], _rsv2: 0 },
      dac: { ver: 6, outPwr: 0, extSMPS: 1, extSMPS_stat: 1, clkGear: 1, clkGear_stat: 0, enThdComp: 0, thdMode: 0, enHpaHiq: 0, enHpaHiq_stat: 1, filterType: 0, OSR: 0, profile: 1, profile_stat: 1, chSwap: 0, firBypass: 0, ampAlwaysOn: 1, _rsv: 0 },
    },
    eq: [0, 1].map(g => ({
      groupCfg: { ver: 1, headroom: 0, presetIdx: 0, enable: g === 0 ? 1 : 0, invMask: 0, _rsv1: 0 },
      presetCfg: { ver: 6, nameMask: 0, _rsv1: 0 },
      names: {}, slots: {},
    })),
  };
}

export class MockTransport {
  constructor({ delay = 5 } = {}) {
    this.reportSize = 127;
    this.isOpen = false;
    this.delay = delay;
    this.sent = [];                                   // テストから送信内容を検査するための記録
    this.dev = defaults();
    this.presets = [P.flatPreset(1), P.flatPreset(2)];
    this.usrByMode = { 0: P.flatPreset(1), 1: P.flatPreset(5) };
    this.assembler = new P.EqPresetAssembler();
    this.playing71 = true;                            // 7.1ch の音声が流れているか(false だと固定オフ時に 2.0ch 処理になる)
    this.onReport = () => {};
    this.onClose = () => {};
  }
  // 本体の処理モードを決め直し、USR EQ をそのモード用のものに入れ替える
  syncProcessing() {
    const usb = this.dev.config.usb;
    const surround = usb.chMode === 1 && (usb.chLock === 1 || this.playing71);
    this.usrByMode[this.presets[0].nCh === 5 ? 1 : 0] = this.presets[0];
    this.presets[0] = this.usrByMode[surround ? 1 : 0];
    this.dev.status.aud.procMode = (this.dev.status.aud.outMode << 2) | (surround ? 3 : 0);
    // 実機と同じく、音声が来ているチャンネルをビットで示す(7.1ch 再生中 255 / ステレオ 3)
    const playing71 = usb.chMode === 1 && this.playing71;
    Object.assign(this.dev.status.aud, { chBitmap: playing71 ? 255 : 3, nCh: playing71 ? 8 : 2 });
  }
  async open() { this.isOpen = true; }
  async close() { this.isOpen = false; }

  async send(body) {
    if (!this.isOpen) throw new Error('mock closed');
    const pkt = P.unframeReport(body);
    if (!pkt) throw new Error('mock: malformed report');
    this.sent.push({ cmd: pkt.cmd, data: pkt.data });
    setTimeout(() => { if (this.isOpen) this.#handle(pkt.cmd, pkt.data); }, this.delay);
  }

  #reply(cmd, data) {
    const body = P.frameCommand(cmd, data, this.reportSize);
    setTimeout(() => { if (this.isOpen) this.onReport(1, body); }, this.delay);
  }

  #statusBytes(mask) {
    const out = [mask];
    const order = [['sys', 'stsSys'], ['batt', 'stsBatt'], ['usb', 'stsUsb'], ['aud', 'stsAud'], ['lcd', 'stsLcd'], ['vol', 'stsVol'], ['playTime', 'playTime']];
    for (const [k, s] of order) if (mask & P.STATUS_MASK[k]) out.push(...STRUCT[s].encode(this.dev.status[k]));
    return Uint8Array.from(out).subarray(0, P.MAX_PACKET);      // 実機同様、収まらない分は切り捨てる
  }
  #configBytes(mask) {
    const out = [mask];
    for (const [k, s] of [['sys', 'cfgSys'], ['batt', 'cfgBatt'], ['usb', 'cfgUsb'], ['aud', 'cfgAud'], ['lcd', 'cfgLcd'], ['dac', 'cfgDac']]) {
      if (mask & P.CONFIG_MASK[k]) out.push(...STRUCT[s].encode(this.dev.config[k]));
    }
    if (mask & P.CONFIG_MASK.eq) {
      for (const g of [0, 1]) out.push(g, ...STRUCT.eqGroupCfg.encode(this.dev.eq[g].groupCfg), ...STRUCT.eqPresetCfg.encode(this.dev.eq[g].presetCfg));
    }
    return Uint8Array.from(out);
  }
  // 通知の並び: [通知ID, 2=設定, 設定ブロック]
  #notifyConfig(mask) { this.#reply(CMD.Notification, Uint8Array.from([0, 2, ...this.#configBytes(mask)])); }

  #handle(cmd, d) {
    const dev = this.dev;
    switch (cmd) {
      case CMD.InitReq: {
        const mask = 0x5f;
        this.#reply(CMD.RspInitData, Uint8Array.from([0x01, 0x00, 3, ...STRUCT.version.encode(dev.version), 0, 0, 0, 0, ...this.#statusBytes(mask)]));
        break;
      }
      case CMD.ReqDevStatus: this.#reply(CMD.RspDevStatus, this.#statusBytes(d[0])); break;
      case CMD.ReqDevConfig: this.#reply(CMD.RspDevConfig, this.#configBytes(d[0])); break;
      case CMD.ReqProductionData: this.#reply(CMD.RspProductionData, new Uint8Array(16)); break;
      case CMD.ReqEqPreset:
        for (const g of [0, 1]) if (d[0] & (1 << g)) for (const c of P.chunkEqPreset(g, P.encodeEqPreset(this.presets[g]))) this.#reply(CMD.RspEqPreset, c);
        break;
      case CMD.SetDevConfig:
        if (d[0] === P.CONFIG_MASK.eq && d[1] <= 1) dev.eq[d[1]].groupCfg = STRUCT.eqGroupCfg.decode(d, 2);
        break;
      case CMD.SetEqPreset: {
        const done = this.assembler.push(d);
        if (done && done.group <= 1) {
          const p = P.decodeEqPreset(done.bytes);
          if (p.nCh === this.presets[done.group].nCh) this.presets[done.group] = p;   // 実機もモードと合わない段数は受け付けない想定
        }
        break;
      }
      case CMD.SetEqEnable: dev.eq[d[0]].groupCfg.enable = d[1] ? 1 : 0; this.#notifyConfig(P.CONFIG_MASK.eq); break;
      case CMD.SaveEqPreset: {
        const g = d[0], slot = d[1] - P.PRESET_INDEX.Custom1;
        if (slot >= 0 && slot < 20) { dev.eq[g].slots[slot] = P.encodeEqPreset(this.presets[g]); dev.eq[g].groupCfg.presetIdx = d[1]; }
        break;
      }
      case CMD.LoadEqPreset: {
        const g = d[0], slot = d[1] - P.PRESET_INDEX.Custom1;
        const nCh = this.presets[g].nCh;
        if (slot >= 0 && dev.eq[g].slots[slot]) this.presets[g] = P.decodeEqPreset(dev.eq[g].slots[slot]);
        else if (d[1] === 0) this.presets[g] = P.flatPreset(nCh);
        dev.eq[g].groupCfg.presetIdx = d[1];
        break;
      }
      case CMD.SetEqPresetName: {
        const g = d[0], slot = d[1], len = d[2];
        if (len) { dev.eq[g].names[slot] = d.slice(3, 3 + len); dev.eq[g].presetCfg.nameMask |= 1 << slot; }
        else { delete dev.eq[g].names[slot]; dev.eq[g].presetCfg.nameMask &= ~(1 << slot); }
        break;
      }
      case CMD.ReqEqPresetName: {
        const raw = dev.eq[d[0]].names[d[1]] ?? new Uint8Array();
        this.#reply(CMD.RspEqPresetName, Uint8Array.from([d[0], d[1], raw.length, ...raw]));
        break;
      }
      case CMD.SetVolume: {
        const v = dev.status.vol;
        if (d[0] === P.VOL_TYPE.sink && d[1] >= 1 && d[1] <= 8) { const raw = (d[2] << 8) | d[3]; v.snk_ch_dB60[d[1] - 1] = raw >= 0x8000 ? raw - 0x10000 : raw; }
        else if (d[0] === P.VOL_TYPE.bassBoost) v.snk_lfeBoost = d[2];
        else if (d[0] === P.VOL_TYPE.limit) { const raw = (d[2] << 8) | d[3]; v.snk_limit_dB60 = raw >= 0x8000 ? raw - 0x10000 : raw; }
        else if (d[0] === P.VOL_TYPE.micSink) { const raw = (d[2] << 8) | d[3]; v.micSnk_dB60 = raw >= 0x8000 ? raw - 0x10000 : raw; }
        else if (d[0] === P.VOL_TYPE.micMute) v.micSnk_mute = d[2] ? 1 : 0;
        else if (d[0] === P.VOL_TYPE.mute) {
          if (d[1] === 0) v.snk_masterMute = d[2] ? 1 : 0;
          else v.snk_chMuteMask = d[2] ? v.snk_chMuteMask | (1 << (d[1] - 1)) : v.snk_chMuteMask & ~(1 << (d[1] - 1));
        }
        break;
      }
      case CMD.SetUsbMode: {
        const usb = dev.config.usb;
        usb.uacMode = d[0]; usb.chMode = d[1]; usb.fsMode = d[2];
        dev.status.usb.chMode = usb.chMode; dev.status.usb.uacMode = usb.uacMode;
        dev.status.aud.nCh = usb.chMode ? 8 : 2;
        dev.config.aud.chMode = usb.chMode ? 3 : 0;
        this.syncProcessing();
        // 実機は USB を再接続する
        setTimeout(() => { if (this.isOpen) { this.isOpen = false; this.onClose('usb-mode'); } }, this.delay * 2);
        break;
      }
      case CMD.SetEqXfeed: {
        // 実機と同じく、EQ が有効なときだけ受け付ける
        if (d[0] === 0 && dev.eq[0].groupCfg.enable) { const v = (d[3] << 8) | d[4]; if (d[1] & 1) this.presets[0].xfeedFront = v; if (d[1] & 2) this.presets[0].xfeedBack = v; }
        break;
      }
      case CMD.SetScreenRotate: dev.config.lcd.rotateDegree = (d[0] << 8) | d[1]; this.#notifyConfig(P.CONFIG_MASK.lcd); break;
      case CMD.SetVolumeMode: dev.status.vol.mode = d[0] & 1; break;
      case CMD.SetDacFilter: dev.config.dac.filterType = d[0]; this.#notifyConfig(P.CONFIG_MASK.dac); break;
      case CMD.SetDacOutPwr: dev.config.dac.outPwr = d[0] & 1; this.#notifyConfig(P.CONFIG_MASK.dac); break;
      case CMD.SetDacProfile: dev.config.dac.profile = dev.config.dac.profile_stat = d[0] & 3; this.#notifyConfig(P.CONFIG_MASK.dac); break;
      case CMD.SetDacSwap: dev.config.dac.chSwap = d[0] & 1; this.#notifyConfig(P.CONFIG_MASK.dac); break;
      case CMD.SetUsbChLock: dev.config.usb.chLock = d[0] & 15; this.syncProcessing(); this.#notifyConfig(P.CONFIG_MASK.usb); break;
      case CMD.SetScreenBrightness: dev.config.lcd.brightness = d[0]; this.#notifyConfig(P.CONFIG_MASK.lcd); break;
      case CMD.SetButtonBrightness: dev.config.sys.btnBrightness = d[0]; this.#notifyConfig(P.CONFIG_MASK.sys); break;
      case CMD.Disconnect: default: break;
    }
  }
}
