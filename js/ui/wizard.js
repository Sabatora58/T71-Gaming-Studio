// かんたん設定: 接続 → ヘッドホン → ゲームと方式 → 書き込み、の順に案内する。
import { h, app, run, card, chip, icon, go, pageHead, applied, WEB } from './core.js';
import { hex } from '../protocol.js';
import { TITLES, titleById } from '../fps-profiles.js';
import { captureProfile } from '../profiles.js';
import { correctionSlotPicker, confirmCorrectionOverwrite, saveCorrection } from './save.js';
import * as headphone from './headphone.js';
import { tile, st as game, buildGameProfile, deviceMode, MODE_LABEL } from './fps.js';
import { speakerMap, USB_MODES, usbModeName } from './parts.js';
import { $t, localeTag, joinList } from '../i18n.js';

const w = { step: 0, useCorrection: true, mode: null, saveToDevice: false, slot: null, name: null, done: null, picking: false, writing: false };
export function reset() { Object.assign(w, { step: 0, mode: null, done: null, picking: false, slot: null, name: null }); }
const STEPS = [$t('T71 をつなぐ'), $t('ヘッドホンを選ぶ'), $t('ゲームを選ぶ'), $t('保存する')];
const recommended = t => (t.recommend === '7.1ch' ? 'surround' : t.recommend === '2.0ch' ? 'stereo' : null);

function stepBar() {
  return h('div', { class: 'steps' }, STEPS.map((label, i) => h('button', { class: `st ${i === w.step ? 'now' : ''} ${i < w.step ? 'ok' : ''}`, disabled: i > w.step || !!w.done, onclick: () => { w.step = i; app.refresh(); } },
    h('span', { class: 'num' }, i < w.step || w.done ? '✓' : i + 1), h('span', { class: 'lb' }, label))));
}
const foot = (next, { back = true, label = $t('次へ'), disabled = false } = {}) => h('div', { class: 'wiz-foot' },
  back ? h('button', { class: 'ghost', onclick: () => { w.step--; app.refresh(); } }, icon('back', 16), $t('戻る')) : h('span'),
  h('button', { class: 'primary big', disabled, onclick: next }, label, icon('arrow', 16)));

function stepConnect(actions) {
  const dev = app.device;
  return h('div', { class: 'card stack wiz-body' },
    h('h3', null, $t('T71 を USB で PC につなぎます')),
    dev
      ? h('p', { class: 'note' }, icon('check', 16), ' ', $t('T71 に接続しました'), ' ・ ', usbModeName(dev), ' ・ v', dev.firmware)
      : h('div', { class: 'stack' },
        h('p', { class: 'muted' }, $t('公式ツール(Qudelix 拡張機能)のタブが開いていたら閉じます(同時に操作すると設定が食い違います)')),
        h('div', { class: 'row' },
          h('button', { class: 'primary big', onclick: e => actions.connect(e.currentTarget) }, icon('usb', 18), $t('T71 に接続')),
          h('button', { class: 'big ghost', onclick: e => actions.demo(e.currentTarget) }, $t('デモモード')))),
    app.demo && h('p', { class: 'note warn' }, $t('デモモードです。ここでの操作は実機には反映されません。')),
    foot(() => { w.step = 1; app.refresh(); }, { back: false, disabled: !dev }));
}

function stepHeadphone() {
  const c = app.correction;
  const body = h('div', { class: 'stack wiz-body' });
  if (c && !w.picking) {
    body.append(h('div', { class: 'card stack' },
      h('h3', null, $t('使っているイヤホン・ヘッドホンの補正')),
      h('div', { class: 'choice' },
        h('button', { class: w.useCorrection ? 'on' : '', onclick: () => { w.useCorrection = true; app.refresh(); } }, h('strong', null, c.label), chip($t('おすすめ'), 'tint'),
          h('small', null, $t('測定: {0} / ターゲット: {1}', [c.source, c.target]))),
        h('button', { class: !w.useCorrection ? 'on' : '', onclick: () => { w.useCorrection = false; app.refresh(); } }, h('strong', null, $t('補正なしで進む')),
          h('small', null, $t('SPK EQ は今のまま変更しません。')))),
      h('div', { class: 'row' }, h('button', { class: 'small', onclick: () => { w.picking = true; app.refresh(); } }, icon('headphones', 14), $t('別の機種を選び直す')))));
  } else {
    body.append(
      h('p', { class: 'muted' }, $t('機種を選ぶと、その機種のクセを打ち消す補正を自動で作ります。決まったら「この補正を使う」を押してください。見つからない場合は補正なしでも進めます。')),
      h('div', null, (() => { const box = h('div'); headphone.render(box, { embedded: true, onUse: () => { w.picking = false; w.useCorrection = true; app.refresh(); } }); return box; })()));
  }
  body.append(foot(() => { if (!app.correction || w.picking) w.useCorrection = false; w.picking = false; w.step = 2; app.refresh(); },
    { label: !app.correction || w.picking ? $t('補正なしで進む') : $t('次へ') }));
  return body;
}

function stepGame() {
  const title = titleById(game.title);
  const dm = deviceMode();
  if (w.mode === null) w.mode = recommended(title) ?? dm ?? 'stereo';
  const rec = recommended(title);
  const modeCard = (m, name, text) => h('button', { class: w.mode === m ? 'on' : '', onclick: () => { w.mode = m; app.refresh(); } },
    h('strong', null, name), h('span', { class: 'row' }, (rec === m || rec === null) && chip($t('このタイトルにおすすめ'), 'tint'), dm === m && chip($t('T71 は現在 {0} モード', [MODE_LABEL[m]]), 'ok')), h('small', null, text));
  return h('div', { class: 'stack wiz-body' },
    card(['game', $t('遊ぶタイトル')],
      h('div', { class: 'titles' }, TITLES.map(t => tile(t, { on: game.title === t.id, onclick: () => { game.title = t.id; w.mode = recommended(t) ?? w.mode; app.refresh(); } })))),
    card(['headphones', $t('音の出し方')],
      h('div', { class: 'choice' },
        modeCard('stereo', $t('2.0ch(ゲームの立体音響を使う)'), $t('ゲーム側でヘッドホン用の立体音響(HRTF)が使えるタイトル向け。方向感はゲームが作り、T71 は聞き取りやすい音色に整えます。')),
        modeCard('surround', $t('7.1ch(T71 のサラウンドを使う)'), $t('ゲームが 7.1ch で出した音を T71 がヘッドホン用にまとめます。前後のチャンネルを別々に調整できるので、立体音響がないタイトルに向きます。'))),
      h('p', { class: 'note' }, title.tip)),
    foot(() => { w.step = 3; app.refresh(); }));
}

function stepWrite(actions) {
  const dev = app.device;
  const title = titleById(game.title);
  const needSwitch = dev && deviceMode() !== w.mode;
  const useCorr = w.useCorrection && !!app.correction;
  const nSlots = dev ? dev.customSlotCount('usr') : 10;
  const names = dev?.eq.usr.names ?? {};
  if (w.slot === null || w.slot >= nSlots) w.slot = Array.from({ length: nSlots }, (_, i) => i).find(i => !names[i]) ?? 0;
  const defaultName = `${title.name} ${MODE_LABEL[w.mode]}`.slice(0, 30);
  let lineNo = 0;      // まだ行っていない予定なので、チェックではなく番号で示す
  const line = (ic, title2, text) => h('div', { class: 'item plan' }, h('span', { class: 'mark' }, ++lineNo), h('div', null, h('strong', null, title2), h('small', null, text)), icon(ic, 18));

  const write = async () => {
    w.writing = true;
    try { await doWrite(); } finally { w.writing = false; app.refresh(); }
  };
  const doWrite = async () => {
    const d0 = app.device;
    // 取り消せるよう、書き込む前の状態をマイプロファイルに残す
    await d0.refreshEq(); await d0.refreshStatus();
    app.library.add(captureProfile(d0, $t('かんたん設定の前の状態 {0}', [new Date().toLocaleString(localeTag())])));
    if (deviceMode() !== w.mode) await actions.switchUsbMode(w.mode === 'surround' ? 1 : 0);
    const d = app.device;
    if (!d) throw new Error($t('T71 との接続が切れました'));
    const profile = buildGameProfile(game.title, w.mode, useCorr);
    const done = [];
    if (useCorr) {
      const saved = await saveCorrection(d);
      done.push($t('SPK EQ のカスタム {0}「{1}」', saved));
    }
    const name = (w.name ?? defaultName).trim() || defaultName;
    await d.applyEq('usr', profile.usr.preset, { enable: true, save: { slot: w.slot, name } });
    applied.set('usr', { label: `${title.name} ${MODE_LABEL[w.mode]}`, game: game.title, hex: hex(d.eq.usr.presetBytes ?? []) });
    done.push($t('USR EQ のカスタム {0}「{1}」', [w.slot + 1, name]));
    w.done = { done, name: profile.name };
    app.refresh();
  };

  return h('div', { class: 'stack wiz-body' },
    card(['check', $t('これから行うこと')],
      h('div', { class: 'checklist' },
        line('folder', $t('今の設定をバックアップ'), $t('変更する前の状態を「プロファイル管理」に自動で残します。いつでも元に戻せます。')),
        needSwitch && line('usb', $t('USB モードを「{0}」に切り替える', [USB_MODES[w.mode === 'surround' ? 1 : 0][0]]), $t('T71 が USB を一度つなぎ直すため、数秒間音が止まります。')),
        useCorr && line('headphones', $t('ヘッドホン補正を本体に保存する'), `${app.correction.label} → SPK EQ`),
        line('game', $t('ゲームプロファイルを本体に保存する'), `${title.name} ・ ${MODE_LABEL[w.mode]} → USR EQ`))),
    card(['save', $t('T71 本体に保存')],
      h('p', { class: 'muted' }, $t('本体のカスタム枠に保存しておくと、PC につないでいないときも T71 のボタン操作だけで呼び出せます。')),
      h('div', { class: 'row' },
        h('select', { 'aria-label': $t('カスタム枠'), onchange: e => { w.slot = Number(e.target.value); } }, Array.from({ length: nSlots }, (_, i) => h('option', { value: i, selected: w.slot === i }, names[i] ? $t('カスタム {0}: {1}', [i + 1, names[i]]) : $t('カスタム {0}(空き)', [i + 1])))),
        h('input', { type: 'text', maxlength: 30, value: w.name ?? defaultName, 'aria-label': $t('保存する名前'), style: 'flex:1; min-width:180px', oninput: e => { w.name = e.target.value; } })),
      useCorr && correctionSlotPicker()),
    h('div', { class: 'wiz-foot' },
      h('button', { class: 'ghost', onclick: () => { w.step = 2; app.refresh(); } }, icon('back', 16), $t('戻る')),
      h('button', { class: 'primary big', disabled: !dev, onclick: e => {
        if (names[w.slot] && !confirm($t('カスタム {0}「{1}」を上書きしますか?', [w.slot + 1, names[w.slot]]))) return;
        if (useCorr && !confirmCorrectionOverwrite()) return;
        run(e.currentTarget, write);
      } }, icon('save', 18), $t('保存する'))));
}

function stepDone() {
  const dev = app.device;
  const title = titleById(game.title);
  const surround = w.mode === 'surround';
  const aud = dev?.status.aud ?? {};
  const check = (n, title2, text, extra) => h('div', { class: 'ss' }, h('span', { class: 'num' }, n), h('div', { class: 'body' }, h('strong', null, title2), h('small', null, text), extra));
  return h('div', { class: 'stack wiz-body' },
    h('div', { class: 'card', style: 'display:flex; gap:18px; align-items:center' }, h('div', { class: 'done-mark' }, icon('check', 34)),
      h('div', null, h('h3', null, $t('保存が終わりました')), h('div', { class: 'muted' }, $t('{0} を T71 に書き込み、読み戻して一致を確認しました', [joinList(w.done.done)])))),
    h('div', { class: 'grid cols2' },
      card(['screen', $t('あとは PC とゲーム側の設定です')],
        h('div', { class: 'save-steps' },
          check('1', $t('Windows の出力先を T71 にする'), surround
            ? $t('サウンド設定で Qudelix-T71 を既定の出力にし、スピーカーの構成を「7.1 サラウンド」にします。Windows の立体音響(Windows Sonic など)はオフにします。')
            : $t('サウンド設定で Qudelix-T71 を既定の出力にします。Windows の立体音響(Windows Sonic など)はオフにします。'),
            !WEB && location.protocol.startsWith('http') && h('div', { class: 'row' }, h('button', { class: 'small', onclick: e => run(e.currentTarget, async () => {
              const res = await fetch('/api/open-sound-settings', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-T71-Studio': '1' }, body: '{}' });
              if (!res.ok) throw new Error($t('サウンド設定を開けませんでした。Windows の「設定 → システム → サウンド」から開いてください'));
            }) }, $t('Windows のサウンド設定を開く')))),
          check('2', $t('ゲームの音声設定を合わせる'), surround
            ? $t('ゲームの音声出力を「7.1ch」や「ホームシアター」にします。ヘッドホン用の立体音響(HRTF)はオフにします(T71 側の処理と二重になるため)。')
            : $t('ゲームの音声出力を「ヘッドホン」や「ステレオ」にし、立体音響(HRTF)があればオンにします。')),
          check('3', $t('聞いて確かめる'), $t('強すぎる・物足りないと感じたら「ゲームプロファイル」で効きの強さを調整できます。')))),
      card(['volume', $t('入力チャンネル'), chip(aud.state === 1 ? $t('再生中') : $t('停止中'), aud.state === 1 ? 'ok' : '')],
        speakerMap(aud.state === 1 ? aud.chBitmap : 0, i => surround || i < 2),
        h('small', null, surround
          ? $t('ゲームや PC が 7.1ch で音を出していると、8 個すべてが光ります。前の左右しか光らないときは、Windows とゲームの出力設定が 7.1ch になっているか確認してください。')
          : $t('2ch 系のモードでは前の左右だけを使います。方向感はゲーム側の立体音響(HRTF)に任せます。')),
        h('p', { class: 'note' }, title.tip))),
    h('div', { class: 'wiz-foot' },
      h('button', { class: 'ghost', onclick: () => { reset(); app.refresh(); } }, $t('もう一度設定する')),
      h('button', { class: 'primary big', onclick: () => { reset(); go('home'); } }, $t('ホームへ'), icon('arrow', 16))));
}

export function render(root, actions) {
  if (!app.device && !w.done && !w.writing) w.step = 0;
  root.append(pageHead($t('かんたん設定'), $t('順番に選んでいくだけで、ヘッドホンとゲームに合わせた設定が完成します。')), stepBar());
  if (w.done) { root.append(stepDone()); return; }
  root.append([stepConnect, stepHeadphone, stepGame, stepWrite][w.step](actions));
}
