// Qudelix-T71 のベンダー HID プロトコル(v1)のデータ変換。
// 公式拡張機能 v4.0.3.1 / ファームウェア v1.5.9 の挙動に合わせている。
// 構造体はビット単位・LSB ファーストで詰められ、コマンド引数はビッグエンディアン。
import { $t } from './i18n.js';

export const CMD = Object.freeze({
  InitReq: 0x0100, RspInitData: 0x0101, Disconnect: 0x0107,
  ReqDevStatus: 0x0110, RspDevStatus: 0x0111,
  ReqDevConfig: 0x0120, RspDevConfig: 0x0121, SetDevConfig: 0x0122,
  ReqEqPreset: 0x0123, RspEqPreset: 0x0128, SetEqPreset: 0x0129,
  RspDevInfo: 0x0151,
  SetVolume: 0x0200, SetOutModeSel: 0x0219, SetAGND: 0x021a,
  SetUsbMode: 0x0301, SetUsbChLock: 0x0302, SetUsbBitMode: 0x0304,
  SetDacFilter: 0x0501, SetDacOutPwr: 0x0505, SetDacProfile: 0x0508, SetDacSwap: 0x050a,
  SetEqEnable: 0x0700, SetEqHeadroom: 0x0702, SaveEqPreset: 0x0708, LoadEqPreset: 0x0709,
  SetEqPresetName: 0x070a, ReqEqPresetName: 0x070b, RspEqPresetName: 0x070c, SetEqXfeed: 0x070d,
  SetScreenRotate: 0x0900, SetScreenBrightness: 0x0901, SetButtonBrightness: 0x0a00, SetVolumeMode: 0x0b00,
  Notification: 0x2000, Debug: 0x2001, Warning: 0x2002,
  ReqProductionData: 0x3300, RspProductionData: 0x3301,
});

export const DEVICE_ID_T71 = 0x0100;
export const MAX_PACKET = 122;              // コマンド番号を除いたデータ部の上限
export const EQ_GROUP = Object.freeze({ usr: 0, spk: 1 });
export const FILTER = Object.freeze({ Bypass: 0, LPF: 1, HPF: 2, LS: 3, HS: 4, Peak: 5 });
export const FILTER_CODE = ['OFF', 'LP', 'HP', 'LS', 'HS', 'PK'];
export const EQ_TYPE = Object.freeze({ GEQ: 0, PEQ: 1 });
export const PRESET_INDEX = Object.freeze({ Flat: 0, Custom1: 22, Custom20: 41, T71_Default: 53, UNKNOWN: 255 });
export const VOL_TYPE = Object.freeze({ sink: 1, trim: 2, limit: 4, mute: 8, bassBoost: 16, micSink: 32, micMute: 64 });
export const STATUS_MASK = Object.freeze({ sys: 1, batt: 2, usb: 4, aud: 8, lcd: 16, vol: 32, playTime: 64 });
export const CONFIG_MASK = Object.freeze({ sys: 1, batt: 2, usb: 4, aud: 8, lcd: 16, dac: 32, eq: 64 });
export const CHANNEL_NAMES_8 = ['FL', 'FR', 'C', 'LFE', 'BL', 'BR', 'SL', 'SR'];
export const USR_CHANNEL_TITLES = { 1: [$t('全体')], 5: [$t('フロント'), $t('センター'), $t('LFE(低音)'), $t('バック'), $t('サイド')] };
export const SPK_CHANNEL_TITLES = { 2: [$t('左'), $t('右')] };

export const EQ_LIMITS = Object.freeze({
  bands: 10, maxCh: 8,
  freq: { min: 10, max: 22000 }, gain: { min: -50, max: 50 }, q: { min: 0.01, max: 15 },
  preGain: { min: -24, max: 24 }, headroom: { min: -12, max: 12 }, xfeed: { min: 0, max: 50 },
  nameBytes: 32,
});
const Q_SCALE = 1024;
const GAIN_SCALE = 10;
export const DEFAULT_FC = [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

// ---------------------------------------------------------------- bit packing
export class BitReader {
  constructor(bytes, byteOffset = 0) { this.b = bytes; this.pos = byteOffset * 8; }
  u(n) {
    let v = 0;
    for (let i = 0; i < n; i++) {
      const bit = (this.b[this.pos >> 3] >> (this.pos & 7)) & 1;
      if (bit) v += 2 ** i;
      this.pos++;
    }
    return v;
  }
  s(n) { const v = this.u(n); return v >= 2 ** (n - 1) ? v - 2 ** n : v; }
  get byteOffset() { return this.pos / 8; }
}

export class BitWriter {
  constructor(bytes, byteOffset = 0) { this.b = bytes; this.pos = byteOffset * 8; }
  u(n, value) {
    let v = value < 0 ? value + 2 ** n : value;       // 符号付きは 2 の補数で書く
    for (let i = 0; i < n; i++) {
      const idx = this.pos >> 3, mask = 1 << (this.pos & 7);
      if (Math.floor(v / 2 ** i) % 2) this.b[idx] |= mask; else this.b[idx] &= ~mask;
      this.pos++;
    }
  }
}

// フィールド表: [名前, ビット数, 's'=符号付き | 配列長]
function defSize(def) {
  let bits = 0;
  for (const [, n, opt] of def) bits += n * (typeof opt === 'number' ? opt : 1);
  if (bits % 8) throw new Error('struct is not byte aligned');
  return bits / 8;
}
function readDef(def, r) {
  const o = {};
  for (const [name, n, opt, signedArr] of def) {
    if (typeof opt === 'number') {
      o[name] = Array.from({ length: opt }, () => (signedArr === 's' ? r.s(n) : r.u(n)));
    } else o[name] = opt === 's' ? r.s(n) : r.u(n);
  }
  return o;
}
function writeDef(def, w, o) {
  for (const [name, n, opt] of def) {
    if (typeof opt === 'number') for (let i = 0; i < opt; i++) w.u(n, o[name][i] ?? 0);
    else w.u(n, o[name] ?? 0);
  }
}
function makeStruct(def) {
  const size = defSize(def);
  return {
    def, size,
    decode(bytes, offset = 0) {
      if (bytes.length - offset < size) throw new RangeError(`need ${size} bytes, got ${bytes.length - offset}`);
      return readDef(def, new BitReader(bytes, offset));
    },
    encode(o) { const out = new Uint8Array(size); writeDef(def, new BitWriter(out), o); return out; },
  };
}

const VOL_BLOCK = [
  ['maxCh_dB60', 16, 's'], ['master_dB60', 16, 's'], ['limit_dB60', 16, 's'],
  ['ch_dB60', 16, 8, 's'], ['trim_dB10', 8, 8],
  ['masterMute', 1], ['chMuteMask', 8], ['lfeBoost', 4], ['_rsv', 3],
];
const MIC_BLOCK = [['dB60', 16, 's'], ['mute', 1], ['_rsv', 15]];
const prefix = (p, def) => def.map(([name, ...rest]) => [p + name, ...rest]);

export const STRUCT = {
  version: makeStruct([['major', 6], ['minor', 6], ['revision', 4], ['year', 7], ['month', 4], ['day', 5],
    ['hour', 8], ['min', 8], ['sec', 8], ['_rsv', 8]]),
  warranty: makeStruct([['year', 7], ['mon', 4], ['day', 5], ['extMonth', 8], ['status', 4], ['flag', 4]]),
  production: makeStruct([['lot', 32], ['serial', 32], ['year', 8], ['mon', 8], ['day', 8], ['h', 8], ['m', 8], ['s', 8], ['_rsv', 16]]),
  stsSys: makeStruct([['armClock', 32], ['dspClock', 32], ['powerSource', 4], ['errCode', 8], ['errArg', 8], ['crashed', 1], ['_rsv', 11]]),
  stsBatt: makeStruct([['voltage', 16], ['level', 8], ['_rsv1', 8], ['current', 16, 's'], ['logIndex', 14], ['_rsv2', 2],
    ['vin', 2], ['charging', 2], ['chgCurrent', 16], ['chgEnable', 2], ['_rsv3', 10], ['battTemp10', 16, 's'], ['dieTemp10', 16, 's']]),
  stsUsb: makeStruct([['speed', 4], ['attach', 1], ['enumerated', 1], ['activeSpeaker', 1], ['activeMic', 1],
    ['chMode', 4], ['fsMode', 4], ['uacMode', 4], ['chgMode', 4], ['bitMode', 4], ['_rsv', 4]]),
  stsAud: makeStruct([['state', 4], ['nCh', 4], ['fs', 24], ['procMode', 8], ['outMode', 4], ['chBitmap', 8],
    ['bitPerSample', 6], ['_rsv1', 6], ['rms', 32, 8], ['rxCbufSpace', 16], ['txCbufData', 16], ['isDoP', 4], ['_rsv2', 28]]),
  stsLcd: makeStruct([['viewIdx', 4], ['on', 4], ['_rsv', 24]]),
  stsVol: makeStruct([...prefix('src_', VOL_BLOCK), ...prefix('snk_', VOL_BLOCK), ...prefix('micSrc_', MIC_BLOCK),
    ...prefix('micSnk_', MIC_BLOCK), ['vrms_x1000', 16], ['mode', 2], ['_rsv', 14]]),
  playTime: makeStruct([['timeInSec', 32]]),
  cfgSys: makeStruct([['ver', 4], ['powerSource', 4], ['btnBrightness', 8], ['_rsv1', 16]]),
  cfgBatt: makeStruct([['ver', 4], ['logIndex', 14], ['logNData', 14], ['chgEnable', 2], ['chgLimit', 2], ['_rsv', 28]]),
  cfgUsb: makeStruct([['ver', 4], ['fsMode', 4], ['chMode', 4], ['uacMode', 4], ['chLock', 4], ['modeHotKeyMask', 8], ['bitMode', 4]]),
  cfgAud: makeStruct([['ver', 4], ['procMode', 8], ['chMode', 4], ['outSel', 4], ['enAGND', 2], ['_rsv1', 2], ['xfeedLevel', 8],
    ['qxGainL', 8, 's'], ['qxGainH', 8, 's'], ['qxTrimL', 8, 's'], ['qxTrimH', 8, 's'], ['impedance', 14], ['sensitivity', 11], ['_rsv2', 7]]),
  cfgLcd: makeStruct([['ver', 4], ['rotateDegree', 16], ['brightness', 8], ['onAtEvent', 1], ['_rsv1', 3], ['onTimeInSec', 16, 3], ['_rsv2', 16]]),
  cfgDac: makeStruct([['ver', 4], ['outPwr', 1], ['extSMPS', 1], ['extSMPS_stat', 1], ['clkGear', 2], ['clkGear_stat', 2],
    ['enThdComp', 1], ['thdMode', 3], ['enHpaHiq', 1], ['enHpaHiq_stat', 1], ['filterType', 4], ['OSR', 2], ['profile', 2],
    ['profile_stat', 2], ['chSwap', 1], ['firBypass', 1], ['ampAlwaysOn', 1], ['_rsv', 2]]),
  eqGroupCfg: makeStruct([['ver', 4], ['headroom', 8, 's'], ['presetIdx', 8], ['enable', 1], ['invMask', 8], ['_rsv1', 3]]),
  eqPresetCfg: makeStruct([['ver', 4], ['nameMask', 20], ['_rsv1', 8]]),
};

const STATUS_ORDER = [['sys', 'stsSys'], ['batt', 'stsBatt'], ['usb', 'stsUsb'], ['aud', 'stsAud'], ['lcd', 'stsLcd'], ['vol', 'stsVol'], ['playTime', 'playTime']];
const CONFIG_ORDER = [['sys', 'cfgSys'], ['batt', 'cfgBatt'], ['usb', 'cfgUsb'], ['aud', 'cfgAud'], ['lcd', 'cfgLcd'], ['dac', 'cfgDac']];
const EQ_CONFIG_SIZE = 2 * (1 + STRUCT.eqGroupCfg.size + STRUCT.eqPresetCfg.size);

export function statusItems() { return STATUS_ORDER.map(([k, s]) => ({ mask: STATUS_MASK[k], size: STRUCT[s].size, name: k })); }
export function configItems() {
  return [...CONFIG_ORDER.map(([k, s]) => ({ mask: CONFIG_MASK[k], size: STRUCT[s].size, name: k })),
    { mask: CONFIG_MASK.eq, size: EQ_CONFIG_SIZE, name: 'eq' }];
}

// 1 パケットに収まるようマスクを分割する(収まらない分は本体側で切り捨てられるため)。
export function splitMask(items, wanted) {
  const all = items.reduce((m, it) => m | it.mask, 0);
  let rest = wanted & all;
  const out = [];
  while (rest) {
    let mask = 0, size = 1;
    for (const it of items) {
      if (!(rest & it.mask)) continue;
      if (mask && size + it.size > MAX_PACKET) break;
      mask |= it.mask; size += it.size;
    }
    if (!mask) break;
    out.push(mask);
    rest &= ~mask;
  }
  return out;
}

// 先頭 1 バイトがマスク。戻り値: { consumed, parts:{sys:{...},...} }。途中で足りなければそこまでを返す。
export function decodeStatus(bytes, offset = 0) {
  const parts = {};
  if (bytes.length - offset < 1) return { consumed: 0, parts };
  let p = offset;
  const mask = bytes[p++];
  for (const [key, sname] of STATUS_ORDER) {
    if (!(mask & STATUS_MASK[key])) continue;
    const st = STRUCT[sname];
    if (bytes.length - p < st.size) break;
    parts[key] = st.decode(bytes, p);
    p += st.size;
  }
  return { consumed: p - offset, parts, mask };
}

export function decodeConfig(bytes, offset = 0) {
  const parts = {};
  if (bytes.length - offset < 1) return { consumed: 0, parts };
  let p = offset;
  const mask = bytes[p++];
  for (const [key, sname] of CONFIG_ORDER) {
    if (!(mask & CONFIG_MASK[key])) continue;
    const st = STRUCT[sname];
    if (bytes.length - p < st.size) return { consumed: p - offset, parts, mask };
    parts[key] = st.decode(bytes, p);
    p += st.size;
  }
  if ((mask & CONFIG_MASK.eq) && bytes.length - p >= EQ_CONFIG_SIZE) {
    const eq = {};
    for (const g of ['usr', 'spk']) {
      p++;                                             // グループ番号
      const groupCfg = STRUCT.eqGroupCfg.decode(bytes, p); p += STRUCT.eqGroupCfg.size;
      const presetCfg = STRUCT.eqPresetCfg.decode(bytes, p); p += STRUCT.eqPresetCfg.size;
      eq[g] = { groupCfg, presetCfg };
    }
    parts.eq = eq;
  }
  return { consumed: p - offset, parts, mask };
}

export function decodeInit(data) {
  if (data.length < 3) throw new RangeError('init response too short');
  const deviceId = (data[0] << 8) | data[1];
  const result = data[2];
  const out = { deviceId, result, ok: result === 3 };
  let p = 3;
  if (data.length - p >= STRUCT.version.size) { out.version = STRUCT.version.decode(data, p); p += STRUCT.version.size; }
  if (data.length - p >= STRUCT.warranty.size) { out.warranty = STRUCT.warranty.decode(data, p); p += STRUCT.warranty.size; }
  const st = decodeStatus(data, p);
  out.status = st.parts; out.statusMask = st.mask ?? 0;
  return out;
}

// ---------------------------------------------------------------- EQ preset
const EQ_HEADER = 8, EQ_PREGAIN = 16, EQ_PARAM = 6;
export const eqPresetSize = (nCh, nBand) => EQ_HEADER + EQ_PREGAIN + nCh * nBand * EQ_PARAM;

export function validChannelCount(group, nCh) {
  return group === EQ_GROUP.usr ? nCh === 1 || nCh === 5 : nCh === 2 || nCh === 4 || nCh === 8;
}

// 物理単位(Hz / dB / Q)で持つ EQ プリセット。raw* は本体の整数値を丸めずに保持するための控え。
export function decodeEqPreset(bytes, offset = 0) {
  if (bytes.length - offset < 2) throw new RangeError('EQ preset too short');
  const nCh = bytes[offset], nBand = bytes[offset + 1];
  const size = eqPresetSize(nCh, nBand);
  if (nCh < 1 || nCh > 8 || nBand !== EQ_LIMITS.bands) throw new RangeError(`unsupported EQ layout ch=${nCh} band=${nBand}`);
  if (bytes.length - offset < size) throw new RangeError(`EQ preset needs ${size} bytes`);
  const r = new BitReader(bytes, offset);
  r.u(8); r.u(8);
  const muteMask = r.u(8), xfeedFront = r.u(7), type = r.u(1), xfeedBack = r.u(7);
  const impedance10 = r.u(14), sensitivity10 = r.u(11);
  const preGain10 = Array.from({ length: 8 }, () => r.s(16));
  const channels = [];
  for (let c = 0; c < nCh; c++) {
    const bands = [];
    for (let b = 0; b < nBand; b++) {
      const t = r.u(4), g = r.s(10), f = r.u(15), q = r.u(14), pad = r.u(5);
      // pad は公式ツールでは 0 を書くが、本体は非 0 を返すことがある。意味が不明なので読んだ値を保持する。
      bands.push({ type: t, freq: f, gain: g / GAIN_SCALE, q: q / Q_SCALE, pad });
    }
    channels.push({ preGain: preGain10[c] / GAIN_SCALE, bands });
  }
  return {
    nCh, nBand, type, muteMask, xfeedFront, xfeedBack,
    impedance: impedance10 / 10, sensitivity: sensitivity10 / 10,
    unusedPreGain10: preGain10.slice(nCh), channels, size,
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function encodeEqPreset(p) {
  const nCh = p.channels.length, nBand = EQ_LIMITS.bands;
  if (nCh < 1 || nCh > 8) throw new RangeError('channel count out of range');
  const out = new Uint8Array(eqPresetSize(nCh, nBand));
  const w = new BitWriter(out);
  w.u(8, nCh); w.u(8, nBand); w.u(8, p.muteMask ?? 0);
  w.u(7, clamp(Math.round(p.xfeedFront ?? 0), 0, EQ_LIMITS.xfeed.max));
  w.u(1, p.type ?? EQ_TYPE.PEQ);
  w.u(7, clamp(Math.round(p.xfeedBack ?? 0), 0, EQ_LIMITS.xfeed.max));
  w.u(14, clamp(Math.round((p.impedance ?? 0) * 10), 0, 16383));
  w.u(11, clamp(Math.round((p.sensitivity ?? 0) * 10), 0, 2047));
  for (let c = 0; c < 8; c++) {
    const v = c < nCh
      ? Math.round(clamp(p.channels[c].preGain ?? 0, EQ_LIMITS.preGain.min, EQ_LIMITS.preGain.max) * GAIN_SCALE)
      : (p.unusedPreGain10?.[c - nCh] ?? 0);
    w.u(16, v);
  }
  for (let c = 0; c < nCh; c++) {
    const bands = p.channels[c].bands;
    if (bands.length !== nBand) throw new RangeError(`channel ${c} must have ${nBand} bands`);
    for (const b of bands) {
      if (!(b.type >= 0 && b.type <= FILTER.Peak)) throw new RangeError('invalid filter type');
      w.u(4, b.type);
      w.u(10, Math.round(clamp(b.gain, EQ_LIMITS.gain.min, EQ_LIMITS.gain.max) * GAIN_SCALE));
      w.u(15, Math.round(clamp(b.freq, EQ_LIMITS.freq.min, EQ_LIMITS.freq.max)));
      w.u(14, Math.round(clamp(b.q, EQ_LIMITS.q.min, EQ_LIMITS.q.max) * Q_SCALE));
      w.u(5, b.pad ?? 0);
    }
  }
  return out;
}

export function flatBand(i) { return { type: FILTER.Bypass, freq: DEFAULT_FC[i], gain: 0, q: 1.414 }; }
export function flatChannel() { return { preGain: 0, bands: DEFAULT_FC.map((_, i) => flatBand(i)) }; }
export function flatPreset(nCh) {
  return {
    nCh, nBand: EQ_LIMITS.bands, type: EQ_TYPE.PEQ, muteMask: 0, xfeedFront: 0, xfeedBack: 0,
    impedance: 0, sensitivity: 0, unusedPreGain10: [], channels: Array.from({ length: nCh }, flatChannel),
  };
}

// 分割送信: [route, last<<4|index, len(2), offset(2), data]
export function chunkEqPreset(group, presetBytes) {
  const per = MAX_PACKET - 6;
  const last = Math.ceil(presetBytes.length / per) - 1;
  const out = [];
  for (let i = 0; i <= last; i++) {
    const off = i * per, part = presetBytes.subarray(off, Math.min(presetBytes.length, off + per));
    const pkt = new Uint8Array(6 + part.length);
    pkt[0] = group & 7; pkt[1] = (last << 4) | (i & 15);
    pkt[2] = part.length >> 8; pkt[3] = part.length & 255; pkt[4] = off >> 8; pkt[5] = off & 255;
    pkt.set(part, 6);
    out.push(pkt);
  }
  return out;
}

// 分割受信の組み立て。push() は完成時に { group, bytes } を返す。
export class EqPresetAssembler {
  constructor() { this.state = new Map(); }
  push(data) {
    if (data.length < 6) return null;
    const route = data[0], group = route & 7, dataId = (route >> 3) & 31;
    const last = data[1] >> 4, idx = data[1] & 15;
    const len = (data[2] << 8) | data[3], off = (data[4] << 8) | data[5];
    if (dataId !== 0 || idx > last || 6 + len > data.length) { this.state.delete(group); return null; }
    let st = this.state.get(group);
    if (idx === 0) {
      if (off !== 0) { this.state.delete(group); return null; }
      st = { last, next: 0, size: 0, buf: new Uint8Array(eqPresetSize(8, EQ_LIMITS.bands)) };
      this.state.set(group, st);
    }
    if (!st || st.last !== last || st.next !== idx || st.size !== off || off + len > st.buf.length) { this.state.delete(group); return null; }
    st.buf.set(data.subarray(6, 6 + len), off);
    st.next++; st.size += len;
    if (idx !== last) return null;
    this.state.delete(group);
    return { group, bytes: st.buf.slice(0, st.size) };
  }
}

// ---------------------------------------------------------------- command payload builders
const be16 = v => [(v >> 8) & 255, v & 255];

export const build = {
  init: () => [0x20, 0x00, 0x04],                                   // プロトコル 2.0.0 を申告 / 要求
  eqGroupConfig(group, cfg) { return Uint8Array.from([CONFIG_MASK.eq, group, ...STRUCT.eqGroupCfg.encode(cfg)]); },
  eqByte: (group, value) => [group, value & 255],
  eqXfeed: (group, index, value) => [group, 1 << index, 0, ...be16(clamp(Math.round(value), 0, EQ_LIMITS.xfeed.max))],
  eqPresetName(group, customIndex, name) {
    const raw = name ? new TextEncoder().encode(name) : new Uint8Array();
    let n = Math.min(raw.length, EQ_LIMITS.nameBytes);
    while (n > 0 && n < raw.length && (raw[n] & 0xc0) === 0x80) n--;   // UTF-8 の文字途中で切らない
    return Uint8Array.from([group, customIndex, n, ...raw.subarray(0, n)]);
  },
  sinkChannelVolume(ch, dB) {                                         // ch: 0=マスター, 1..8=FL..SR
    const v = Math.round(dB * 60);
    return [VOL_TYPE.sink, ch, ...be16(v & 0xffff)];
  },
  channelMute: (ch, on) => [VOL_TYPE.mute, ch, on ? 1 : 0],             // ch: 0=マスター
  volumeLimit: dB => [VOL_TYPE.limit, 0, ...be16(Math.round(dB * 60) & 0xffff)],   // 本体音量の上限
  micVolume: dB => [VOL_TYPE.micSink, 0, ...be16(Math.round(dB * 60) & 0xffff)],
  micMute: on => [VOL_TYPE.micMute, 0, on ? 1 : 0],
  bassBoost: level => [VOL_TYPE.bassBoost, 0, clamp(level | 0, 0, 4)],
  usbMode(modeIdx, fsMode) {                                          // 0:2.0ch 1:7.1ch 2:PS5 3:Switch
    return [[0, 0, 1, 2][modeIdx], [0, 1, 0, 0][modeIdx], fsMode & 255];
  },
};

export function decodePresetName(data) {
  if (data.length < 3) return null;
  const group = data[0], index = data[1], len = data[2];
  if (3 + len > data.length) return null;
  const raw = data.subarray(3, 3 + len);
  const end = raw.indexOf(0);
  return { group, index, name: new TextDecoder('utf-8').decode(end >= 0 ? raw.subarray(0, end) : raw) };
}

// HID レポート(レポート ID を除く本体)の組み立て・分解。送信 ID=2、受信 ID=1(コマンド)/5(デバッグ)。
export function frameCommand(cmd, data, reportSize = 127) {
  const d = data ? Uint8Array.from(data) : new Uint8Array();
  if (d.length > MAX_PACKET) throw new RangeError(`payload ${d.length} > ${MAX_PACKET}`);
  const n = 2 + d.length;
  if (n + 3 > reportSize) throw new RangeError('payload does not fit the HID report');
  const out = new Uint8Array(reportSize);
  out[1] = n >> 8; out[2] = n & 255; out[3] = cmd >> 8; out[4] = cmd & 255;
  out.set(d, 5);
  return out;
}
export function unframeReport(body) {
  if (body.length < 3) return null;
  const n = (body[1] << 8) | body[2];
  if (n < 2 || n > body.length - 3) return null;
  return { cmd: (body[3] << 8) | body[4], data: body.slice(5, 3 + n) };
}

export const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
export const unhex = s => Uint8Array.from((s.match(/../g) ?? []).map(h => parseInt(h, 16)));
