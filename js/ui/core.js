// 画面共通の道具: 要素生成、通知、グラフ描画、ファイル入出力、アプリ全体の状態。
import { Library } from '../profiles.js';

// h('div', { class: 'row', onclick: fn }, child, ...) 形式の要素生成
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden' || k === 'selected') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function toast(message, kind = 'info', ms) {
  const el = h('div', { class: `toast ${kind === 'error' ? 'err' : kind === 'ok' ? 'ok' : ''}` }, message);
  document.getElementById('toasts').append(el);
  setTimeout(() => el.remove(), ms ?? (kind === 'error' ? 9000 : 4000));
}

// 失敗をかならず画面に出す。ボタンは処理中だけ無効にする。
export async function run(button, fn, okMessage) {
  const prev = button?.disabled;
  if (button) button.disabled = true;
  try {
    const r = await fn();
    const msg = typeof okMessage === 'function' ? okMessage(r) : okMessage;
    if (msg) toast(msg, 'ok');
    return r;
  } catch (e) {
    console.error(e);
    toast(e?.message ?? String(e), 'error');
    return undefined;
  } finally { if (button) button.disabled = prev ?? false; }
}

// Web 版(GitHub Pages など、このアプリのローカルサーバー以外から配信されている画面)かどうか。
// Web 版ではサーバーの機能(HID の仲介・更新・終了・Windows の設定を開く)が無いので、WebHID だけで動かす。
// アドレスに #web を付けると、ローカルでも Web 版の動作を確かめられる。
export const WEB = typeof location !== 'undefined'
  && ((location.protocol === 'https:' || (location.protocol === 'http:' && !['127.0.0.1', 'localhost'].includes(location.hostname)))
    || /(?:^|[#&])web(?:&|$)/.test(location.hash));
export const RELEASES_URL = 'https://github.com/Sabatora58/T71-Gaming-Studio/releases/latest';

export const app = {
  device: null,                 // 接続中の T71Device(未接続なら null)
  demo: false,
  tab: 'home',
  library: new Library(localStorage),
  correction: loadJson('t71studio.correction.v1'),   // ヘッドホン補正の結果 { label, source, target, channels:[L,R] }
  listeners: new Set(),         // 再描画が必要なときに呼ぶ
  refresh() { for (const fn of this.listeners) fn(); },
};

export function loadJson(key) { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } }
export function saveJson(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 保存できなくても続行 */ } }

export function download(fileName, text, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = h('a', { href: url, download: fileName.replace(/[\\/:*?"<>|]/g, '_') });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ファイル選択ダイアログ。戻り値: [{ name, text }]
export function pickFiles({ accept = '', multiple = false } = {}) {
  return new Promise(resolve => {
    const input = document.getElementById('filePicker');
    input.value = ''; input.accept = accept; input.multiple = multiple;
    input.onchange = async () => {
      const out = [];
      for (const f of input.files) out.push({ name: f.name, text: await f.text() });
      resolve(out);
    };
    input.oncancel = () => resolve([]);
    input.click();
  });
}

export const clone = v => JSON.parse(JSON.stringify(v));
export const fmtDb = v => `${v > 0 ? '+' : ''}${(Math.round(v * 10) / 10).toFixed(1)} dB`;

// ---------------------------------------------------------------- 周波数特性グラフ(横軸: 対数 20 Hz〜20 kHz)
const F_MIN = 20, F_MAX = 20000;
const GRID_F = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
const fLabel = f => (f >= 1000 ? `${f / 1000}k` : String(f));

/**
 * series: [{ freqs, db, color, width, dash, fill }]。yRange 省略時はデータに合わせて 6 dB 刻みで決める。
 * lanes: グラフの上に並べる周波数帯の帯 [{ row, from, to, color, label, dashed }](row ごとに 1 段。帯の下は薄く色を敷く)
 */
export function drawGraph(canvas, series, { yMin, yMax, yStep, lanes = [] } = {}) {
  const dpr = window.devicePixelRatio || 1;
  const W = canvas.clientWidth || 600, H = canvas.clientHeight || 260;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const LANE_H = 19, laneRows = lanes.length ? Math.max(...lanes.map(l => l.row)) + 1 : 0;
  const padL = 40, padR = 10, padT = 10 + laneRows * LANE_H + (laneRows ? 4 : 0), padB = 22;
  const all = series.flatMap(s => s.db.filter((v, i) => Number.isFinite(v) && s.freqs[i] >= F_MIN && s.freqs[i] <= F_MAX));
  if (yMin === undefined || yMax === undefined) {
    const lo = all.length ? Math.min(...all, -3) : -12, hi = all.length ? Math.max(...all, 3) : 12;
    yMin = Math.floor((lo - 1) / 6) * 6; yMax = Math.ceil((hi + 1) / 6) * 6;
  }
  yStep ??= (yMax - yMin) > 36 ? 12 : (yMax - yMin) > 18 ? 6 : 3;
  const x = f => padL + (Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN)) * (W - padL - padR);
  const y = v => padT + (1 - (v - yMin) / (yMax - yMin)) * (H - padT - padB);
  g.font = '11px "Segoe UI", sans-serif'; g.lineWidth = 1;
  g.textAlign = 'center'; g.textBaseline = 'top';
  for (const f of GRID_F) {
    g.strokeStyle = '#222222'; g.beginPath(); g.moveTo(x(f), padT); g.lineTo(x(f), H - padB); g.stroke();
    g.fillStyle = '#808080'; g.fillText(fLabel(f), x(f), H - padB + 5);
  }
  g.textAlign = 'right'; g.textBaseline = 'middle';
  for (let v = Math.ceil(yMin / yStep) * yStep; v <= yMax; v += yStep) {
    g.strokeStyle = v === 0 ? '#4a4a4a' : '#222222';
    g.beginPath(); g.moveTo(padL, y(v)); g.lineTo(W - padR, y(v)); g.stroke();
    g.fillStyle = '#808080'; g.fillText(String(v), padL - 6, y(v));
  }
  // 周波数帯の帯: 上の段に色つきの帯と名前、その下のグラフ領域には薄い色を敷く
  g.textBaseline = 'middle'; g.font = '600 11px "Segoe UI", "Yu Gothic UI", sans-serif';
  for (const l of lanes) {
    const x0 = x(Math.max(F_MIN, l.from)), x1 = x(Math.min(F_MAX, l.to)), top = 8 + l.row * LANE_H;
    g.globalAlpha = 0.07; g.fillStyle = l.color; g.fillRect(x0, padT, x1 - x0, H - padT - padB);
    g.globalAlpha = l.dashed ? 0.28 : 0.85; g.fillRect(x0, top, x1 - x0, LANE_H - 5);
    g.globalAlpha = 1;
    if (l.dashed) { g.strokeStyle = l.color; g.lineWidth = 1; g.setLineDash([3, 3]); g.strokeRect(x0 + 0.5, top + 0.5, x1 - x0 - 1, LANE_H - 6); g.setLineDash([]); }
    if (l.label) {
      // 名前は帯の右(同じ段の次の帯に重なるなら左、どちらも無理なら帯の中)に書く
      const w = g.measureText(l.label).width;
      const same = lanes.filter(o => o !== l && o.row === l.row).map(o => [x(Math.max(F_MIN, o.from)), x(Math.min(F_MAX, o.to))]);
      const free = (a, b) => a >= padL && b <= W - padR && same.every(([s0, s1]) => b < s0 - 3 || a > s1 + 3);
      const right = free(x1 + 5, x1 + 5 + w), left = !right && free(x0 - 5 - w, x0 - 5);
      g.textAlign = right ? 'left' : left ? 'right' : 'center';
      g.fillStyle = right || left ? l.color : (l.dashed ? '#f4f4f5' : '#0b0b0c');
      g.fillText(l.label, right ? x1 + 5 : left ? x0 - 5 : (x0 + x1) / 2, top + (LANE_H - 5) / 2 + 0.5);
    }
  }
  g.save();
  g.beginPath(); g.rect(padL, padT, W - padL - padR, H - padT - padB); g.clip();
  for (const s of series) {
    g.beginPath();
    let started = false;
    s.freqs.forEach((f, i) => {
      if (f < F_MIN || f > F_MAX || !Number.isFinite(s.db[i])) return;
      if (started) g.lineTo(x(f), y(s.db[i])); else { g.moveTo(x(f), y(s.db[i])); started = true; }
    });
    g.strokeStyle = s.color; g.lineWidth = s.width ?? 2; g.setLineDash(s.dash ?? []);
    g.stroke();
    if (s.fill && started) {
      g.lineTo(x(Math.min(F_MAX, s.freqs.at(-1))), y(0)); g.lineTo(x(Math.max(F_MIN, s.freqs[0])), y(0)); g.closePath();
      g.fillStyle = s.fill; g.fill();
    }
  }
  g.restore(); g.setLineDash([]);
}

export function legend(items) {
  return h('div', { class: 'legend' }, items.map(([color, label]) => h('span', null, h('i', { style: `background:${color}` }), label)));
}

// 要素が画面に入ってから(幅が決まってから)描く
export function graph(drawFn, height = 260) {
  const canvas = h('canvas', { class: 'graph', style: `height:${height}px` });
  const paint = () => { if (canvas.isConnected) drawFn(canvas); };
  requestAnimationFrame(paint);
  const ro = new ResizeObserver(paint);
  ro.observe(canvas);
  canvas.repaint = paint;
  return canvas;
}

export const COLORS = { main: '#e53a32', alt: '#00d67a', ok: '#ffb83e', dim: '#6f6f6f', warn: '#ffd400', pink: '#4fa3ff', fill: 'rgba(229, 58, 50, 0.10)', faint: '#3a3a3a' };

// ---------------------------------------------------------------- アイコン(このアプリ用に描いた線画。外部の素材は使っていない)
const ICON_PATHS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10',
  wand: 'M5 19 16 8m-2-4 .7 1.8L16.5 6.5l-1.8.7L14 9l-.7-1.8-1.8-.7 1.8-.7zM19 11l.5 1.2 1.2.5-1.2.5L19 14.4l-.5-1.2-1.2-.5 1.2-.5z',
  game: 'M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.4a2.4 2.4 0 0 1-4.2.9L14.5 15h-5l-1.4 2.2a2.4 2.4 0 0 1-4.2-.9l-.8-3.4A4 4 0 0 1 7 8zm1 2.5v3M6.5 12h3M15.5 11h.01M17.5 13h.01',
  headphones: 'M4 15v-3a8 8 0 0 1 16 0v3M4 14.5h2.5v5H5a1 1 0 0 1-1-1zm16 0h-2.5v5H19a1 1 0 0 0 1-1z',
  sliders: 'M5 4v6m0 4v6M12 4v2m0 4v10M19 4v9m0 4v3M3 12h4M10 8h4M17 15h4',
  eq: 'M3 14c3 0 3-7 6-7s3 10 6 10 3-6 6-6',
  folder: 'M3 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
  chip: 'M7 7h10v10H7zM10 3v4m4-4v4m-4 10v4m4-4v4M3 10h4m-4 4h4m10-4h4m-4 4h4',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
  check: 'M5 12.5 10 17.5 19.5 7',
  bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
  mic: 'M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5',
  volume: 'M4 10v4h3.5L12 18V6l-4.5 4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
  shield: 'M12 3.5 19 6v5.5c0 4.2-2.9 7.4-7 9-4.1-1.6-7-4.8-7-9V6z',
  arrow: 'M5 12h14m-5-5.5 5.5 5.5-5.5 5.5',
  back: 'M19 12H5m5 5.5L4.5 12 10 6.5',
  user: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5.5 19.5a6.5 6.5 0 0 1 13 0',
  usb: 'M12 3v14m0-14-2.5 3M12 3l2.5 3M8 10v2.5l4 2.5m4-7v3l-4 2M12 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  screen: 'M4 5.5h16v10H4zM9 19.5h6M12 15.5v4',
  battery: 'M3.5 8h14v8h-14zM17.5 10.5h2.5v3h-2.5M6 10.5v3m2.5-3v3m2.5-3v3',
  download: 'M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14',
};
export function icon(name, size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'ic', 'aria-hidden': 'true' })) svg.setAttribute(k, v);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICON_PATHS[name] ?? ''); svg.append(p);
  return svg;
}

// ---------------------------------------------------------------- 共通の部品
export function pageHead(title, lead, ...right) {
  return h('div', { class: 'page-head' }, h('div', null, h('h1', null, title), lead && h('p', null, lead)), right.length ? h('div', { class: 'row' }, right) : null);
}
// 見出しつきのカード。head は [アイコン名, 見出し, 右側の要素...]
export function card(head, ...body) {
  const [ic, title, ...right] = head;
  return h('section', { class: 'card stack' }, h('header', null, h('h2', null, ic && icon(ic, 16), title), right.length ? h('div', { class: 'row' }, right) : null), body);
}
// トグルスイッチ。onchange(on) が失敗(例外・false)したら表示を元に戻す
export function toggle(label, on, onchange, { hint, disabled } = {}) {
  const input = h('input', { type: 'checkbox', checked: !!on, disabled, role: 'switch', 'aria-label': label });
  input.onchange = async () => {
    const want = input.checked; input.disabled = true;
    let ok = false;
    try { ok = (await onchange(want)) !== false; } catch (e) { console.error(e); toast(e?.message ?? String(e), 'error'); }
    input.disabled = !!disabled;
    if (!ok) input.checked = !want;
  };
  return h('label', { class: 'switch' }, h('span', { class: 'txt' }, h('span', null, label), hint && h('small', null, hint)), input, h('span', { class: 'track' }));
}
// スライダー行。動かしている間は数値だけ更新し、離したときに oncommit を呼ぶ
export function slider(label, { min, max, step = 1, value, format = v => String(v), oncommit, oninput, disabled }) {
  const out = h('output', null, format(value));
  const input = h('input', { type: 'range', min, max, step, value, disabled, 'aria-label': label });
  input.oninput = () => { out.textContent = format(Number(input.value)); oninput?.(Number(input.value)); };
  input.onchange = () => oncommit?.(Number(input.value));
  return h('div', { class: 'slide' }, h('span', { class: 'lbl' }, label), input, out);
}
export const chip = (text, kind = '', ic) => h('span', { class: `chip ${kind}` }, ic && icon(ic, 13), text);
export const go = tab => { app.tab = tab; app.refresh(); };

// 最後にこのアプリから書き込んだ内容(ホームで「現在のサウンド」を名前で表示するための控え)
export const applied = {
  get: () => loadJson('t71studio.applied.v1') ?? {},
  set(key, info) { const all = applied.get(); all[key] = info; saveJson('t71studio.applied.v1', all); },
};
