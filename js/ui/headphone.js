// ヘッドホン補正画面: squig.link の測定データから、使用機器に合わせた SPK EQ を作る。
import { h, app, run, toast, graph, drawGraph, legend, COLORS, saveJson, pickFiles, pageHead, icon, applied } from './core.js';
import { hex } from '../protocol.js';
import { saveCard } from './save.js';
import * as S from '../squig.js';
import { autoEq, averageCurves, parseCurveText, logGrid } from '../dsp.js';
import { FILTER, FILTER_CODE, EQ_TYPE, EQ_LIMITS } from '../protocol.js';
import { openInEditor } from './eq.js';
import { $t, localeTag } from '../i18n.js';

// 条件付きの子要素(false / null)を除いて追加する
const add = (parent, ...children) => parent.append(...children.flat().filter(c => c !== false && c !== null && c !== undefined));

const st = {
  index: null, loading: null, progress: [0, 0], query: '', type: '', results: [],
  item: null, variant: 0, measurement: null, targets: [], targetName: '', target: null, targetSource: '',
  mode: 'avg', fMax: 10000, maxBoost: 6, result: null, busy: false, error: '',
  fresh: false, stale: false,       // fresh: この起動中に最新を取得済み / stale: 前回の控えを仮表示中
};
const FLAT_TARGET = $t('(平坦)');
// 用途別のおすすめ(表示用)。どのターゲットが当てはまるかは squig.js の recommendTargets が決める
const USES = {
  fps: [$t('FPS(競技)'), $t('低音を盛らないニュートラル系。爆発や環境音のうなりが増えず、足音が埋もれにくくなります。')],
  media: [$t('音楽・映画・没入感重視のゲーム'), $t('低音に厚みのある Harman 系。多くの人が好ましいと感じた特性をもとにした目標で、迫力が出ます(足音の聞き取りには不利です)。')],
  voice: [$t('通話・配信・音の確認'), $t('拡散音場(DF)系かニュートラル系。中域が素直で、声がはっきり聞こえます。')],
};

// 機種一覧は起動のたびに squig.link から取り直す(常に最新)。
// 取得が終わるまでは前回の控えを仮表示し、ネットワークに届かないときは控えのまま使う。
async function ensureIndex(force = false) {
  if (st.fresh && !force) return;
  if (st.loading) return st.loading;
  st.loading = (async () => {
    st.error = '';
    try {
      if (!st.index) { st.index = await S.cacheGet(); st.stale = !!st.index; if (st.index) redraw(); }
      const dbs = await S.loadDatabases();
      st.progress = [0, dbs.length]; redraw();
      const latest = await S.buildIndex(dbs, { onProgress: (d, t) => { st.progress = [d, t]; const el = document.getElementById('squigProgress'); if (el) { el.max = t; el.value = d; } } });
      if (!latest.entries.length) throw new Error($t('機種一覧が空でした'));
      // 一覧を差し替えても、選択中の機種は同じものを指し続ける
      if (st.item) st.item = latest.entries.find(e => e.db === st.item.db && e.files[0] === st.item.files[0]) ?? st.item;
      st.index = latest; st.fresh = true; st.stale = false;
      await S.cacheSet(latest);
    } catch (e) {
      st.error = st.index
        ? $t('squig.link から最新の一覧を取得できませんでした({0})。前回 {1} に取得した一覧を表示しています', [e.message, new Date(st.index.builtAt).toLocaleString(localeTag())])
        : $t('squig.link に接続できませんでした: {0}', [e.message]);
    } finally { st.loading = null; redraw(); }
  })();
  return st.loading;
}

// この画面を表示中のときだけ描き直す(他の画面での入力を邪魔しない)。検索欄に入力中ならカーソルを保つ。
function redraw() {
  if (app.tab !== 'headphone' && app.tab !== 'wizard') return;
  const typing = document.activeElement?.type === 'search';
  app.refresh();
  if (typing) { const el = document.querySelector('#main input[type=search]'); el?.focus(); el?.setSelectionRange(el.value.length, el.value.length); }
}

// アプリ起動時に呼ぶ: 画面を開く前から最新の一覧を取りに行く
export function preload() { ensureIndex(); }

function compute() {
  st.result = null;
  if (!st.measurement || !st.target) return;
  const opts = { fMax: st.fMax, maxBoost: st.maxBoost };
  const curves = [st.measurement.L, st.measurement.R].filter(Boolean);
  if (st.mode === 'lr' && curves.length === 2) {
    const rs = curves.map(c => autoEq(c, st.target, opts));
    // 左右で同じ基準レベルになるよう、プリアンプは小さい方(より下げる方)に揃える
    const pre = Math.min(...rs.map(r => r.channel.preGain));
    rs.forEach(r => { r.channel.preGain = pre; });
    st.result = { perSide: rs, channels: rs.map(r => r.channel) };
  } else {
    const r = autoEq(curves.length > 1 ? averageCurves(curves) : curves[0], st.target, opts);
    st.result = { perSide: [r], channels: [r.channel, structuredClone(r.channel)] };
  }
}

async function selectItem(item) {
  st.item = item; st.variant = 0; st.measurement = null; st.result = null; st.targets = []; st.target = null; st.error = '';
  st.busy = true; app.refresh();
  try {
    st.measurement = await S.loadMeasurement(item, 0);
    try { st.targets = await S.loadTargetList(item.base); } catch { st.targets = []; }
    const pick = S.pickDefaultTarget(st.targets, item.type);
    await chooseTarget(pick ?? FLAT_TARGET, false);
  } catch (e) { st.error = e.message; }
  st.busy = false; compute(); app.refresh();
}

async function chooseTarget(name, recompute = true) {
  st.targetName = name;
  try {
    if (name === FLAT_TARGET) { const f = logGrid(20, 20000, 12); st.target = { freq: f, db: f.map(() => 0) }; st.targetSource = $t('平坦'); }
    else { st.target = await S.loadTarget(st.item.base, name); st.targetSource = `${st.item.source} / ${name}`; }
  } catch (e) { st.target = null; st.error = $t('ターゲット「{0}」を取得できませんでした', [name]); }
  if (recompute) { compute(); app.refresh(); }
}

function presetFromResult() {
  return {
    nCh: 2, nBand: EQ_LIMITS.bands, type: EQ_TYPE.PEQ, muteMask: 0, xfeedFront: 0, xfeedBack: 0,
    impedance: 0, sensitivity: 0, unusedPreGain10: [], channels: structuredClone(st.result.channels),
  };
}

function remember() {
  const label = st.item ? `${st.item.brand} ${st.item.name}`.trim() : $t('読み込んだ測定ファイル');
  app.correction = { label, source: st.item?.source ?? $t('ファイル'), target: st.targetSource, preset: presetFromResult(), savedAt: new Date().toISOString() };
  saveJson('t71studio.correction.v1', app.correction);
}

export function render(root, { embedded = false, onUse } = {}) {
  ensureIndex();
  const dev = app.device;
  const search = h('input', { type: 'search', placeholder: $t('機種名で検索(例: mangird top / hd 600)'), value: st.query, style: 'flex:1; min-width:220px', 'aria-label': $t('機種名で検索') });
  const typeSel = h('select', { 'aria-label': $t('種類で絞り込み') }, [['', $t('すべての種類')], ['IEMs', $t('イヤホン')], ['Headphones', $t('ヘッドホン')], ['Earbuds', $t('インナーイヤー')], ['5128', $t('イヤホン(5128 測定)')]]
    .map(([v, t]) => h('option', { value: v, selected: st.type === v }, t)));
  const list = h('div', { class: 'list' });
  const paintList = () => {
    list.replaceChildren();
    if (!st.index) return;
    st.results = S.searchIndex(st.index.entries, st.query, { type: st.type });
    if (!st.query.trim()) { list.append(h('div', { class: 'empty' }, $t('機種名を入力してください'))); return; }
    if (!st.results.length) { list.append(h('div', { class: 'empty' }, $t('見つかりませんでした。メーカー名や型番の一部で試すか、下の「測定ファイルを読み込む」を使ってください'))); return; }
    for (const r of st.results) {
      list.append(h('button', { class: st.item === r ? 'on' : '', onclick: () => selectItem(r) },
        h('span', null, `${r.brand} ${r.name}`), h('span', { class: 'src' }, $t('{0} ・ {1}', [S.typeLabel(r.type), r.source]))));
    }
  };
  let timer;
  search.oninput = () => { st.query = search.value; clearTimeout(timer); timer = setTimeout(paintList, 120); };
  typeSel.onchange = () => { st.type = typeSel.value; paintList(); };
  paintList();

  const left = h('div', { class: 'card stack' },
    h('h2', null, $t('1. 使っているイヤホン・ヘッドホンを選ぶ')),
    st.loading && h('div', null, h('p', null, st.index ? $t('squig.link から最新の機種一覧を取得しています(その間は前回の一覧で検索できます)…') : $t('squig.link から最新の機種一覧を取得しています(30〜60 秒)…')), h('progress', { id: 'squigProgress', max: st.progress[1] || 1, value: st.progress[0] })),
    st.index && h('div', { class: 'row' }, search, typeSel),
    st.index && list,
    st.index && h('div', { class: 'row between' },
      h('small', null, $t('{0} 件 ・ {1} 取得{2}', [st.index.entries.length.toLocaleString(), new Date(st.index.builtAt).toLocaleString(localeTag()), st.fresh ? $t('(最新)') : $t('(前回の控え)')])),
      h('button', { class: 'small ghost', disabled: !!st.loading, onclick: () => { ensureIndex(true); app.refresh(); } }, $t('今すぐ取り直す'))),
    h('div', { class: 'row' },
      h('button', { class: 'ghost small', onclick: async () => {
        const files = await pickFiles({ accept: '.txt,.csv', multiple: true });
        if (!files.length) return;
        try {
          const curves = files.slice(0, 2).map(f => parseCurveText(f.text));
          st.item = null; st.measurement = { L: curves[0], R: curves[1] ?? null, file: files.map(f => f.name).join(', ') };
          if (!st.target) await chooseTarget(FLAT_TARGET, false);
          st.error = ''; compute(); app.refresh();
        } catch (e) { toast(e.message, 'error'); }
      } }, $t('測定ファイルを読み込む(L / R の .txt)')),
      h('button', { class: 'ghost small', onclick: async () => {
        const [f] = await pickFiles({ accept: '.txt,.csv' });
        if (!f) return;
        try { st.target = parseCurveText(f.text); st.targetName = f.name; st.targetSource = $t('ファイル: {0}', [f.name]); compute(); app.refresh(); } catch (e) { toast(e.message, 'error'); }
      } }, $t('ターゲット曲線をファイルから読む')),
    ),
    st.error && h('p', { class: 'note warn' }, st.error),
    h('small', null, $t('測定データは squig.link に参加している各レビュアーのものです。測定器や装着状態で数 dB 変わるため、補正結果は出発点として使ってください。'),
      ' ', h('a', { href: 'https://squig.link/', target: '_blank', rel: 'noopener' }, 'squig.link')),
  );

  const right = h('div', { class: 'card stack' }, h('h2', null, $t('2. 補正を確認する')));
  if (st.busy) add(right, h('p', null, $t('測定データを取得しています…')));
  else if (!st.measurement) add(right, h('div', { class: 'empty' }, $t('左で機種を選ぶと、ここに補正結果が表示されます')));
  else {
    const r = st.result, sides = r?.perSide ?? [];
    const variants = st.item && st.item.files.length > 1 && h('label', null, $t('測定の種類 '),
      h('select', { onchange: async e => {
        st.variant = Number(e.target.value);
        await run(null, async () => { st.measurement = await S.loadMeasurement(st.item, st.variant); compute(); app.refresh(); });
      } }, st.item.files.map((f, i) => h('option', { value: i, selected: st.variant === i }, st.item.suffixes[i] || f))));
    const targetSel = h('label', null, $t('ターゲット '),
      h('select', { onchange: e => chooseTarget(e.target.value) },
        [...new Set([...(st.item ? st.targets : []), FLAT_TARGET, st.targetName])].filter(Boolean).map(t => h('option', { value: t, selected: st.targetName === t }, t))));
    add(right, 
      h('div', null, h('strong', null, st.item ? `${st.item.brand} ${st.item.name}` : st.measurement.file), ' ',
        st.item && h('a', { href: st.item.base, target: '_blank', rel: 'noopener', class: 'badge b' }, $t('測定: {0}', [st.item.source]))),
      h('div', { class: 'row' }, variants, targetSel,
        h('label', null, $t('補正する上限 '), h('select', { onchange: e => { st.fMax = Number(e.target.value); compute(); app.refresh(); } },
          [[6000, $t('6 kHz(控えめ)')], [10000, $t('10 kHz(標準)')], [14000, $t('14 kHz(高域まで)')]].map(([v, t]) => h('option', { value: v, selected: st.fMax === v }, t)))),
        h('label', null, $t('最大ブースト '), h('select', { onchange: e => { st.maxBoost = Number(e.target.value); compute(); app.refresh(); } },
          [3, 6, 9].map(v => h('option', { value: v, selected: st.maxBoost === v }, `+${v} dB`)))),
        st.measurement.L && st.measurement.R && h('div', { class: 'seg' },
          [['avg', $t('左右平均で補正')], ['lr', $t('左右別々に補正')]].map(([m, t]) => h('button', { class: st.mode === m ? 'on' : '', onclick: () => { st.mode = m; compute(); app.refresh(); } }, t))),
      ),
    );
    // 用途別のおすすめ設定(補正する上限・最大ブースト・左右の扱い)。各項目が聞こえ方にどう効くか:
    //   上限: 8 kHz より上の測定値は、イヤホンでは測定器(カプラー)の共鳴、ヘッドホンでは装着位置や耳の形で大きく変わる。
    //         そこまで補正すると実際の耳では合わない山谷を作り、ゲーム側の立体音響が使う 5〜12 kHz の手がかりも崩す
    //   最大ブースト: 持ち上げた分だけ音割れ防止のプリアンプで全体の音量が下がる。深い谷は打ち消し合いが原因のことが多く、埋めても聞こえ方は良くならない
    //   左右: 左右で違う EQ をかけると帯域ごとの左右の音量差が変わり、音の方向(定位)や中央の像がずれる。測定の左右差の多くは測定個体・装着の差
    const isHeadphone = st.item?.type === 'Headphones';
    const both = Boolean(st.measurement.L && st.measurement.R);
    const FMAX_LABEL = { 6000: $t('6 kHz(控えめ)'), 10000: $t('10 kHz(標準)'), 14000: $t('14 kHz(高域まで)') };
    const BEST = {
      fps: { fMax: isHeadphone ? 10000 : 6000, maxBoost: 6, mode: 'avg', why: isHeadphone
        ? $t('足音や銃声の方向が分かる 10 kHz までを整えます。それより上は装着位置や耳の形で測定値が大きく変わり、補正すると定位の手がかりを崩します。')
        : $t('イヤホンの測定値は 8 kHz 付近に測定器の共鳴が乗るため、そこまで補正すると定位に使う高域が欠けます。足音の帯域(〜5 kHz)は 6 kHz までで整います。') },
      media: { fMax: 10000, maxBoost: 6, mode: 'avg',
        why: $t('シンバルや歯擦音など音色を決める 10 kHz までを整えます。ブーストは +6 dB までにして、音量の余裕と歪みの少なさを保ちます。') },
      voice: { fMax: 6000, maxBoost: 3, mode: 'avg',
        why: $t('声の明瞭さを決める帯域(〜6 kHz)だけを整えます。ブーストを +3 dB に抑えると全体の音量があまり下がらず、通話の音量を確保しやすくなります。') },
    };
    add(right, h('details', { class: 'uses', open: true },
      h('summary', null, $t('用途別のおすすめ設定')),
      S.TARGET_USES.map(use => {
        const b = BEST[use], ok = st.fMax === b.fMax && st.maxBoost === b.maxBoost && (!both || st.mode === b.mode);
        return h('div', { class: 'use' },
          h('div', { class: 'row between' }, h('strong', null, USES[use][0]),
            h('span', { class: 'row' },
              h('span', { class: 'badge' }, $t('上限 {0}', [FMAX_LABEL[b.fMax]])), h('span', { class: 'badge' }, $t('ブースト +{0} dB', [b.maxBoost])),
              both && h('span', { class: 'badge' }, $t('左右平均')),
              ok ? h('span', { class: 'badge b' }, $t('選択中'))
                : h('button', { class: 'small', onclick: () => { st.fMax = b.fMax; st.maxBoost = b.maxBoost; st.mode = b.mode; compute(); app.refresh(); } }, $t('選ぶ')))),
          h('small', null, b.why));
      }),
      h('small', null, $t('ブーストした分だけ、音割れ防止のため全体の音量が下がります。音量が足りないときは最大ブーストを下げてください。')),
      both && h('small', null, $t('左右はどの用途でも「平均」がおすすめです。左右別々に補正すると帯域ごとの左右の音量差が変わり、音の方向や中央の定位がずれます。測定の左右差の多くは測定した個体や装着の差です。'))));
    // 用途別のおすすめ: このデータベースにあるターゲットのうち、用途に合うものを示して 1 回で選べるようにする
    const rec = st.item ? S.recommendTargets(st.targets, st.item.type) : null;
    add(right, h('details', { class: 'uses', open: true },
      h('summary', null, $t('用途別のおすすめターゲット')),
      S.TARGET_USES.map(use => h('div', { class: 'use' },
        h('div', { class: 'row between' },
          h('strong', null, USES[use][0]),
          rec && (rec[use]
            ? h('span', { class: 'row' }, h('span', { class: 'badge' }, rec[use]),
              st.targetName === rec[use]
                ? h('span', { class: 'badge b' }, $t('選択中'))
                : h('button', { class: 'small', onclick: () => chooseTarget(rec[use]) }, $t('選ぶ')))
            : h('small', null, $t('このデータベースには該当するターゲットがありません')))),
        h('small', null, USES[use][1]))),
      h('small', null, $t('ターゲットは好みの基準で、正解があるわけではありません。目安として使い、最後は実際に聞いて選んでください。'))));
    if (r) {
      const a = sides[0];
      add(right, 
        graph(c => drawGraph(c, [
          { freqs: a.freqs, db: a.curves.target, color: COLORS.dim, width: 2, dash: [6, 4] },
          { freqs: a.freqs, db: a.curves.measured, color: COLORS.alt, width: 1.5 },
          { freqs: a.freqs, db: a.curves.corrected, color: COLORS.main, width: 2.5 },
          ...(sides[1] ? [{ freqs: sides[1].freqs, db: sides[1].curves.corrected, color: COLORS.pink, width: 2 }] : []),
        ])),
        legend([[COLORS.dim, $t('ターゲット')], [COLORS.alt, sides[1] ? $t('測定値(左)') : $t('測定値')], [COLORS.main, sides[1] ? $t('補正後(左)') : $t('補正後')], ...(sides[1] ? [[COLORS.pink, $t('補正後(右)')]] : [])]),
        h('p', null, $t('ターゲットとのずれ(20 Hz〜上限の平均): '),
          sides.map((s, i) => h('strong', null, `${sides.length > 1 ? 'LR'[i] + ' ' : ''}${s.rmsBefore.toFixed(1)} dB → ${s.rmsAfter.toFixed(1)} dB `))),
        h('details', null, h('summary', null, $t('補正フィルター({0} 個、プリアンプ {1} dB)', [a.filterCount, r.channels[0].preGain])),
          h('table', { class: 'bands' }, h('tbody', null, r.channels[0].bands.filter(b => b.type !== FILTER.Bypass).map(b =>
            h('tr', null, h('td', null, FILTER_CODE[b.type]), h('td', null, `${b.freq} Hz`), h('td', null, `${b.gain > 0 ? '+' : ''}${b.gain} dB`), h('td', null, `Q ${b.q}`)))))),
        embedded ? h('div', { class: 'row' },
          h('button', { class: 'primary big', onclick: () => { remember(); onUse?.(); } }, icon('check', 18), $t('この補正を使う')))
        : h('div', { class: 'row' },
          h('button', { onclick: () => { remember(); toast($t('この補正を記憶しました。「ゲームプロファイル」でタイトル別設定と組み合わせられます'), 'ok'); app.refresh(); } }, $t('この補正を記憶する')),
          h('button', { class: 'ghost', onclick: () => { remember(); openInEditor('spk', presetFromResult(), $t('補正: {0}', [app.correction.label])); app.tab = 'eq'; app.refresh(); } }, $t('イコライザーで微調整')),
        ),

      );
    } else if (!st.target) add(right, h('p', { class: 'note warn' }, $t('ターゲット曲線を選んでください')));
  }
  if (app.correction) {
    add(right, h('p', { class: 'note' }, $t('記憶中の補正: {0}(測定: {1} / ターゲット: {2})', [app.correction.label, app.correction.source, app.correction.target])));
  }

  if (!embedded) root.append(pageHead($t('ヘッドホン補正'), $t('使っているイヤホン・ヘッドホンを選ぶと、測定データをもとにクセを打ち消す補正を自動で作ります。')));
  root.append(h('div', { class: 'grid cols2' }, left, h('div', { class: 'stack' }, right,
    !embedded && st.result && saveCard('spk', {
      pending: () => ({ preset: presetFromResult(), enable: true, label: $t('{0} の補正', [st.item ? `${st.item.brand} ${st.item.name}`.trim() : $t('読み込んだ測定ファイル')]) }),
      defaultName: (st.item ? `${st.item.brand} ${st.item.name}`.trim() : '').slice(0, 30),
      onSaved: () => { remember(); applied.set('spk', { label: app.correction.label, hex: hex(dev.eq.spk.presetBytes ?? []) }); },
    }))));
}
