// プロファイル(USR EQ + SPK EQ + 7.1ch 個別音量のまとめ)の保存形式と、テキスト形式 EQ の読み書き。
import { FILTER, FILTER_CODE, EQ_TYPE, EQ_LIMITS, DEFAULT_FC, flatChannel } from './protocol.js';
import { $t } from './i18n.js';

export const PROFILE_FORMAT = 't71studio-profile';
export const BUNDLE_FORMAT = 't71studio-bundle';
export const PROFILE_VERSION = 1;

export class ProfileError extends Error {}

const num = (v, lo, hi, what) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < lo || n > hi) throw new ProfileError($t('{0} の値が不正です({1})。{2}〜{3} の範囲で指定してください', [what, v, lo, hi]));
  return n;
};

function normBand(x, where) {
  if (!x || typeof x !== 'object') throw new ProfileError($t('{0}: バンドの形式が不正です', [where]));
  let type = x.type;
  if (typeof type === 'string') type = FILTER_CODE.indexOf(type.toUpperCase());
  if (!Number.isInteger(type) || type < FILTER.Bypass || type > FILTER.Peak) throw new ProfileError($t('{0}: フィルターの種類が不正です({1})', [where, x.type]));
  const out = {
    type,
    freq: Math.round(num(x.freq, EQ_LIMITS.freq.min, EQ_LIMITS.freq.max, $t('{0} 周波数', [where]))),
    gain: num(x.gain, EQ_LIMITS.gain.min, EQ_LIMITS.gain.max, $t('{0} ゲイン', [where])),
    q: num(x.q, EQ_LIMITS.q.min, EQ_LIMITS.q.max, `${where} Q`),
  };
  if (Number.isInteger(x.pad) && x.pad >= 0 && x.pad < 32) out.pad = x.pad;
  return out;
}

// 外部から来た EQ データを検証し、本体へ書ける形(10 バンド固定)に整える
export function normalizePreset(p, where = 'EQ') {
  if (!p || typeof p !== 'object' || !Array.isArray(p.channels) || !p.channels.length) throw new ProfileError($t('{0}: チャンネルのデータがありません', [where]));
  if (p.channels.length > EQ_LIMITS.maxCh) throw new ProfileError($t('{0}: チャンネル数が多すぎます({1})', [where, p.channels.length]));
  const channels = p.channels.map((c, ci) => {
    if (!c || !Array.isArray(c.bands)) throw new ProfileError($t('{0} ch{1}: バンドのデータがありません', [where, ci + 1]));
    if (c.bands.length > EQ_LIMITS.bands) throw new ProfileError($t('{0} ch{1}: バンドは {2} 個までです({3} 個あります)', [where, ci + 1, EQ_LIMITS.bands, c.bands.length]));
    const bands = c.bands.map((x, bi) => normBand(x, $t('{0} ch{1} バンド{2}', [where, ci + 1, bi + 1])));
    while (bands.length < EQ_LIMITS.bands) bands.push({ type: FILTER.Bypass, freq: DEFAULT_FC[bands.length], gain: 0, q: 1.414 });
    return { preGain: num(c.preGain ?? 0, EQ_LIMITS.preGain.min, EQ_LIMITS.preGain.max, $t('{0} ch{1} プリアンプ', [where, ci + 1])), bands };
  });
  return {
    nCh: channels.length, nBand: EQ_LIMITS.bands,
    type: p.type === EQ_TYPE.GEQ ? EQ_TYPE.GEQ : EQ_TYPE.PEQ,
    muteMask: Number.isInteger(p.muteMask) ? p.muteMask & 0xff : 0,
    xfeedFront: Math.round(num(p.xfeedFront ?? 0, 0, EQ_LIMITS.xfeed.max, $t('{0} クロスフィード(前)', [where]))),
    xfeedBack: Math.round(num(p.xfeedBack ?? 0, 0, EQ_LIMITS.xfeed.max, $t('{0} クロスフィード(後)', [where]))),
    impedance: num(p.impedance ?? 0, 0, 1000, $t('{0} インピーダンス', [where])),
    sensitivity: num(p.sensitivity ?? 0, 0, 150, $t('{0} 感度', [where])),
    unusedPreGain10: Array.isArray(p.unusedPreGain10) ? p.unusedPreGain10.slice(0, 8).map(v => Math.round(num(v, -32768, 32767, $t('予備値')))) : [],
    channels,
  };
}

function normGroup(g, where) {
  if (g === undefined || g === null) return null;
  return {
    enable: g.enable !== false,
    headroom: num(g.headroom ?? 0, EQ_LIMITS.headroom.min, EQ_LIMITS.headroom.max, $t('{0} ヘッドルーム', [where])),
    preset: normalizePreset(g.preset, where),
  };
}

export function normalizeProfile(obj) {
  if (!obj || typeof obj !== 'object') throw new ProfileError($t('プロファイルとして読めないファイルです'));
  if (obj.format !== PROFILE_FORMAT) throw new ProfileError($t('T71 Gaming Studio のプロファイルではありません(format が違います)'));
  if (!(obj.version >= 1 && obj.version <= PROFILE_VERSION)) throw new ProfileError($t('このプロファイルは新しい形式(version {0})のため読めません', [obj.version]));
  const usr = normGroup(obj.usr, 'USR EQ'), spk = normGroup(obj.spk, 'SPK EQ');
  if (!usr && !spk && !obj.channelVolumes) throw new ProfileError($t('プロファイルに適用できる設定が含まれていません'));
  if (usr && usr.preset.nCh !== 1 && usr.preset.nCh !== 5) throw new ProfileError($t('USR EQ のチャンネル数は 1(2.0ch 用)か 5(7.1ch 用)です({0})', [usr.preset.nCh]));
  if (spk && ![2, 4, 8].includes(spk.preset.nCh)) throw new ProfileError($t('SPK EQ のチャンネル数は 2 / 4 / 8 のいずれかです({0})', [spk.preset.nCh]));
  let channelVolumes = null;
  if (obj.channelVolumes != null) {
    if (!Array.isArray(obj.channelVolumes) || obj.channelVolumes.length !== 8) throw new ProfileError($t('7.1ch 個別音量は 8 個の値で指定してください'));
    channelVolumes = obj.channelVolumes.map((v, i) => num(v, -80, 0, $t('チャンネル音量 {0}', [i + 1])));
  }
  return {
    format: PROFILE_FORMAT, version: PROFILE_VERSION,
    name: String(obj.name ?? $t('名称未設定')).slice(0, 80),
    note: String(obj.note ?? '').slice(0, 400),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString(),
    mode: usr ? (usr.preset.nCh === 5 ? 'surround' : 'stereo') : (obj.mode === 'surround' ? 'surround' : obj.mode === 'stereo' ? 'stereo' : null),
    meta: obj.meta && typeof obj.meta === 'object' ? JSON.parse(JSON.stringify(obj.meta)) : {},
    usr, spk, channelVolumes,
  };
}

export function makeProfile({ name, note = '', usr = null, spk = null, channelVolumes = null, meta = {} }) {
  return normalizeProfile({ format: PROFILE_FORMAT, version: PROFILE_VERSION, name, note, createdAt: new Date().toISOString(), usr, spk, channelVolumes, meta });
}

// 接続中の T71 の現在の状態をプロファイルにする
export function captureProfile(device, name, { includeVolumes = true } = {}) {
  const grp = key => {
    const e = device.eq[key];
    if (!e?.preset) return null;
    return { enable: !!e.groupCfg?.enable, headroom: (e.groupCfg?.headroom ?? 0) / 10, preset: e.preset };
  };
  const vol = device.status.vol?.snk_ch_dB60;
  return makeProfile({
    name, usr: grp('usr'), spk: grp('spk'),
    channelVolumes: includeVolumes && vol ? vol.map(v => Math.min(0, Math.max(-80, v / 60))) : null,
    meta: { source: 'device', firmware: device.firmware },
  });
}

// チャンネル数が違う EQ を、いまの本体の段数に合わせる(足りない分は先頭チャンネルの複製)
export function fitChannels(preset, want) {
  if (preset.channels.length === want) return preset;
  const ch = Array.from({ length: want }, (_, i) => JSON.parse(JSON.stringify(preset.channels[i] ?? preset.channels[0] ?? flatChannel())));
  return { ...preset, nCh: want, unusedPreGain10: [], channels: ch };
}

/**
 * プロファイルを本体へ適用する。parts で適用範囲を選べる。
 * USR EQ の段数(2.0ch 用 / 7.1ch 用)が現在のモードと違うときはエラーにする(音作りが別物になるため自動変換しない)。
 */
export async function applyProfile(device, profile, parts = { usr: true, spk: true, volumes: false }) {
  const p = normalizeProfile(profile);
  const done = [];
  if (parts.usr && p.usr) {
    const want = device.usbModeIndex === 1 ? 5 : device.expectedChannels('usr');
    if (!device.canWriteUsr(p.usr.preset.nCh)) {
      throw new ProfileError($t('このプロファイルは {0} 用ですが、T71 は現在 {1} モードです。「本体設定」で USB モードを切り替えるか、モードに合うプロファイルを選んでください', [p.usr.preset.nCh === 5 ? '7.1ch' : '2.0ch', want === 5 ? '7.1ch' : '2.0ch']));
    }
    await device.applyEq('usr', p.usr.preset, { enable: p.usr.enable, headroom: p.usr.headroom });
    done.push('USR EQ');
  }
  if (parts.spk && p.spk) {
    await device.applyEq('spk', fitChannels(p.spk.preset, device.expectedChannels('spk')), { enable: p.spk.enable, headroom: p.spk.headroom });
    done.push('SPK EQ');
  }
  if (parts.volumes && p.channelVolumes) {
    await device.applyChannelVolumes(p.channelVolumes);
    done.push($t('7.1ch 個別音量'));
  }
  if (!done.length) throw new ProfileError($t('適用できる項目がありませんでした'));
  return done;
}

// ---------------------------------------------------------------- テキスト形式(AutoEq / 公式ツール互換)
const TEXT_TYPE = { PK: FILTER.Peak, LS: FILTER.LS, LSC: FILTER.LS, HS: FILTER.HS, HSC: FILTER.HS, LP: FILTER.LPF, LPQ: FILTER.LPF, HP: FILTER.HPF, HPQ: FILTER.HPF };
const TEXT_CODE = { [FILTER.Peak]: 'PK', [FILTER.LS]: 'LS', [FILTER.HS]: 'HS', [FILTER.LPF]: 'LP', [FILTER.HPF]: 'HP' };

export function presetToText(preset, { title = '' } = {}) {
  const lines = [];
  if (title) lines.push(`// ${title}`);
  lines.push(`TYPE: ${preset.type === EQ_TYPE.GEQ ? 'GEQ' : 'PEQ'}`);
  preset.channels.forEach((c, ci) => {
    lines.push('');
    if (preset.channels.length > 1) lines.push(`Channel: ${preset.channels.length === 2 ? 'LR'[ci] : ci}`);
    lines.push(`Preamp: ${c.preGain.toFixed(1)} dB`);
    if (ci === 0) {
      if (preset.xfeedFront) lines.push(`Xfeed: 1 ${preset.xfeedFront}`);
      if (preset.xfeedBack) lines.push(`Xfeed: 2 ${preset.xfeedBack}`);
    }
    c.bands.forEach((x, bi) => {
      const on = x.type !== FILTER.Bypass;
      lines.push(`Filter ${bi + 1}: ${on ? 'ON' : 'OFF'} ${TEXT_CODE[x.type] ?? 'PK'} Fc ${Math.round(x.freq)} Hz Gain ${x.gain.toFixed(1)} dB Q ${x.q.toFixed(3)}`);
    });
  });
  if (preset.impedance || preset.sensitivity) {
    lines.push('', `IMPEDANCE: ${preset.impedance.toFixed(1)} ohm`, `SENSITIVITY: ${preset.sensitivity.toFixed(1)} dBSPL/mW`);
  }
  return lines.join('\r\n') + '\r\n';
}

export function textToPreset(text) {
  const src = String(text ?? '');
  const channels = [];
  let cur = null, type = EQ_TYPE.PEQ, xfeedFront = 0, xfeedBack = 0, impedance = 0, sensitivity = 0, declared = false;
  const ensure = () => { if (!cur) { cur = { preGain: 0, bands: [] }; channels.push(cur); } return cur; };
  src.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/\/\/.*$/, '').replace(/^﻿/, '').trim();
    if (!line || line.startsWith('#')) return;
    const fail = msg => { throw new ProfileError($t('{0} 行目: {1}\n  → {2}', [i + 1, msg, raw.trim()])); };
    let m;
    if ((m = /^TYPE\s*:\s*(GEQ|PEQ)$/i.exec(line))) { type = m[1].toUpperCase() === 'GEQ' ? EQ_TYPE.GEQ : EQ_TYPE.PEQ; return; }
    if (/^Mode\s*:/i.test(line)) return;
    if (/^(Channel|CH)\s*:/i.test(line)) { cur = { preGain: 0, bands: [] }; channels.push(cur); declared = true; return; }
    if ((m = /^Preamp\s*:\s*(-?[\d.,]+)\s*dB/i.exec(line))) {
      // チャンネル宣言なしで Preamp が 2 回出たら次のチャンネルとみなす(公式ツールの L/R 形式)
      if (!declared && cur && (cur.bands.length || cur.hasPre)) { cur = { preGain: 0, bands: [] }; channels.push(cur); }
      const c = ensure(); c.preGain = Number(m[1].replace(',', '.')); c.hasPre = true; return;
    }
    if ((m = /^Filter\s*\d*\s*:\s*(ON|OFF)\s+([A-Z]+)\s+Fc\s+(-?[\d.,]+)\s*Hz(?:\s+Gain\s+(-?[\d.,]+)\s*dB)?(?:\s+Q\s+(-?[\d.,]+))?/i.exec(line))) {
      const code = m[2].toUpperCase();
      if (!(code in TEXT_TYPE)) fail($t('対応していないフィルターです({0})。PK / LS / HS / LP / HP に対応しています', [code]));
      const c = ensure();
      if (c.bands.length >= EQ_LIMITS.bands) fail($t('1 チャンネルのフィルターは {0} 個までです', [EQ_LIMITS.bands]));
      const n = v => Number(String(v).replace(',', '.'));
      c.bands.push({ type: m[1].toUpperCase() === 'OFF' ? FILTER.Bypass : TEXT_TYPE[code], freq: n(m[3]), gain: m[4] === undefined ? 0 : n(m[4]), q: m[5] === undefined ? 0.707 : n(m[5]) });
      return;
    }
    if ((m = /^Xfeed\s*:\s*(\d)\s+(\d+)$/i.exec(line))) { if (m[1] === '1') xfeedFront = Number(m[2]); else xfeedBack = Number(m[2]); return; }
    if ((m = /^QX-FEED\s*\(\s*(Front|Back)\s*\)\s*:\s*(\d+)$/i.exec(line))) { if (/front/i.test(m[1])) xfeedFront = Number(m[2]); else xfeedBack = Number(m[2]); return; }
    if (/^Xspace\s*:/i.test(line)) return;
    if ((m = /^IMPEDANCE\s*:\s*([\d.]+)/i.exec(line))) { impedance = Number(m[1]); return; }
    if ((m = /^SENSITIVITY\s*:\s*([\d.]+)/i.exec(line))) { sensitivity = Number(m[1]); return; }
    fail($t('EQ の記述として読めません'));
  });
  const used = channels.filter(c => c.bands.length);
  if (!used.length) throw new ProfileError($t('フィルターが 1 つも見つかりませんでした(Filter 1: ON PK Fc 1000 Hz Gain 3.0 dB Q 1.41 の形式で記述してください)'));
  return normalizePreset({ type, xfeedFront, xfeedBack, impedance, sensitivity, channels: used.map(({ preGain, bands }) => ({ preGain, bands })) }, $t('テキスト EQ'));
}

// ---------------------------------------------------------------- ライブラリ(ブラウザ内保存)
const LIB_KEY = 't71studio.library.v1';

export class Library {
  constructor(storage) { this.storage = storage; this.items = this.#load(); }
  #load() {
    try {
      const raw = JSON.parse(this.storage.getItem(LIB_KEY) ?? '[]');
      return Array.isArray(raw) ? raw.flatMap(x => { try { return [{ id: String(x.id), profile: normalizeProfile(x.profile) }]; } catch { return []; } }) : [];
    } catch { return []; }
  }
  #save() { this.storage.setItem(LIB_KEY, JSON.stringify(this.items)); }
  add(profile) {
    const item = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, profile: normalizeProfile(profile) };
    this.items.unshift(item); this.#save();
    return item;
  }
  remove(id) { this.items = this.items.filter(x => x.id !== id); this.#save(); }
  get(id) { return this.items.find(x => x.id === id)?.profile ?? null; }
  exportBundle() { return { format: BUNDLE_FORMAT, version: 1, exportedAt: new Date().toISOString(), profiles: this.items.map(x => x.profile) }; }
}

// インポートしたファイルの中身(JSON でもテキスト EQ でも可)をプロファイルの配列にする
export function parseImport(text, fileName = '') {
  const t = String(text ?? '').replace(/^﻿/, '').trim();
  if (!t) throw new ProfileError($t('ファイルが空です'));
  if (t.startsWith('{') || t.startsWith('[')) {
    let obj;
    try { obj = JSON.parse(t); } catch (e) { throw new ProfileError($t('JSON として読めません: {0}', [e.message])); }
    if (obj?.format === BUNDLE_FORMAT) {
      if (!Array.isArray(obj.profiles) || !obj.profiles.length) throw new ProfileError($t('バンドルにプロファイルが含まれていません'));
      return obj.profiles.map(normalizeProfile);
    }
    return [normalizeProfile(obj)];
  }
  const preset = textToPreset(t);
  const name = fileName.replace(/\.[^.]+$/, '') || $t('インポートした EQ');
  // テキスト形式は 1 系統分しか持たない。1ch / 5ch は USR EQ、2ch 以上は SPK EQ として扱う
  const asUsr = preset.nCh === 1 || preset.nCh === 5;
  return [makeProfile({ name, [asUsr ? 'usr' : 'spk']: { enable: true, headroom: 0, preset }, meta: { source: 'text', textOnly: true } })];
}
