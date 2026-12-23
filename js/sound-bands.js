// 音の種類ごとの周波数帯域(タイトル別)。グラフの帯表示と、音の種類別の調整に使う。
//
// 数値は analysis/research/<id>.json に記録した公開情報から拾ったもの(footsteps.bands / maskers / otherCues)。
// 足音そのものの公式スペクトラムはどのタイトルも公開されていないため、帯域は「公開されている分析・ガイドが示す範囲」であり、
// 目安として扱う。タイトル固有の数値が見つからなかった種類は GENERIC の一般的な目安を使い、generic: true を付ける(画面では点線)。
//   一般的な目安の出どころ: SteelSeries の帯域表(低域 20〜250 Hz = 爆発・うなり、中域 250 Hz〜4 kHz = 声・足音・銃声・リロード)、
//   複数ガイドに共通する「銃声の胴鳴り 60〜250 Hz」「リロードのクリック 2〜4 kHz」。
import { FILTER } from './protocol.js';
import { $t } from './i18n.js';

// 調整できる音の種類(表示順)。color はグラフの帯とスライダーの印の色
export const SOUND_KINDS = [
  { id: 'steps', label: $t('足音'), color: '#00d67a' },
  { id: 'gun', label: $t('銃声'), color: '#ffb83e' },
  { id: 'boom', label: $t('爆発・低音のうなり'), color: '#8e7bff' },
  { id: 'voice', label: $t('キャラクター音声・ボイス'), color: '#4fa3ff' },
  { id: 'cue', label: $t('リロード・操作音'), color: '#ff7ab8' },
];
export const TUNE_LIMIT = 6;      // 種類ごとの調整幅(±dB)

// [下限 Hz, 上限 Hz, 帯の短い説明]
const GENERIC = {
  steps: [[150, 450, $t('重み')], [1000, 4000, $t('輪郭')]],
  gun: [[60, 250, $t('胴鳴り')]],
  boom: [[20, 250, '']],
  voice: [[250, 4000, '']],
  cue: [[2000, 4000, '']],
};

// タイトル固有の公開値がある種類だけを書く(無い種類は GENERIC)
const TITLE = {
  apex: {
    steps: [[200, 450, $t('重み')], [1500, 4000, $t('輪郭')]],      // DoveSonic の分析 200〜450 Hz / 2.3〜3.8 kHz、複数ガイド 1.5〜4 kHz
    boom: [[20, 250, '']],                                          // ガイド: 100〜250 Hz 以下のうなり
    cue: [[1500, 4000, '']],                                        // シールドバッテリー・ジップライン 1.5〜4 kHz
  },
  valorant: {
    steps: [[100, 450, $t('重み')], [1600, 4000, $t('輪郭')]],      // 120 / 250 Hz、200〜450 Hz、1.6〜2 kHz、2〜4 kHz
    gun: [[60, 250, $t('胴鳴り')]],
    boom: [[20, 250, '']],
    voice: [[250, 4000, '']],
  },
  cs2: {
    steps: [[250, 500, $t('重み')], [2000, 4000, $t('輪郭')]],      // csdb.gg の帯域表
    gun: [[60, 250, $t('胴鳴り')], [500, 2000, $t('中域')]],
    boom: [[20, 150, '']],                                          // HE・C4: 20〜150 Hz
    voice: [[500, 2000, '']],                                       // ボイスチャット 500 Hz〜2 kHz
    cue: [[2000, 4000, $t('リロード')], [4000, 8000, $t('ピン・薬莢')]],
  },
  fortnite: {},                                                     // 数値の公開なし(足音は「一般に 1〜4 kHz」の記述のみ)
  cod: {
    steps: [[140, 300, $t('重み')], [1100, 5800, $t('輪郭')]],      // DoveSonic の Warzone 分析
    boom: [[20, 75, '']],                                           // 60〜75 Hz 以下のうなり
    cue: [[1100, 5800, '']],                                        // リロード・装備の音
  },
  r6: {
    steps: [[100, 500, $t('重み')], [3000, 4000, $t('輪郭')]],      // スペクトログラムの分析(1 例)
    boom: [[20, 250, '']],
    cue: [[2000, 4000, '']],
  },
  ow2: {
    steps: [[2000, 4000, $t('輪郭')]],
    boom: [[20, 250, '']],
  },
  pubg: {
    steps: [[120, 180, $t('重み')], [1000, 4000, $t('輪郭')]],      // 150 Hz 付近 / 1〜4 kHz
    boom: [[100, 500, '']],                                         // 車両・爆発の低音 100〜500 Hz
  },
  tarkov: {
    steps: [[200, 320, $t('重み')], [1000, 4000, $t('輪郭')]],      // 公式 Sonar Arena プリセット 200 Hz / 3〜4 kHz、分析 320 Hz / 1〜1.7 kHz
    gun: [[70, 200, $t('胴鳴り')], [9000, 12000, $t('方向の手がかり')]],
    boom: [[20, 100, '']],
    cue: [[9000, 12000, '']],                                       // 装填・跳弾 9〜12 kHz
  },
  finals: {
    steps: [[2500, 5000, $t('輪郭')]],
  },
  deltaforce: {
    steps: [[1000, 4000, $t('輪郭')]],                              // ガイド 1 件の目安(実測なし)
    boom: [[20, 120, '']],                                          // ガイド 1 件: 60〜120 Hz
  },
  generic: {},
};

/** タイトルの帯域一覧: [{ kind, from, to, note, generic }] */
export function soundBands(titleId) {
  const own = TITLE[titleId] ?? {};
  return SOUND_KINDS.flatMap(k => (own[k.id] ?? GENERIC[k.id]).map(([from, to, note]) => ({ kind: k.id, from, to, note, generic: !own[k.id] })));
}

const round = (v, n) => Math.round(v * n) / n;
/**
 * 音の種類別の調整(tune: { steps: dB, gun: dB, … })を、その帯域にかけるフィルターの一覧にする。
 * 20 Hz から始まる帯はローシェルフ、それ以外は帯の中心に置いたピークで、帯の幅に合わせた Q にする。
 */
export function tuneFilters(titleId, tune = {}) {
  const out = [];
  for (const b of soundBands(titleId)) {
    const g = Math.min(TUNE_LIMIT, Math.max(-TUNE_LIMIT, Number(tune[b.kind]) || 0));
    if (!g) continue;
    if (b.from <= 25) out.push({ type: FILTER.LS, freq: b.to, gain: round(g, 10), q: 0.7 });
    else {
      const fc = Math.sqrt(b.from * b.to);
      out.push({ type: FILTER.Peak, freq: Math.round(fc), gain: round(g, 10), q: round(Math.min(3, Math.max(0.5, fc / (b.to - b.from))), 100) });
    }
  }
  return out;
}
