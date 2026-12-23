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
  t.innerHTML = `<svg class="art" viewBox="0 0 190 130" fill="none" aria-hidden="true">
    <defs><linearGradient id="artBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2d31"/><stop offset="1" stop-color="#151517"/></linearGradient></defs>
    <ellipse class="glow" cx="95" cy="112" rx="70" ry="10" fill="#cf2c25" opacity=".0"/>
    <ellipse cx="95" cy="112" rx="70" ry="9" fill="#000" opacity=".5"/>
    <rect x="22" y="26" width="146" height="78" rx="14" fill="url(#artBody)" stroke="#3a3b40"/>
    <rect x="34" y="38" width="74" height="54" rx="6" fill="#050506" stroke="#2a2b2f"/>
    <path class="glow" d="M40 70c9 0 9-16 18-16s9 22 18 22 9-12 18-12 6 4 8 4" stroke="#ef4037" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M40 84h62" stroke="#2a2b2f"/>
    <circle cx="138" cy="65" r="20" fill="#0c0c0d" stroke="#44454a" stroke-width="1.5"/>
    <circle cx="138" cy="65" r="13" fill="#1c1d20" stroke="#303136"/>
    <path d="M138 52v7" stroke="#ef4037" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="84" y="16" width="22" height="10" rx="3" fill="#1c1d20" stroke="#3a3b40"/>
    <path d="M95 16V4" stroke="#3a3b40" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
  return t.content.firstElementChild;
}

export const usbModeName = dev => USB_MODES[dev.usbModeIndex]?.[0] ?? $t('不明');
