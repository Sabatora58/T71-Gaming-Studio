// タイトル別 FPS プロファイルの生成。
//   入力: analysis/research/<id>.json   … 公開情報の調査結果(出典つき)
//         analysis/<id>.json            … プレイ録画の実測(あるタイトルのみ)
//   出力: js/fps-data.js               … 画面が読み込む生成物(手で編集しない)
// 使い方: node tools/build-fps-profiles.mjs
//
// 手順(各タイトル):
//   1. 公開 EQ プリセットを周波数特性に直し、信頼度で重み付けした中央値(合意カーブ C)を求める
//   2. 実測があれば、足音の目立ちやすさから導いたカーブ(M)を重ねる
//   3. 開発元の公式情報などから決めた制約(RULES)を適用する
//   4. 2.0ch 用(1 系統)と 7.1ch 用(5 系統)の目標カーブを作り、T71 の 10 バンド PEQ で近似する
// 7.1ch: T71 は通常のヘッドホンでは「USR EQ(5 系統)→ ダウンミックス → SPK EQ」と処理し、HRTF は使わない
//   (Qudelix サポートの説明)。前後の聞き分けはチャンネル別 EQ でしか作れないため、方向決定帯域
//   (Blauert / So et al. 2011)に基づく補正を前・後ろのチャンネルに加える。論文は ±12 dB を使うが、
//   音色の変化を抑えるため ±1.5〜2.5 dB に留めている(強さは画面のスライダーで変えられる)。
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { autoEq, channelResponse, logGrid, safePreGain } from '../js/dsp.js';
import { FILTER } from '../js/protocol.js';
import { GRID, consensus, loadResearch } from './preset-consensus.mjs';
import { deriveTarget } from './derive-eq.mjs';

const root = new URL('../', import.meta.url);
const PK = FILTER.Peak;
const TITLE_ORDER = ['apex', 'valorant', 'cs2', 'fortnite', 'cod', 'r6', 'ow2', 'pubg', 'tarkov', 'finals', 'deltaforce'];

// タイトルごとの制約。根拠は analysis/research/<id>.json の該当項目。
//   scale        : 合意カーブに掛ける係数(根拠が弱いほど小さく)
//   protectBody  : 足音の「胴鳴り」があるとされる帯域。ここは -1.5 dB より深く削らない
//   trebleCap    : [周波数, 上限 dB]。この周波数より上はこれ以上持ち上げない
//   qMax         : フィルターの鋭さの上限(上下の手がかりが音程・音色にあるタイトルは緩やかにする)
//   hrtf         : ゲーム側にヘッドホン用の立体音響がある(2.0ch では 5〜12 kHz の手がかりを崩さない)
//   lfe / center : 7.1ch でのチャンネル音量の差(dB)
//   fallback     : 数値つきの公開 EQ プリセットも実測も無いタイトル。ほかのタイトルの目標カーブの中央値に scale を掛けて使う
const RULES = {
  apex: { scale: 0.6, measuredWeight: 1.4, protectBody: [180, 450], trebleCap: [6000, 1.0], qMax: 2, hrtf: false, lfe: -8, center: -1.5 },
  valorant: { scale: 0.9, protectBody: [100, 450], qMax: 2, hrtf: true, lfe: -6, center: -1 },
  cs2: { scale: 0.9, trebleCap: [8000, 0], qMax: 2, hrtf: true, lfe: -6, center: -1 },
  fortnite: { scale: 0.7, qMax: 1.2, hrtf: true, lfe: -6, center: -1 },
  cod: { scale: 0.8, protectBody: [120, 320], qMax: 2, hrtf: true, lfe: -10, center: -1.5 },
  r6: { scale: 0.8, protectBody: [100, 500], qMax: 1.4, hrtf: false, lfe: -5, center: -1 },
  ow2: { scale: 0.6, qMax: 1.4, hrtf: true, lfe: -5, center: -0.5 },
  pubg: { scale: 0.8, protectBody: [120, 200], qMax: 2, hrtf: true, lfe: -8, center: -1 },
  tarkov: { scale: 0.8, protectBody: [200, 400], qMax: 2, hrtf: true, lfe: -6, center: -1 },
  finals: { scale: 0.6, qMax: 1.4, hrtf: false, lfe: -8, center: -1 },
  // Delta Force: 周波数の公開値は 1 件の意見のみ(analysis/research/deltaforce.json)。ゲーム内に HRTF の切り替えがある
  deltaforce: { fallback: true, scale: 0.6, qMax: 1.4, hrtf: true, lfe: -8, center: -1 },
};

// 方向決定帯域にもとづくチャンネル別の補正(dB、1.0 = 標準の強さ)
const SPATIAL = {
  front: [{ type: PK, freq: 400, gain: 1.5, q: 1.2 }, { type: PK, freq: 4100, gain: 1.5, q: 1.0 }, { type: PK, freq: 1150, gain: -1.0, q: 1.2 }],
  back: [{ type: PK, freq: 1150, gain: 2.5, q: 1.0 }, { type: PK, freq: 12300, gain: 2.5, q: 1.4 }, { type: PK, freq: 4000, gain: -2.0, q: 1.0 }, { type: PK, freq: 350, gain: -1.0, q: 1.2 }],
  side: [],
  center: [{ type: FILTER.LS, freq: 150, gain: -3, q: 0.7 }],
};
const BACK_LEVEL = 1.5;                                   // 後ろは 4 kHz を下げる分、全体を少し上げて埋もれないようにする

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (v, half) => v.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - half); j <= Math.min(v.length - 1, i + half); j++) { s += v[j]; n++; } return s / n; });
const round1 = v => Math.round(v * 10) / 10;
const interp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  if (x >= xs.at(-1)) return ys.at(-1);
  const k = xs.findIndex(v => v > x);
  return ys[k - 1] + (ys[k] - ys[k - 1]) * Math.log(x / xs[k - 1]) / Math.log(xs[k] / xs[k - 1]);
};

function titleTarget(id, research, fallbackTarget) {
  const rule = RULES[id];
  const cons = consensus(research);
  let t = GRID.map(() => 0);
  if (cons.median) t = smooth(cons.median, 2).map(v => v * rule.scale);
  else if (rule.fallback) t = fallbackTarget.map(v => v * rule.scale);
  let measured = null;
  const mPath = new URL(`analysis/${id}.json`, root);
  if (existsSync(mPath)) {
    const analysis = JSON.parse(readFileSync(mPath, 'utf8'));
    const d = deriveTarget(analysis);
    t = t.map((v, i) => v + rule.measuredWeight * interp(d.bands, d.target, GRID[i]));
    measured = { recordings: analysis.recordings, minutes: analysis.minutes, labeling: analysis.labeling, analyzedAt: analysis.analyzedAt.slice(0, 10) };
  }
  t = GRID.map((f, i) => {
    let v = clamp(t[i], -6, 5);
    if (rule.protectBody && f >= rule.protectBody[0] && f <= rule.protectBody[1]) v = Math.max(v, -1.5);
    if (rule.trebleCap && f >= rule.trebleCap[0]) v = Math.min(v, rule.trebleCap[1]);
    return v;
  });
  return { target: smooth(t, 1), cons, measured };
}

// 目標カーブ(GRID 上の dB)を PEQ で近似する
function fit(target, { qMax, bands = 8 }) {
  const flat = { freq: GRID, db: GRID.map(() => 0) };
  const r = autoEq({ freq: GRID, db: target.map(v => -v) }, flat, { bands, fMin: 30, fMax: 14000, maxBoost: 6, maxCut: 8, qMin: 0.5, qMax, trebleWeight: 0.6 });
  return r.channel.bands.filter(b => b.type !== FILTER.Bypass).map(b => ({ type: b.type, freq: b.freq, gain: b.gain, q: Math.round(b.q * 100) / 100 }));
}

function buildTitle(id, research, fallbackTarget) {
  const rule = RULES[id];
  const { target, cons, measured } = titleTarget(id, research, fallbackTarget);
  // 2.0ch: ゲーム側の HRTF がある場合は 5〜12 kHz(高さ・前後の手がかり)を ±2 dB 以内に抑え、鋭さも 1.4 までにする
  const stereoTarget = rule.hrtf ? target.map((v, i) => (GRID[i] >= 5000 && GRID[i] <= 12500 ? clamp(v, -2, 2) : v)) : target;
  const stereo = fit(stereoTarget, { qMax: rule.hrtf ? Math.min(rule.qMax, 1.4) : rule.qMax });
  // 7.1ch: タイトルのカーブは 6 バンド以内で近似し、残りの枠にチャンネル別の方向補正をそのまま足す
  // (補正を別枠にしておくと、画面の「空間強調」スライダーで補正だけを強弱できる)
  const surroundBase = fit(target, { qMax: Math.max(rule.qMax, 1.4), bands: 6 });
  const titleSpecific = cons.used.filter(u => u.weight >= 1).length;
  const grade = measured ? 'A' : (titleSpecific >= 3 && cons.used.some(u => u.reliability !== 'low') ? 'B' : 'C');
  const sources = (research.allSources ?? []).filter(s => s.url).sort((a, b) => (a.type === 'official' ? 0 : 1) - (b.type === 'official' ? 0 : 1));
  return {
    stereo, surroundBase, levels: { front: 0, center: rule.center, lfe: rule.lfe, back: BACK_LEVEL, side: 0 },
    hrtf: rule.hrtf,
    basis: {
      grade, measured, presetsUsed: cons.used.length, presetsFound: (research.publishedEqPresets ?? []).length,
      sourceCount: (research.allSources ?? []).length, researchedAt: research.researchedAt ?? null,
      presets: cons.used.slice(0, 6).map(u => ({ name: String(u.name).slice(0, 60), url: u.url ?? null, reliability: u.reliability })),
      sources: sources.slice(0, 8).map(s => ({ url: s.url, what: String(s.what ?? '').slice(0, 90), type: s.type ?? '' })),
    },
    target: target.map(round1),
  };
}

const research = loadResearch();
const out = {};
const OWN = TITLE_ORDER.filter(id => !RULES[id].fallback);      // 自前の根拠(公開プリセット・実測)でカーブを作れるタイトル
for (const id of TITLE_ORDER) if (!research[id]) throw new Error(`調査結果がありません: ${id}`);
for (const id of OWN) out[id] = buildTitle(id, research[id]);
const median = GRID.map((_, i) => { const v = OWN.map(id => out[id].target[i]).sort((a, b) => a - b); const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; });
for (const id of TITLE_ORDER) if (RULES[id].fallback) {
  if (consensus(research[id]).median) throw new Error(`${id}: 公開プリセットが見つかったので fallback を外してください`);
  out[id] = buildTitle(id, research[id], median);
}
for (const id of TITLE_ORDER) { const v = out[id]; delete out[id]; out[id] = v; }      // 表示順に並べ直す
// 汎用: 全タイトルの目標カーブの中央値
{
  const med = median;
  out.generic = {
    stereo: fit(med, { qMax: 1.4 }), surroundBase: fit(med, { qMax: 1.4, bands: 6 }), levels: { front: 0, center: -1, lfe: -6, back: BACK_LEVEL, side: 0 }, hrtf: false,
    basis: { grade: 'C', measured: null, presetsUsed: 0, presetsFound: 0, sourceCount: 0, researchedAt: null, presets: [], sources: [] },
    target: med.map(round1),
  };
}

const header = `// このファイルは tools/build-fps-profiles.mjs が生成します。手で編集しないでください。
// 生成日: ${new Date().toISOString().slice(0, 10)}  /  根拠: analysis/research/*.json(公開情報)と analysis/*.json(録画の実測)
`;
writeFileSync(new URL('js/fps-data.js', root), `${header}export const GRID_HZ = ${JSON.stringify(GRID.map(f => Math.round(f)))};\nexport const SPATIAL_CUES = ${JSON.stringify(SPATIAL)};\nexport const FPS_DATA = ${JSON.stringify(out, null, 1)};\n`);

// 確認用の表示
const at = [40, 100, 250, 500, 1000, 2000, 4000, 8000, 12500];
const idx = at.map(f => GRID.reduce((b, g, i) => (Math.abs(Math.log(g / f)) < Math.abs(Math.log(GRID[b] / f)) ? i : b), 0));
const grid = logGrid();
console.log('title     根拠  ' + at.map(f => String(f).padStart(6)).join('') + '   2.0ch のフィルター数 / 近似誤差');
for (const [id, t] of Object.entries(out)) {
  const ch = { preGain: 0, bands: t.stereo };
  const resp = channelResponse(ch, GRID, { includePreGain: false });
  const err = Math.sqrt(GRID.reduce((s, f, i) => s + (f >= 40 && f <= 12500 ? (resp[i] - t.target[i]) ** 2 : 0), 0) / GRID.filter(f => f >= 40 && f <= 12500).length);
  console.log(id.padEnd(10), t.basis.grade.padEnd(4), idx.map(i => t.target[i].toFixed(1).padStart(6)).join(''), `   ${t.stereo.length} / ${err.toFixed(2)} dB  pre ${safePreGain(ch)}  max ${Math.max(...channelResponse(ch, grid, { includePreGain: false })).toFixed(1)}`);
}
