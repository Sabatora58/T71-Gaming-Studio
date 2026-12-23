// 本体設定: USB モード、DAC、画面とボタン、通信ログ。
import { h, app, run, toast, card, toggle, slider, pageHead, chip } from './core.js';
import { CMD } from '../protocol.js';
import { USB_MODES } from './parts.js';
import { $t } from '../i18n.js';

// デジタルフィルター名は公式ツールと同じ英語表記に統一する(どの言語でも訳さない)
const DAC_FILTERS = ['Linear phase fast roll-off', 'Linear phase slow roll-off', 'Linear phase super slow roll-off', 'Minimum phase fast roll-off', 'Minimum phase slow roll-off', 'Minimum phase super slow roll-off', 'Hybrid fast roll-off'];
const field = (label, control) => h('label', { class: 'field' }, h('span', { class: 'lbl' }, label), control);
const set = (cmd, value) => run(null, async () => { try { await app.device.setByte(cmd, value); } finally { app.refresh(); } }, $t('変更しました'));

export function renderSettings(root, actions) {
  const dev = app.device;
  root.append(pageHead($t('本体設定'), $t('T71 本体の動作に関する設定です。')));
  if (!dev) { root.append(h('div', { class: 'card empty' }, $t('T71 に接続すると本体設定を変更できます'))); return; }
  const c = dev.config;
  const mode = dev.usbModeIndex;

  root.append(h('div', { class: 'stack' },
    card(['usb', $t('USB モード')],
      h('div', { class: 'choice' }, USB_MODES.map(([name, desc], i) =>
        h('button', { class: mode === i ? 'on' : '', 'aria-pressed': String(mode === i), onclick: e => {
          if (mode === i) return;
          if (!confirm($t('USB モードを「{0}」に切り替えます。\nT71 が USB を一度つなぎ直すため、数秒間音が止まります。よろしいですか?', [name]))) return;
          run(e.currentTarget, () => actions.switchUsbMode(i));
        } }, h('strong', null, name), mode === i && chip($t('使用中'), 'ok'), h('small', null, desc)))),
      toggle($t('7.1ch モードのとき、2ch の音声でも 7.1ch 処理に固定する'), c.usb?.chLock === 1, on => dev.setByte(CMD.SetUsbChLock, on ? 1 : 0).then(() => { app.refresh(); })),
      h('small', null, $t('USR EQ は 2.0ch 用(1 系統)と 7.1ch 用(5 系統)が別々に本体へ保存されます。モードを変えたら、そのモード用のプロファイルを書き込んでください。'))),
    h('div', { class: 'grid cols2' },
      card(['chip', 'DAC'],
        field($t('デジタルフィルター'), h('select', { onchange: e => set(CMD.SetDacFilter, Number(e.target.value)) },
          DAC_FILTERS.map((t, i) => h('option', { value: i, selected: c.dac?.filterType === i }, t)))),
        field($t('動作プロファイル'), h('select', { onchange: e => set(CMD.SetDacProfile, Number(e.target.value)) },
          [$t('標準(省電力)'), $t('パフォーマンス')].map((t, i) => h('option', { value: i, selected: c.dac?.profile === i }, t)))),
        field($t('出力ゲイン'), h('select', { onchange: e => {
          const v = Number(e.target.value);
          if (v === 1 && !confirm($t('ハイゲインにすると最大音量が大きくなります。\n先に本体の音量を下げてから切り替えてください。切り替えますか?'))) { e.target.value = String(c.dac?.outPwr ?? 0); return; }
          set(CMD.SetDacOutPwr, v);
        } }, [$t('ノーマル'), $t('ハイ')].map((t, i) => h('option', { value: i, selected: c.dac?.outPwr === i }, t)))),
        toggle($t('左右を入れ替える'), c.dac?.chSwap === 1, on => dev.setByte(CMD.SetDacSwap, on ? 1 : 0).then(() => { app.refresh(); }))),
      card(['screen', $t('画面とボタン')],
        slider($t('画面の明るさ'), { min: 10, max: 100, step: 10, value: Math.max(10, c.lcd?.brightness ?? 100), format: v => `${v}%`, oncommit: v => set(CMD.SetScreenBrightness, v) }),
        slider($t('ボタンの明るさ'), { min: 0, max: 100, step: 10, value: c.sys?.btnBrightness ?? 0, format: v => `${v}%`, oncommit: v => set(CMD.SetButtonBrightness, v) }),
        toggle($t('画面を上下逆にする'), (c.lcd?.rotateDegree ?? 0) === 180, on => dev.setScreenRotate(on ? 180 : 0).then(() => { app.refresh(); }),
          { hint: $t('ケーブルの向きに合わせて、置きやすい向きで使えます。') }))),
    h('details', { class: 'log card' }, h('summary', null, $t('通信ログ(不具合の調査用)')),
      h('pre', { id: 'logView' }, actions.logText()),
      h('button', { class: 'small ghost', onclick: () => { navigator.clipboard?.writeText(actions.logText()); toast($t('コピーしました')); } }, $t('コピー'))),
  ));
}
