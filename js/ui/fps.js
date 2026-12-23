// ゲームプロファイル画面: タイトル別の音作り(USR EQ)と、ヘッドホン補正(SPK EQ)の組み合わせ。
import { h, app, toast, fmtDb, graph, drawGraph, legend, COLORS, download, pageHead, card, slider, toggle, chip, go, applied, loadJson, saveJson } from './core.js';
import { TITLES, titleById, buildTitlePreset } from '../fps-profiles.js';
import { logGrid, channelResponse } from '../dsp.js';
import { makeProfile } from '../profiles.js';
import { hex } from '../protocol.js';
import { openInEditor } from './eq.js';
import { saveCard, correctionSlotPicker, confirmCorrectionOverwrite, saveCorrection } from './save.js';
import { SOUND_KINDS, TUNE_LIMIT, soundBands } from '../sound-bands.js';
import { $t } from '../i18n.js';

const FREQS = logGrid(20, 20000, 24);
const saved = loadJson('t71studio.game.v1') ?? {};
export const st = { title: saved.title ?? 'apex', mode: null, intensity: saved.intensity ?? 100, spatial: saved.spatial ?? 100, withCorrection: saved.withCorrection ?? true, tune: { ...(saved.tune ?? {}) } };
if (!TITLES.some(t => t.id === st.title)) st.title = TITLES[0].id;
const remember = () => saveJson('t71studio.game.v1', { title: st.title, intensity: st.intensity, spatial: st.spatial, withCorrection: st.withCorrection, tune: st.tune });
export const MODE_LABEL = { stereo: '2.0ch', surround: '7.1ch' };

// タイルの色と頭文字(ゲームのロゴや画像は使わない)
const LOOK = {
  apex: ['AP', '#ff5a4d'], valorant: ['VA', '#ff6b81'], cs2: ['CS', '#f5a623'], fortnite: ['FN', '#4fa3ff'], cod: ['CD', '#9ad14b'], r6: ['R6', '#c9d1d9'],
  ow2: ['OW', '#ff9b3d'], pubg: ['PG', '#e9c46a'], tarkov: ['EF', '#a3b18a'], finals: ['TF', '#ffd400'], deltaforce: ['DF', '#7fb069'], generic: ['FPS', '#00d67a'],
};
export function tile(t, { on, onclick, compact, badge } = {}) {
  const [mono, color] = LOOK[t.id] ?? [t.name.slice(0, 2).toUpperCase(), '#cf2c25'];
  return h('button', { class: `tile ${on ? 'on' : ''}`, style: `--accent:${color}`, 'aria-pressed': String(!!on), onclick },
    h('span', { class: 'mono' }, mono), h('span', { class: 'nm' }, t.name),
    !compact && h('span', { class: 'rec' }, $t('おすすめ: {0}', [t.recommend])),
    badge && h('span', { class: 'act' }, badge));
}

// 表示と既定の選択は USB モードを基準にする(本体内部の処理は、固定がオフだと流れている音声で 2.0ch / 7.1ch が切り替わる)
export const deviceMode = () => (app.device ? (app.device.usbModeIndex === 1 ? 'surround' : 'stereo') : null);

export function buildGameProfile(titleId = st.title, mode = st.mode ?? deviceMode() ?? 'stereo', withCorrection = st.withCorrection) {
  const title = titleById(titleId);
  const useCorr = withCorrection && app.correction;
  return makeProfile({
    name: `${title.name} ${MODE_LABEL[mode]}${useCorr ? ` × ${app.correction.label}` : ''}`,
    note: title.summary,
    usr: { enable: true, headroom: 0, preset: buildTitlePreset(titleId, mode, st.intensity / 100, st.spatial / 100, st.tune) },
    spk: useCorr ? { enable: true, headroom: 0, preset: app.correction.preset } : null,
    meta: { game: titleId, tune: { ...st.tune }, intensity: st.intensity, spatial: mode === 'surround' ? st.spatial : null, headphone: useCorr ? { label: app.correction.label, source: app.correction.source, target: app.correction.target } : null },
  });
}

// いま T71 に入っている USR EQ が、このアプリで書き込んだどのタイトルか(違えば null)
export function activeGameId() {
  const dev = app.device, now = dev ? applied.get().usr : null;
  return now && now.hex === hex(dev.eq.usr.presetBytes ?? []) && dev.eq.usr.groupCfg?.enable ? (now.game ?? null) : null;
}

export function render(root) {
  const dev = app.device;
  const dm = deviceMode();
  if (dm && st.mode === null) st.mode = dm;
  const mode = st.mode ?? 'stereo';
  const title = titleById(st.title);
  const preset = buildTitlePreset(st.title, mode, st.intensity / 100, st.spatial / 100, st.tune);
  const mismatch = dev && !dev.canWriteUsr(mode === 'surround' ? 5 : 1);
  const activeGame = activeGameId();

  // 音の種類ごとの帯域(種類ごとに 1 段)。タイトル固有の公開値がない種類は点線で示す
  const kindOf = Object.fromEntries(SOUND_KINDS.map((k, i) => [k.id, { ...k, row: i }]));
  const bands = soundBands(st.title);
  // 同じ種類の 2 本目以降の帯は、種類の名前を繰り返さず説明だけを書く(狭い帯でも収まるように)
  const lanes = bands.map((b, i) => ({ row: kindOf[b.kind].row, from: b.from, to: b.to, color: kindOf[b.kind].color, dashed: b.generic,
    label: !b.note ? kindOf[b.kind].label : bands.findIndex(o => o.kind === b.kind) === i ? $t('{0}({1})', [kindOf[b.kind].label, b.note]) : b.note }));
  const tuned = SOUND_KINDS.some(k => st.tune[k.id]);
  const hz = v => (v >= 1000 ? `${v / 1000} kHz` : `${v} Hz`);
  const tuneRow = k => {
    const val = st.tune[k.id] ?? 0;
    const out = h('output', null, fmtDb(val));
    const range = bands.filter(b => b.kind === k.id).map(b => `${hz(b.from)}〜${hz(b.to)}`).join(' / ');
    return h('div', { class: 'slide tune' }, h('span', { class: 'lbl' }, h('i', { class: 'dot', style: `background:${k.color}` }), h('span', null, k.label, h('small', null, range))),
      h('input', { type: 'range', min: -TUNE_LIMIT, max: TUNE_LIMIT, step: 0.5, value: val, 'aria-label': k.label,
        oninput: e => { out.textContent = fmtDb(Number(e.target.value)); },
        onchange: e => { st.tune[k.id] = Number(e.target.value); remember(); app.refresh(); } }), out);
  };

  const canvas = graph(c => {
    const ch = preset.channels;
    const series = mode === 'stereo'
      ? [{ freqs: FREQS, db: channelResponse(ch[0], FREQS), color: COLORS.main, width: 2.5, fill: COLORS.fill }]
      : [
        { freqs: FREQS, db: channelResponse(ch[2], FREQS), color: COLORS.dim, width: 1.5, dash: [4, 4] },
        { freqs: FREQS, db: channelResponse(ch[1], FREQS), color: COLORS.ok, width: 1.5 },
        { freqs: FREQS, db: channelResponse(ch[4], FREQS), color: COLORS.pink, width: 1.5 },
        { freqs: FREQS, db: channelResponse(ch[3], FREQS), color: COLORS.alt, width: 2.5 },
        { freqs: FREQS, db: channelResponse(ch[0], FREQS), color: COLORS.main, width: 2.5 },
      ];
    drawGraph(c, series, { yMin: -18, yMax: 9, yStep: 3, lanes });
  }, 350);

  const pct = v => `${v}%`;
  const left = card(['game', $t('タイトルを選ぶ')],
    h('div', { class: 'titles' }, TITLES.map(t => tile(t, { on: st.title === t.id, badge: activeGame === t.id ? chip($t('使用中'), 'ok') : null, onclick: () => { st.title = t.id; remember(); app.refresh(); } }))));

  const detail = card(['sliders', $t('{0} ・ {1}', [title.name, MODE_LABEL[mode]]),
    h('div', { class: 'seg', role: 'group', 'aria-label': $t('作るプロファイル:') }, ['stereo', 'surround'].map(m => h('button', { class: mode === m ? 'on' : '', onclick: () => { st.mode = m; app.refresh(); } }, MODE_LABEL[m])))],
    h('div', { class: 'row' },
      chip($t('おすすめ: {0}', [title.recommend]), 'tint'),
      dm && chip($t('T71 は現在 {0} モード', [MODE_LABEL[dm]]), 'ok', 'usb')),
    h('p', null, title.summary),
    h('p', { class: 'note' }, title.tip),
    canvas,
    mode === 'stereo' ? legend([[COLORS.main, $t('全体にかかる音作り(プリアンプ込み)')]])
      : legend([[COLORS.main, $t('フロント')], [COLORS.alt, $t('バック')], [COLORS.pink, $t('サイド')], [COLORS.ok, $t('センター')], [COLORS.dim, $t('LFE(低音専用)')]]),
    slider($t('効きの強さ'), { min: 0, max: 200, step: 10, value: st.intensity, format: pct, oncommit: v => { st.intensity = v; remember(); app.refresh(); } }),
    h('div', { class: 'tune-box stack' },
      h('div', { class: 'row between' }, h('strong', null, $t('音の種類ごとの調整')),
        tuned && h('button', { class: 'small ghost', onclick: () => { st.tune = {}; remember(); app.refresh(); } }, $t('すべて 0 dB に戻す'))),
      SOUND_KINDS.map(tuneRow),
      h('small', null, $t('上げるとその音が聞き取りやすく、下げると目立たなくなります。帯域が重なる音は一緒に変わります。')),
      bands.some(b => b.generic) && h('small', null, $t('グラフ上の点線の帯は、このタイトル固有の公開値がないため一般的な目安を示しています。'))),
    mode === 'surround' && slider($t('空間強調'), { min: 0, max: 200, step: 10, value: st.spatial, format: pct, oncommit: v => { st.spatial = v; remember(); app.refresh(); } }),
    app.correction
      ? toggle($t('{0} の補正を SPK EQ に入れる', [app.correction.label]), st.withCorrection, v => { st.withCorrection = v; remember(); app.refresh(); },
        { hint: $t('測定: {0} / ターゲット: {1}', [app.correction.source, app.correction.target]) })
      : h('p', { class: 'note' }, $t('まだ機器の補正がありません。「ヘッドホン補正」で使用機器を選ぶと、機器 × タイトルの組み合わせプロファイルを作れます(補正なしでも書き込めます)。'),
        ' ', h('button', { class: 'small', onclick: () => go('headphone') }, $t('ヘッドホン補正へ'))),
    mismatch && h('p', { class: 'note warn' }, $t('T71 は {0} モードです。{1} 用は書き込めません。上の切り替えを {2} にするか、「本体設定」で USB モードを変更してください。', [MODE_LABEL[dm], MODE_LABEL[mode], MODE_LABEL[dm]]),
      ' ', h('button', { class: 'small', onclick: () => go('settings') }, $t('本体設定'))),
    h('details', { class: 'more' }, h('summary', null, $t('そのほかの操作')),
      h('div', { class: 'row' },
        h('button', { onclick: () => { const p = buildGameProfile(); app.library.add(p); toast($t('「{0}」をマイプロファイルに保存しました', [p.name]), 'ok'); } }, $t('マイプロファイルに保存')),
        h('button', { class: 'ghost', onclick: () => { const p = buildGameProfile(); download(`${p.name}.t71profile.json`, JSON.stringify(p, null, 2)); } }, $t('ファイルに書き出す')),
        h('button', { class: 'ghost', onclick: () => { openInEditor('usr', preset, `${title.name} ${MODE_LABEL[mode]}`); go('eq'); } }, $t('イコライザーで微調整'))),
      h('small', null, mode === 'surround'
        ? $t('T71 は通常のヘッドホンでは 7.1ch を HRTF ではなくダウンミックスで 2ch にします。前後を聞き分けやすくするため、前と後ろのチャンネルに「方向決定帯域」の補正(後ろ: 1 kHz 付近と 12 kHz 付近を強調、前: 400 Hz 付近と 4 kHz 付近を強調)を加えています。効き方には個人差があるので、違和感があれば空間強調を下げてください。')
        : $t('2.0ch では T71 の USR EQ は左右共通の 1 系統です。ゲーム側の立体音響があるタイトルでは、高さや前後の手がかりがある 5〜12 kHz を大きく変えないようにしています。'))),
  );

  root.append(
    pageHead($t('ゲームプロファイル'), $t('遊ぶタイトルを選び、保存先の枠と名前を決めて保存するだけです。足音や銃声が聞き取りやすい音に切り替わります。')),
    h('div', { class: 'grid split' }, left, h('div', { class: 'stack' }, detail,
      !mismatch && saveCard('usr', {
        pending: () => ({ preset, enable: true, label: $t('{0} ・ {1}', [title.name, MODE_LABEL[mode]]) }),
        defaultName: `${title.name} ${MODE_LABEL[mode]}`.slice(0, 30),
        // ヘッドホン補正を組み合わせるときは、先に SPK EQ へ入れ、SPK EQ の枠にも保存する
        extra: st.withCorrection && app.correction && correctionSlotPicker(),
        beforeSave: async () => {
          if (!(st.withCorrection && app.correction)) return true;
          if (!confirmCorrectionOverwrite()) return false;
          await saveCorrection(dev);
          return true;
        },
        onSaved: () => applied.set('usr', { label: `${title.name} ${MODE_LABEL[mode]}`, game: st.title, hex: hex(dev.eq.usr.presetBytes ?? []) }),
      }))),
  );
}
