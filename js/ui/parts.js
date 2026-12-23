// 複数の画面で使う図: スピーカー配置図と本体のイラスト、状態の言い回し。
import { h, icon } from './core.js';
import { CHANNEL_NAMES_8 } from '../protocol.js';
import { $t } from '../i18n.js';

export const CH_LABEL = { FL: $t('前 左'), FR: $t('前 右'), C: $t('センター'), LFE: $t('LFE(低音)'), BL: $t('後 左'), BR: $t('後 右'), SL: $t('横 左'), SR: $t('横 右') };
export const USB_MODES = [
  [$t('2.0ch(ハイレゾ)'), $t('2ch・最大 384 kHz。ゲーム側の立体音響(HRTF)を使うタイトル向け')],
  [$t('7.1ch(サラウンド)'), $t('7.1ch・96 kHz。T71 が 7.1ch をヘッドホン用に仮想化します')],
  ['PS5', $t('2ch・48 kHz(UAC1.0)')],
  ['Nintendo Switch', $t('2ch・48 kHz(UAC1.0)')],
];
export const OUT_PORT = [$t('T71 専用 IEM'), '3.5mm', $t('2.5mm バランス'), $t('4.4mm バランス'), 'QX-OVER'];

// 聞く人を中心にした 7.1ch の配置(左, 上 を % で指定)
const POS = { FL: [24, 14], C: [50, 7], FR: [76, 14], LFE: [50, 27], SL: [9, 56], SR: [91, 56], BL: [24, 93], BR: [76, 93] };

/**
 * bitmap: 音声が来ているチャンネル(ビット 0 = FL … 7 = SR)。usable: そのモードで使われるチャンネルか。
 * 実機の観測では 7.1ch 再生中 255、ステレオ再生中 3、停止中 0。
 */
export function speakerMap(bitmap = 0, usable = () => true) {
  return h('div', { class: 'speakers', role: 'img', 'aria-label': $t('音声が来ているチャンネル') },
    h('div', { class: 'ring' }),
    h('div', { class: 'me' }, icon('user', 18)),
    CHANNEL_NAMES_8.map((name, i) => h('div', { class: `sp ${bitmap & (1 << i) ? 'live' : ''} ${usable(i) ? '' : 'off'}`, style: `left:${POS[name][0]}%; top:${POS[name][1]}%`, title: CH_LABEL[name] }, name)));
}

// 本体のイラスト(このアプリ用に描いた簡略図。公式の画像ではない)
export function deviceArt() {
  const t = document.createElement('template');
  // 実機の形にならった自作の図: 青みがかったグレーのアルミ筐体、中央の小さな画面、左側の上下にある切り欠き、
  // 右に USB ケーブル、上にヘッドホンのプラグ、下に台座。画面の中は自作の波形で、メーカーのロゴは描かない
  t.innerHTML = `<svg class="art" viewBox="0 0 190 130" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="artBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d8894"/><stop offset=".55" stop-color="#66717d"/><stop offset="1" stop-color="#515b66"/></linearGradient>
      <linearGradient id="artEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa5b0"/><stop offset="1" stop-color="#3c444d"/></linearGradient>
    </defs>
    <ellipse cx="92" cy="116" rx="72" ry="8" fill="#000" opacity=".5"/>
    <path d="M70 12c2 8 6 12 8 20" stroke="#1b1c1f" stroke-width="7" stroke-linecap="round"/>
    <rect x="72" y="26" width="12" height="8" rx="2" fill="#0e0e10"/>
    <rect x="160" y="57" width="22" height="16" rx="3" fill="#141416" stroke="#2a2b2f"/>
    <path d="M182 65h8" stroke="#141416" stroke-width="8" stroke-linecap="round"/>
    <rect x="30" y="100" width="118" height="8" rx="2" fill="#0c0c0d"/>
    <rect x="78" y="104" width="24" height="12" rx="2.5" fill="#101012" stroke="#232428"/>
    <rect x="18" y="32" width="146" height="72" rx="7" fill="url(#artBody)" stroke="url(#artEdge)" stroke-width="1.2"/>
    <path d="M32 32.6h13l-2.2 7.4h-8.6z" fill="#0c0c0d"/><circle cx="38.5" cy="36.6" r="1.1" fill="#3c444d"/>
    <path d="M32 103.4h13l-2.2-7.4h-8.6z" fill="#0c0c0d"/><circle cx="38.5" cy="99.4" r="1.1" fill="#3c444d"/>
    <rect x="66" y="51" width="50" height="34" rx="3.5" fill="#050506" stroke="#2f363d"/>
    <rect x="69.5" y="55" width="43" height="26" rx="1.5" fill="#0b0b0d"/>
    <path class="glow" d="M73 69c4 0 4-8 8-8s4 13 8 13 4-9 8-9 4 5 8 5h4" stroke="#ef4037" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M73 77.5h36" stroke="#2a2b2f" stroke-width=".8"/>
  </svg>`;
  return t.content.firstElementChild;
}

export const usbModeName = dev => USB_MODES[dev.usbModeIndex]?.[0] ?? $t('不明');
