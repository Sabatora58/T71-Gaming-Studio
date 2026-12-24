// 画面全体の組み立て: タブ、接続・切断、再接続、状態の定期取得。
import { h, app, toast, run, icon, WEB } from './ui/core.js';
import { T71Device } from './device.js';
import { BridgeTransport, WebHidTransport } from './transport.js';
import { MockTransport } from './mock.js';
import { hex, STATUS_MASK } from './protocol.js';
import * as eqTab from './ui/eq.js';
import * as headphoneTab from './ui/headphone.js';
import * as fpsTab from './ui/fps.js';
import * as libraryTab from './ui/library.js';
import { renderSettings } from './ui/settings.js';
import { renderHome } from './ui/home.js';
import * as soundTab from './ui/sound.js';
import * as wizardTab from './ui/wizard.js';
import { $t, localeTag, LANGUAGES, currentLanguage, setLanguage } from './i18n.js';

// [id, 表示名, アイコン, 区切り線を前に入れるか]
const TABS = [['wizard', $t('かんたん設定'), 'wand'], ['home', $t('ホーム'), 'home'], ['fps', $t('ゲームプロファイル'), 'game'], ['headphone', $t('ヘッドホン補正'), 'headphones'],
  ['sound', $t('サウンド調整'), 'sliders'], ['eq', $t('イコライザー'), 'eq', true], ['library', $t('プロファイル管理'), 'folder'], ['settings', $t('本体設定'), 'chip']];
const LIVE_TABS = ['home', 'sound', 'wizard'];       // 再生状態をこまめに映す画面
const $ = id => document.getElementById(id);
const log = [];
let makeTransport = null;            // 再接続に使う、最後に選んだ通信路の作り方
let reconnecting = false;
let pollTimer = null;

const actions = {
  go(tab) { app.tab = tab; render(); },
  connect: button => run(button, connectDevice, $t('T71 に接続しました')),
  demo: button => run(button, connectDemo, $t('デモモードを開始しました(実機には書き込みません)')),
  // Web 版では「T71 に接続」が WebHID でつなぐので、予備のボタンは出さない
  webHid: WebHidTransport.supported && !WEB ? () => connect(() => new WebHidTransport(), false) : null,
  canConnect: !WEB || WebHidTransport.supported,
  logText: () => log.join('\n'),
  // USB モードを切り替える。T71 が USB をつなぎ直すので、戻ってくるまで待って再接続する。
  async switchUsbMode(index) {
    reconnecting = true;
    setPill('busy', $t('モード切り替え中…'));
    await app.device.setUsbMode(index);
    await waitReconnect();
  },
};

function setPill(kind, text) { const el = $('connState'); el.className = `pill ${kind}`; el.textContent = text; }

function render() {
  const tabs = $('tabs');
  tabs.replaceChildren(...TABS.flatMap(([id, label, ic, sep]) => [sep && h('div', { class: 'sep' }),
    h('button', { role: 'tab', class: `${id === 'wizard' ? 'cta' : ''} ${app.tab === id ? 'on' : ''}`, 'aria-selected': String(app.tab === id), onclick: () => actions.go(id) }, icon(ic), h('span', null, label))]).filter(Boolean));
  const main = $('main');
  const scroll = window.scrollY;
  // 描き直しても入力中の欄を見失わないよう、フォーカスのある欄を覚えておく(欄は aria-label か placeholder で見分ける)
  const active = main.contains(document.activeElement) ? document.activeElement : null;
  const focusKey = active && ['INPUT', 'SELECT'].includes(active.tagName) ? [active.tagName, active.type, active.getAttribute('aria-label') ?? active.placeholder ?? ''] : null;
  const caret = active && typeof active.selectionStart === 'number' ? [active.selectionStart, active.selectionEnd] : null;
  main.replaceChildren();
  switch (app.tab) {
    case 'home': renderHome(main, actions); break;
    case 'wizard': wizardTab.render(main, actions); break;
    case 'sound': soundTab.render(main); break;
    case 'eq': eqTab.render(main); break;
    case 'headphone': headphoneTab.render(main); break;
    case 'fps': fpsTab.render(main); break;
    case 'library': libraryTab.render(main); break;
    case 'settings': renderSettings(main, actions); break;
  }
  window.scrollTo(0, scroll);
  if (focusKey && focusKey[2]) {
    const again = [...main.querySelectorAll(focusKey[0])].find(el => el.type === focusKey[1] && (el.getAttribute('aria-label') ?? el.placeholder ?? '') === focusKey[2]);
    if (again) { again.focus({ preventScroll: true }); if (caret) { try { again.setSelectionRange(caret[0], caret[1]); } catch { /* 数値欄などは位置を指定できない */ } } }
  }
  const on = !!app.device;
  $('btnConnect').hidden = on; $('btnDemo').hidden = on; $('btnDisconnect').hidden = !on;
  if (!reconnecting) {
    if (!on) setPill('off', $t('未接続'));
    else if (app.demo) setPill('demo', $t('デモモード'));
    else setPill('on', $t('接続中 ・ v{0}', [app.device.firmware]));
  }
}
app.listeners.add(render);

function attach(dev) {
  dev.addEventListener('log', e => {
    const { dir, cmd, data, time } = e.detail;
    log.push(`${new Date(time).toLocaleTimeString(localeTag())} ${dir === 'tx' ? '→' : '←'} 0x${cmd.toString(16).padStart(4, '0')} ${hex(data)}`);
    if (log.length > 400) log.splice(0, log.length - 400);
  });
  dev.addEventListener('error', e => toast(e.detail.message, 'error'));
  dev.addEventListener('change', e => {
    const d = e.detail;
    if (app.device !== dev) return;
    if (d.what === 'status') {
      // 状態は毎回どこかの値が変わる(バッファ残量など)。画面に出している値が変わったときだけ描き直す
      const sig = statusSignature(dev);
      if (sig !== lastSignature) { lastSignature = sig; if (LIVE_TABS.includes(app.tab) && !dragging) render(); }
      return;
    }
    if (app.tab === 'eq') { if (eqTab.onDeviceChange(d)) render(); return; }
    eqTab.onDeviceChange(d);
    if (!dragging && !dev.applying) render();
  });
  dev.addEventListener('disconnected', () => {
    stopPolling();
    if (app.device === dev) app.device = null;
    eqTab.onDisconnect();
    if (!reconnecting) { toast($t('T71 との接続が切れました'), 'error'); render(); }
  });
}

function statusSignature(dev) {
  const { aud = {}, vol = {}, batt = {}, usb = {} } = dev.status;
  return JSON.stringify([aud.state, aud.fs, aud.nCh, aud.chBitmap, aud.outMode, aud.procMode, batt.level, usb.activeMic,
    vol.snk_master_dB60, vol.snk_masterMute, vol.snk_limit_dB60, vol.snk_lfeBoost, vol.snk_ch_dB60 && Array.from(vol.snk_ch_dB60), vol.micSnk_dB60, vol.micSnk_mute]);
}
let lastSignature = '';
// スライダーをつかんでいる間は描き直さない(つかんだ部品が消えてしまうため)
let dragging = false;
window.addEventListener('pointerdown', e => { dragging = e.target?.type === 'range'; }, true);
window.addEventListener('pointerup', () => { dragging = false; }, true);
window.addEventListener('pointercancel', () => { dragging = false; }, true);

async function connect(factory, isDemo) {
  makeTransport = factory;
  const dev = new T71Device(factory());
  attach(dev);
  try {
    await dev.connect();
  } catch (e) {
    await dev.transport.close().catch(() => {});
    throw e;
  }
  app.device = dev; app.demo = isDemo;
  startPolling();
  render();
  return dev;
}

async function waitReconnect() {
  setPill('busy', $t('再接続中…'));
  const old = app.device;
  // 切断が検知されるまで少し待つ
  for (let i = 0; i < 20 && app.device === old && old?.connected; i++) await new Promise(r => setTimeout(r, 250));
  if (app.device === old && old) { await old.transport.close().catch(() => {}); app.device = null; }
  let lastError;
  try {
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, i === 0 ? 800 : 1500));
      try { await connect(makeTransport, app.demo); toast($t('USB モードを切り替えて再接続しました'), 'ok'); return; } catch (e) { lastError = e; }
    }
    throw new Error($t('T71 に再接続できませんでした。USB をつなぎ直してから「T71 に接続」を押してください({0})', [lastError?.message ?? '']));
  } finally { reconnecting = false; render(); }
}

function startPolling() {
  stopPolling();
  const all = STATUS_MASK.batt | STATUS_MASK.usb | STATUS_MASK.aud | STATUS_MASK.vol;
  let tick = 0;
  pollTimer = setInterval(() => {
    const dev = app.device;
    if (!dev?.connected || dev.applying || document.hidden || reconnecting) return;
    tick++;
    // 再生状態を映す画面では 1.5 秒ごとに音声の状態を、それ以外は 4.5 秒ごとに全体を取り直す
    if (tick % 3 === 0) dev.refreshStatus(all).catch(() => {});
    else if (LIVE_TABS.includes(app.tab)) dev.refreshStatus(STATUS_MASK.aud | STATUS_MASK.vol).catch(() => {});
  }, 1500);
}
function stopPolling() { clearInterval(pollTimer); pollTimer = null; }

async function connectDevice() {
  if (WEB) {
    if (!WebHidTransport.supported) throw new Error($t('このブラウザでは T71 に接続できません。PC の Chrome / Edge か、Android 17 以降の Chrome で開いてください。iPhone / iPad では接続できません。'));
    await connect(() => new WebHidTransport(), false);
    return;
  }
  try {
    await connect(() => new BridgeTransport(''), false);
  } catch (err) {
    // サーバーに届かない(画面をファイルから直接開いた等)ときだけ WebHID を試す
    if (err instanceof TypeError && WebHidTransport.supported) { await connect(() => new WebHidTransport(), false); return; }
    throw err;
  }
}
function connectDemo() {
  const mock = new MockTransport({ delay: 4 });      // モード切り替え後の再接続でも状態を保つため 1 台を使い回す
  return connect(() => mock, true);
}
$('btnConnect').onclick = e => actions.connect(e.currentTarget);
$('btnDemo').onclick = e => actions.demo(e.currentTarget);
$('btnDisconnect').onclick = e => run(e.target, async () => { const dev = app.device; app.device = null; stopPolling(); reconnecting = true; try { await dev?.disconnect(); } finally { reconnecting = false; } eqTab.onDisconnect(); render(); });

window.addEventListener('beforeunload', () => { app.device?.disconnect(); });
// ヘッダーの固定文言と言語の切り替え
$('btnConnect').textContent = $t('T71 に接続');
$('btnDemo').textContent = $t('デモモード');
$('btnDemo').title = $t('実機なしで画面を試せます。設定は T71 に書き込まれません');
$('btnDisconnect').textContent = $t('切断');
$('brandSub').textContent = $t('Qudelix-T71 用・非公式');
$('disclaimer').textContent = $t('Qudelix 社とは無関係の非公式ツールです。') + ' '
  + $t('使用は自己責任でお願いします。このソフトの使用によって生じた不具合や損害について、作者は一切の責任を負いません。');
const langSelect = $('langSelect');
langSelect.replaceChildren(...LANGUAGES.map(([code, name]) => h('option', { value: code, selected: code === currentLanguage() }, name)));
langSelect.onchange = () => {
  // 切り替えにはページの読み直しが必要。接続中・編集中の内容は失われるので確認する
  if (app.device && !confirm($t('言語を切り替えると画面を読み直します。T71 との接続は切れ、書き込んでいない変更は失われます。切り替えますか?'))) {
    langSelect.value = currentLanguage();
    return;
  }
  setLanguage(langSelect.value);
};

// ---- アプリの更新: 起動時に GitHub の最新リリースを調べ、新しい版があればサイドバーに案内を出す。
// EXE として動いているときはボタン 1 つで入れ替えて起動し直す。それ以外(python で起動)では配布ページを開く。
let updating = false;
const apiHeaders = { 'Content-Type': 'application/json', 'X-T71-Studio': '1' };
async function checkUpdate() {
  if (WEB) { $('appVersion').textContent = $t('Web 版'); return; }      // Web 版は開くたびに最新なので、更新の確認は要らない
  if (!location.protocol.startsWith('http')) return;
  let info;
  try { info = await (await fetch('/api/update/check', { headers: apiHeaders })).json(); } catch { return; }
  if (!info?.current) return;
  $('appVersion').textContent = `v${info.current}`;
  if (!info.available) return;
  const box = $('updateBox');
  box.hidden = false;
  box.replaceChildren(
    h('strong', null, $t('新しい版 v{0} があります', [info.latest])),
    h('small', null, $t('いまの版: v{0}', [info.current])),
    info.canInstall
      ? h('button', { class: 'primary small', onclick: e => installUpdate(e.currentTarget, info) }, icon('download', 14), $t('更新する'))
      : h('a', { class: 'button small', href: info.page, target: '_blank', rel: 'noopener' }, $t('ダウンロードページを開く')));
}
async function installUpdate(button, info) {
  if (!confirm($t('v{0} に更新します。T71 との接続を切り、アプリを起動し直します。保存していない変更は失われます。更新しますか?', [info.latest]))) return;
  button.disabled = true;
  button.textContent = $t('更新しています…');
  updating = true;
  stopPolling();
  try { await app.device?.disconnect(); } catch { /* 切断に失敗しても更新は続ける */ }
  app.device = null;
  try {
    const res = await fetch('/api/update/install', { method: 'POST', headers: apiHeaders, body: '{}' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? String(res.status));
  } catch (e) {
    updating = false;
    button.disabled = false;
    button.textContent = $t('更新する');
    toast($t('更新できませんでした: {0}', [e.message]), 'error', 20000);
    render();
    return;
  }
  document.querySelector('.shell').replaceChildren(h('div', { class: 'card empty', style: 'margin:40px auto; max-width:460px' }, $t('v{0} に更新しました。アプリを起動し直しています…', [info.latest])));
  // 新しい版が同じポートで立ち上がるのを待って、画面を読み直す
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 1000));
    try {
      const now = await (await fetch('/api/update/check', { headers: apiHeaders, cache: 'no-store' })).json();
      if (now.current && now.current !== info.current) { location.reload(); return; }
    } catch { /* まだ起動していない */ }
  }
  document.querySelector('.shell').replaceChildren(h('div', { class: 'card empty', style: 'margin:40px auto; max-width:460px' }, $t('更新は終わりましたが、アプリが起動し直しませんでした。このウィンドウを閉じて、アプリをもう一度起動してください。')));
}
checkUpdate();

// ---- アプリとしての寿命: 画面が開いているあいだサーバーと 1 本つないでおく(サーバーは全画面が閉じられたら終了する)
let quitting = false;
async function keepAlive() {
  if (WEB || !location.protocol.startsWith('http')) return;
  let failures = 0;
  while (!quitting) {
    try {
      const res = await fetch('/api/alive', { headers: { 'X-T71-Studio': '1' } });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const first = await reader.read();
      const hello = /data: (\{.*\})/.exec(new TextDecoder().decode(first.value ?? new Uint8Array()));
      if (hello && JSON.parse(hello[1]).autoExit) $('btnQuit').hidden = false;
      failures = 0;
      for (;;) { if ((await reader.read()).done) break; }
    } catch { /* サーバーに届かない */ }
    if (quitting || updating) return;
    if (++failures === 3) toast($t('T71 Gaming Studio との接続が切れました。アプリを起動し直してください。'), 'error', 60000);
    await new Promise(r => setTimeout(r, 2000));
  }
}
$('btnQuit').textContent = $t('アプリを終了');
$('btnQuit').onclick = async () => {
  if (app.device && !confirm($t('T71 との接続を切ってアプリを終了します。書き込んでいない変更は失われます。終了しますか?'))) return;
  quitting = true;
  stopPolling();
  try { await app.device?.disconnect(); } catch { /* 切断に失敗しても終了は続ける */ }
  await fetch('/api/quit', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-T71-Studio': '1' }, body: '{}' }).catch(() => {});
  document.querySelector('.shell').replaceChildren(h('div', { class: 'card empty', style: 'margin:40px auto; max-width:460px' }, $t('T71 Gaming Studio を終了しました。このウィンドウを閉じてください。')));
  window.close();
};

// アドレスの #demo や #tab=fps で、デモモードや表示する画面を直接指定できる(例: http://127.0.0.1:7171/#demo&tab=fps)
const hashTab = /(?:^|[#&])tab=(\w+)/.exec(location.hash)?.[1];
if (TABS.some(([id]) => id === hashTab)) app.tab = hashTab;

render();
headphoneTab.preload();
keepAlive();
if (/(?:^|[#&])demo(?:&|$)/.test(location.hash)) $('btnDemo').click();
