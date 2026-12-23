// 競技 FPS タイトル別の音作り(USR EQ 用)。
//
// フィルターの数値は js/fps-data.js にあり、tools/build-fps-profiles.mjs が次の材料から生成する:
//   - 公開情報の調査(analysis/research/*.json): 開発元の音声仕様、公開 EQ プリセット、周波数の分析
//   - プレイ録画の実測(analysis/*.json): 現在は Apex Legends のみ
// このファイルは説明文(翻訳対象)と、数値から T71 用のプリセットを組み立てる処理を持つ。
//
// 根拠の強さ(grade):  A = 録画の実測 + 公開情報 / B = 複数の公開情報 / C = 公開情報が少ない
// どのタイトルも「敵の足音そのものの実測スペクトラム」は公開されておらず、カーブは出発点として扱う。
//
// 7.1ch について: T71 は通常のヘッドホンでは 7.1ch を「USR EQ(5 系統)→ ダウンミックス → SPK EQ」と処理し、
// HRTF による立体化は行わない(Qudelix サポートの説明)。前後の聞き分けはチャンネル別 EQ でしか作れないので、
// 方向決定帯域(Blauert 1969/70、So et al. 2011)にもとづく補正を前と後ろのチャンネルに加えている。
import { FILTER, DEFAULT_FC, EQ_TYPE, EQ_LIMITS } from './protocol.js';
import { $t } from './i18n.js';
import { safePreGain, autoEq, channelResponse, logGrid } from './dsp.js';
import { tuneFilters } from './sound-bands.js';
import { FPS_DATA, SPATIAL_CUES } from './fps-data.js';

export const MODES = { stereo: '2.0ch', surround: '7.1ch' };
const EITHER = $t('どちらでも');

const TEXT = {
  apex: {
    name: 'Apex Legends', recommend: EITHER,
    summary: $t('低域のうなりを大きく下げ、足音の質感がある 1.5〜4 kHz を少し持ち上げます。銃声が突出する 6 kHz 以上は上げません。'),
    tip: $t('ゲーム側にヘッドホン用の立体音響はありません。オーディオのミックスは既定の「Focused Mix」(敵の足音を強調)が前提です。7.1ch で使うなら Windows 側も 7.1 に設定してください。'),
  },
  valorant: {
    name: 'VALORANT', recommend: '2.0ch',
    summary: $t('足音の重み(100〜450 Hz)は残し、クリック成分のある 2〜5 kHz を持ち上げます。'),
    tip: $t('ゲーム内の「HRTF」をオン、スピーカー構成は「ステレオ」にして 2.0ch で使ってください。開発元は 7.1 ヘッドセットモードを推奨していません。'),
  },
  cs2: {
    name: 'Counter-Strike 2', recommend: '2.0ch',
    summary: $t('低域と 250 Hz 付近のこもりを抑え、足音の立ち上がりがある 4 kHz 前後を持ち上げます。フラッシュの耳鳴りを強めないよう 8 kHz 以上は上げません。'),
    tip: $t('ヘッドホン用の立体音響が常に有効で、出力はステレオのみです。2.0ch で使い、ゲーム内の EQ プロファイルは「Natural」にしてください(「Crisp」と重ねると高域が二重に上がります)。'),
  },
  fortnite: {
    name: 'Fortnite', recommend: '2.0ch',
    summary: $t('上下の足音が音程の違いでも表現されるため、鋭い補正は使わず全体をなだらかに整えます。'),
    tip: $t('ゲーム内の「3D ヘッドホン」と「サウンドエフェクトを視覚化」をオンにして 2.0ch で使うのが開発元の推奨です。'),
  },
  cod: {
    name: $t('Call of Duty (Warzone / マルチ)'), recommend: '2.0ch',
    summary: $t('爆発やキルストリークが占める 75 Hz 以下を大きく下げ、足音の胴鳴りがある 140〜300 Hz は残します。'),
    tip: $t('ゲーム内の「Enhanced Headphone Mode」を使う場合はステレオ出力が前提なので 2.0ch にしてください。オーディオミックスは「Headphones」が目安です。'),
  },
  r6: {
    name: 'Rainbow Six Siege', recommend: '2.0ch',
    summary: $t('足音の本体がある 100〜500 Hz を少し持ち上げます。上下で音色が変わるため、補正は緩やかにしています。'),
    tip: $t('音は壁の穴や扉を通る経路で届くため、聞こえる方向が敵の方向と一致しないことがあります。ダイナミックレンジは小さな音が聞き取りやすい設定(ナイトモード等)が競技向きです。'),
  },
  ow2: {
    name: 'Overwatch 2', recommend: '2.0ch',
    summary: $t('敵の足音が大きく鳴るよう作られているため補正は軽めです。低域を抑え、2〜4 kHz を少し持ち上げます。'),
    tip: $t('ゲーム内の「Dolby Atmos for Headphones」を使うなら 2.0ch にしてください(7.1ch と重ねると二重処理になります)。'),
  },
  pubg: {
    name: 'PUBG: BATTLEGROUNDS', recommend: '2.0ch',
    summary: $t('足音の重みがある 150 Hz 付近は残し、1〜4 kHz を持ち上げます。'),
    tip: $t('ゲーム内の「HRTF」をオンにして 2.0ch で使ってください。HRTF は敵の銃声にも適用されます。'),
  },
  tarkov: {
    name: 'Escape from Tarkov', recommend: '2.0ch',
    summary: $t('銃声の重みがある 70〜200 Hz を抑え、足音のある 200〜400 Hz は残して 3〜4 kHz を持ち上げます。'),
    tip: $t('立体音響はゲーム側で常に処理されます(以前の「バイノーラルオーディオ」の切り替えは廃止されました)。Windows はステレオのまま 2.0ch で使ってください。'),
  },
  finals: {
    name: 'THE FINALS', recommend: '2.0ch',
    summary: $t('2026 年 10 月に足音が作り直されたばかりで公開情報が少ないため、控えめな補正にしています。'),
    tip: $t('出力モードはステレオ / ヘッドホン、「Night Mode」はオフが目安です。'),
  },
  deltaforce: {
    name: 'Delta Force', recommend: '2.0ch',
    summary: $t('周波数についての公開情報がほとんど無いため、ほかのタイトルの設定の中央値を控えめにかけています。'),
    tip: $t('出力モードは「Headphones」にしてください。ゲーム内の「HRTF」はオンとオフを聞き比べて、方向が分かりやすい方を選んでください。'),
  },
  generic: {
    name: $t('FPS 汎用'), recommend: EITHER,
    summary: $t('10 タイトルの設定の中央値です。上記以外のタイトル向けの無難な設定として使えます。'),
    tip: $t('ゲーム側に立体音響(HRTF など)があるときは 2.0ch、無いときは 7.1ch が目安です。'),
  },
};

export const TITLES = Object.keys(FPS_DATA).map(id => {
  if (!TEXT[id]) throw new Error(`fps-profiles.js has no text for ${id}`);
  const d = FPS_DATA[id];
  return { id, ...TEXT[id], grade: d.basis.grade, basis: d.basis, hrtf: d.hrtf, levels: d.levels, target: d.target };
});

export const titleById = id => TITLES.find(t => t.id === id);

const round1 = v => Math.round(v * 10) / 10;
const scaleGains = (bands, k) => bands.map(x => ({ ...x, gain: round1(x.gain * k) })).filter(x => x.gain !== 0);

function fillBands(list) {
  if (list.length > EQ_LIMITS.bands) throw new RangeError($t('バンド数が多すぎます'));
  return DEFAULT_FC.map((fc, i) => (list[i] ? { ...list[i] } : { type: FILTER.Bypass, freq: fc, gain: 0, q: 1.414 }));
}

const FIT_GRID = logGrid(20, 20000, 24);
const flatCurve = { freq: FIT_GRID, db: FIT_GRID.map(() => 0) };
/**
 * 音作りのバンドに、音の種類別の調整を足す。10 バンドに収まればそのまま並べ(特性は完全に一致)、
 * 収まらないときは「合成した特性」を 10 バンドで近似し直す。近似で生じる全体のレベル差は offset(dB)で返す。
 */
function mergeBands(list, extras) {
  if (!extras.length) return { bands: list, offset: 0 };
  const all = [...list, ...extras];
  if (all.length <= EQ_LIMITS.bands) return { bands: all, offset: 0 };
  const want = channelResponse({ bands: all }, FIT_GRID, { includePreGain: false });
  const r = autoEq({ freq: FIT_GRID, db: want.map(v => -v) }, flatCurve, { bands: EQ_LIMITS.bands, fMin: 20, fMax: 16000, maxBoost: 14, maxCut: 14, qMin: 0.4, qMax: 4, trebleWeight: 1 });
  const bands = r.channel.bands.filter(b => b.type !== FILTER.Bypass).map(b => ({ type: b.type, freq: b.freq, gain: b.gain, q: Math.round(b.q * 100) / 100 }));
  const got = channelResponse({ bands }, FIT_GRID, { includePreGain: false });
  let sum = 0, n = 0;
  FIT_GRID.forEach((f, i) => { if (f >= 300 && f <= 3000) { sum += want[i] - got[i]; n++; } });
  return { bands, offset: sum / n };
}

// USR EQ の 5 系統の並び(本体の仕様): 0 フロント / 1 センター / 2 LFE / 3 バック / 4 サイド
export const SURROUND_ORDER = ['front', 'center', 'lfe', 'back', 'side'];

/**
 * タイトル別の USR EQ プリセットを作る。
 * mode: 'stereo'(1 系統)| 'surround'(5 系統)
 * intensity: 音作りの強さ(0〜2、1 が標準)
 * spatial: 7.1ch の前後チャンネルに加える方向補正の強さ(0〜2、1 が標準)
 * tune: 音の種類別の調整 { steps, gun, boom, voice, cue }(dB、省略時 0)。帯域は js/sound-bands.js
 */
export function buildTitlePreset(titleId, mode, intensity = 1, spatial = 1, tune = {}) {
  const data = FPS_DATA[titleId];
  if (!data) throw new Error($t('未知のタイトルです: {0}', [titleId]));
  const k = Math.min(2, Math.max(0, intensity)), s = Math.min(2, Math.max(0, spatial));
  let channels;
  const extras = tuneFilters(titleId, tune);
  const make = (level, list) => { const m = mergeBands(list, extras); return { preGain: level + m.offset, bands: fillBands(m.bands) }; };
  if (mode === 'stereo') {
    channels = [make(0, scaleGains(data.stereo, k))];
  } else if (mode === 'surround') {
    const base = scaleGains(data.surroundBase, k);
    channels = SURROUND_ORDER.map(ch => {
      // チャンネル間の音量差はプリアンプで付ける(本体の 7.1ch 個別音量には触れない)。
      // 後ろは方向補正で 4 kHz を下げる分だけ全体を上げるので、その上げ幅は補正の強さに比例させる
      const level = ch === 'back' ? data.levels.back * s : data.levels[ch] * Math.min(1, k);
      // LFE(低音専用)には、低音のうなりの調整(ローシェルフ)だけを反映する
      if (ch === 'lfe') return { preGain: level, bands: fillBands(extras.filter(x => x.type === FILTER.LS)) };
      return make(level, [...base, ...scaleGains(SPATIAL_CUES[ch] ?? [], s)]);
    });
  } else throw new Error($t('未知のモードです: {0}', [mode]));
  // 音割れ防止: 全チャンネル共通の量だけ下げ、チャンネル間の差は保つ
  const over = Math.max(0, ...channels.map(c => c.preGain - safePreGain(c)));
  for (const c of channels) c.preGain = round1(Math.max(EQ_LIMITS.preGain.min, c.preGain - over));
  return {
    nCh: channels.length, nBand: EQ_LIMITS.bands, type: EQ_TYPE.PEQ, muteMask: 0,
    xfeedFront: 0, xfeedBack: 0,                       // クロスフィードは左右の分離を狭めるので競技用途では切る
    impedance: 0, sensitivity: 0, unusedPreGain10: [], channels,
  };
}
