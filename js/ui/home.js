// ホーム: つないだ T71 の状態がひと目で分かり、よく使う操作(ゲームの切り替え・EQ のオン/オフ)にすぐ届く画面。
import { h, app, run, card, toggle, chip, icon, go, applied, pageHead, WEB, RELEASES_URL } from './core.js';
import { hex, PRESET_INDEX } from '../protocol.js';
import { deviceMode, MODE_LABEL } from './fps.js';
import { speakerMap, deviceArt, usbModeName, OUT_PORT } from './parts.js';
import { $t } from '../i18n.js';

// EQ の中身を、分かる範囲で名前にする(このアプリで書いた内容 → 本体のカスタム枠の名前 → 「手動の設定」)
function soundName(dev, key) {
  const e = dev.eq[key];
  if (!e?.preset) return '—';
  const mine = applied.get()[key];
  if (mine && mine.hex === hex(e.presetBytes ?? [])) return mine.label;
  const idx = e.groupCfg?.presetIdx;
  if (idx >= 22 && idx < 255 && e.names?.[idx - 22]) return e.names[idx - 22];
  const active = e.preset.channels.reduce((n, ch) => n + ch.bands.filter(b => b.type !== 0 && b.gain !== 0).length, 0);
  return active ? $t('手動の設定(効いているバンド {0} 個)', [active]) : $t('フラット(変化なし)');
}

function welcome(root, actions) {
  const step = (n, title, text) => h('div', { class: 'ss' }, h('span', { class: 'num' }, n), h('div', { class: 'body' }, h('strong', null, title), h('small', null, text)));
  root.append(
    h('section', { class: 'card hero' }, deviceArt(),
      h('div', { class: 'stack' },
        h('div', null, h('div', { class: 'name' }, $t('T71 をつないで始めましょう')),
          h('p', { class: 'muted' }, $t('Qudelix-T71 を、ゲームで足音や方向が聞き取りやすい音に仕上げるための設定ツールです。'))),
        h('div', { class: 'row' },
          h('button', { class: 'primary big', onclick: e => actions.connect(e.currentTarget) }, icon('usb', 18), $t('T71 に接続')),
          h('button', { class: 'big ghost', title: $t('実機なしで画面を試せます。設定は T71 に書き込まれません'), onclick: e => actions.demo(e.currentTarget) }, $t('デモモード'))),
        !actions.canConnect && h('div', { class: 'note warn' }, $t('このブラウザでは T71 に接続できません。PC の Chrome / Edge か、Android 17 以降の Chrome で開いてください。iPhone / iPad では接続できません。'), ' ',
          h('a', { href: RELEASES_URL, target: '_blank', rel: 'noopener' }, $t('EXE 版をダウンロード'))),
        actions.webHid && h('small', null, h('button', { class: 'small ghost', onclick: actions.webHid }, $t('ブラウザから直接つなぐ(WebHID)')),
          ' ', $t('ローカルサーバー経由でつながらないときの予備の方法です(Chrome / Edge)')))),
    h('div', { class: 'grid cols2', style: 'margin-top:14px' },
      card(['check', $t('つなぐ前に')],
        h('div', { class: 'save-steps' },
          step('1', $t('T71 を USB で PC につなぎます'), $t('充電専用ではなく、データ通信ができるケーブルを使ってください。')),
          step('2', $t('公式ツールを閉じます'), $t('公式ツール(Qudelix 拡張機能)のタブが開いていたら閉じます(同時に操作すると設定が食い違います)')),
          step('3', $t('「T71 に接続」を押します'), (WEB ? $t('ブラウザに機器の一覧が出るので、Qudelix-T71 を選んで「接続」を押します。') + ' ' : '') + $t('つながったら「かんたん設定」が、ヘッドホン選びからゲーム用の音作りまで順番に案内します。')))),
      card(['bolt', $t('できること')],
        h('dl', { class: 'kv' },
          h('dt', null, $t('かんたん設定')), h('dd', null, $t('質問に答えていくだけで、ヘッドホンとゲームに合わせた設定が完成')),
          h('dt', null, $t('ゲームプロファイル')), h('dd', null, $t('主要タイトル別の音作り(2.0ch / 7.1ch)。機器補正との組み合わせも可能')),
          h('dt', null, $t('ヘッドホン補正')), h('dd', null, $t('squig.link の測定データから、使用機器専用の補正を自動作成')),
          h('dt', null, $t('サウンド調整')), h('dd', null, $t('7.1ch のチャンネル別音量、低音ブースト、クロスフィード、音量リミッター、マイク')),
          h('dt', null, $t('T71 本体に保存')), h('dd', null, $t('作った EQ を本体のカスタム枠に保存。PC なしでも呼び出せます'))))),
  );
}

export function renderHome(root, actions) {
  const dev = app.device;
  if (!dev) { welcome(root, actions); return; }
  const s = dev.status;
  const aud = s.aud ?? {}, vol = s.vol ?? {}, batt = s.batt ?? {};
  const playing = aud.state === 1;
  const is71 = dev.usbModeIndex === 1;
  const proc71 = dev.expectedChannels('usr') === 5;
  const eqOn = key => !!dev.eq[key].groupCfg?.enable;
  const mine = applied.get();
  const hasCorrection = eqOn('spk') && mine.spk && mine.spk.hex === hex(dev.eq.spk.presetBytes ?? []);
  const hasGame = eqOn('usr') && mine.usr && mine.usr.hex === hex(dev.eq.usr.presetBytes ?? []);
  const savedCount = Object.values(dev.eq.usr.names ?? {}).filter(Boolean).length + Object.values(dev.eq.spk.names ?? {}).filter(Boolean).length;

  const soundRow = (key, ic, title, hint) => h('div', { class: 'sound-row' }, h('span', { class: 'ico' }, icon(ic, 20)),
    h('div', { class: 'body' }, h('small', null, title), h('strong', null, soundName(dev, key)), h('small', null, hint)),
    toggle($t('{0} を有効にする', [title]), eqOn(key), on => dev.setEqEnable(key, on).then(() => { app.refresh(); })));

  // 本体のカスタム枠に保存したプロファイルの一覧。押すとその枠を T71 に呼び出し、EQ がオフならオンにする
  const picker = (key, ic, title, emptyText, emptyLabel, tab) => {
    const names = dev.eq[key].names ?? {};
    const list = Object.entries(names).filter(([, n]) => n).map(([i, n]) => [Number(i), n]);
    const pi = dev.eq[key].groupCfg?.presetIdx;
    const current = eqOn(key) && pi >= PRESET_INDEX.Custom1 && pi < 255 ? pi - PRESET_INDEX.Custom1 : null;
    return h('div', { class: 'stack pick' },
      soundRow(key, ic, title, key === 'usr' ? 'USR EQ' : 'SPK EQ'),
      list.length ? h('small', { class: 'pick-cap' }, $t('本体に保存したプロファイル')) : null,
      list.length
        ? h('div', { class: 'slots', role: 'radiogroup', 'aria-label': title }, list.map(([i, name]) => h('button', { class: `slot used ${current === i ? 'on' : ''}`, role: 'radio', 'aria-checked': String(current === i), onclick: e => run(e.currentTarget, async () => {
          await dev.loadPreset(key, PRESET_INDEX.Custom1 + i);
          if (!dev.eq[key].groupCfg?.enable) await dev.setEqEnable(key, true);
          applied.set(key, { label: name, hex: hex(dev.eq[key].presetBytes ?? []) }); app.refresh();
          return name;
        }, n => $t('「{0}」に切り替えました', [n])) }, h('span', { class: 'no' }, i + 1), h('span', { class: 'nm' }, name),
          current === i && h('span', { class: 'badge b' }, $t('使用中')))))
        : h('div', { class: 'empty' }, emptyText),
      h('div', { class: 'row' }, h('button', { class: 'small', onclick: () => go(tab) }, icon(ic, 14), emptyLabel)));
  };

  const todo = (done, title, text, label, tab) => h('div', { class: `item ${done ? 'done' : ''}` }, h('span', { class: 'mark' }, '✓'),
    h('div', null, h('strong', null, title), h('small', null, text)), h('button', { class: done ? 'ghost small' : 'small', onclick: () => go(tab) }, label));

  root.append(
    pageHead($t('ホーム'), null, h('button', { class: 'primary', onclick: () => go('wizard') }, icon('wand', 16), $t('かんたん設定を始める'))),
    h('div', { class: 'stack' },
      h('section', { class: `card hero ${playing ? 'on' : ''}` }, deviceArt(),
        h('div', null,
          h('div', { class: 'name' }, app.demo ? $t('デモ用の仮想 T71') : 'Qudelix-T71'),
          h('div', { class: 'muted' }, playing ? $t('再生中 ・ {0} kHz ・ {1} チャンネル入力', [(aud.fs / 1000).toFixed(1).replace('.0', ''), aud.nCh]) : $t('停止中')),
          h('div', { class: 'chips' },
            chip($t('USB モード') + ': ' + usbModeName(dev), 'tint', 'usb'),
            is71 && chip($t('現在の処理: {0}', [proc71 ? '7.1ch' : '2.0ch'])),
            chip($t('出力端子') + ': ' + (aud.outMode === 6 ? $t('未接続') : (OUT_PORT[aud.outMode] ?? '—')), '', 'headphones'),
            vol.snk_master_dB60 !== undefined && chip($t('本体音量') + ': ' + `${(vol.snk_master_dB60 / 60).toFixed(1)} dB`, vol.snk_masterMute ? 'warn' : '', 'volume'),
            batt.level !== undefined && chip(`${batt.level}%`, batt.level <= 15 ? 'warn' : '', 'battery'),
            chip($t('ファームウェア') + ` v${dev.firmware}`, '', 'chip')),
          app.demo && h('p', { class: 'note warn', style: 'margin-top:10px' }, $t('デモモードです。ここでの操作は実機には反映されません。')))),
      card(['eq', $t('サウンド'), chip($t('T71 は現在 {0} モード', [MODE_LABEL[deviceMode()]]), 'ok')],
        h('small', null, $t('いま T71 に入っている音と、本体に保存したプロファイルです。プロファイルを選ぶと T71 側の設定もその場で切り替わり、スイッチでオン/オフを聞き比べられます。')),
        h('div', { class: 'grid cols2 switcher' },
          picker('usr', 'game', $t('ゲームプロファイル'), $t('まだ本体に保存したゲームプロファイルがありません。'), $t('ゲームプロファイルを保存する'), 'fps'),
          picker('spk', 'headphones', $t('ヘッドホンプロファイル'), $t('まだ本体に保存したヘッドホン補正がありません。'), $t('ヘッドホン補正を保存する'), 'headphone')),
        h('div', { class: 'row' }, h('button', { class: 'ghost small', onclick: () => go('sound') }, icon('sliders', 14), $t('サウンド調整')))),
      h('div', { class: 'grid cols2' },
        card(['volume', $t('入力チャンネル'), chip(playing ? $t('再生中') : $t('停止中'), playing ? 'ok' : '')],
          speakerMap(playing ? aud.chBitmap : 0, i => is71 || i < 2),
          h('small', null, is71
            ? $t('ゲームや PC が 7.1ch で音を出していると、8 個すべてが光ります。前の左右しか光らないときは、Windows とゲームの出力設定が 7.1ch になっているか確認してください。')
            : $t('2ch 系のモードでは前の左右だけを使います。方向感はゲーム側の立体音響(HRTF)に任せます。'))),
      card(['check', $t('セットアップの進み具合')],
        h('div', { class: 'checklist' },
          todo(hasCorrection, $t('ヘッドホン補正'), hasCorrection ? mine.spk.label : $t('使っているイヤホン・ヘッドホンのクセを補正します'), hasCorrection ? $t('変更') : $t('設定する'), 'headphone'),
          todo(hasGame, $t('ゲームプロファイル'), hasGame ? mine.usr.label : $t('遊ぶタイトルに合わせた音作りを本体に保存します'), hasGame ? $t('変更') : $t('設定する'), 'fps'),
          todo(savedCount > 0, $t('T71 本体に保存'), savedCount > 0 ? $t('本体のカスタム枠に {0} 件保存済み', [savedCount]) : $t('PC なしでも呼び出せるよう、本体のカスタム枠に保存します'), savedCount > 0 ? $t('管理') : $t('保存する'), 'eq'),
          todo(app.library.items.length > 0, $t('今の設定をバックアップ'), $t('設定を大きく変える前に「プロファイル管理」で今の状態を取り込んでおくと、いつでも戻せます。'), $t('開く'), 'library')))),
    ),
  );
}
