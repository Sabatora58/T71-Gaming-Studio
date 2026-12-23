// サウンド調整: EQ 以外の T71 の音の機能(チャンネル別音量・低音ブースト・クロスフィード・リミッター・マイク)。
import { h, app, run, card, toggle, slider, chip, pageHead, go } from './core.js';
import { CHANNEL_NAMES_8 } from '../protocol.js';
import { speakerMap, CH_LABEL } from './parts.js';
import { $t } from '../i18n.js';

const dB = v => `${v > 0 ? '+' : ''}${Number(v).toFixed(1)} dB`;
// 設定を送って、失敗したら画面を本体の値に戻す
const send = fn => run(null, async () => { try { await fn(); } finally { app.refresh(); } });

export function render(root) {
  const dev = app.device;
  root.append(pageHead($t('サウンド調整'), $t('イコライザー以外の、T71 の音に関する機能です。動かすとすぐ T71 に反映されます。')));
  if (!dev) { root.append(h('div', { class: 'card empty' }, $t('T71 に接続するとサウンドを調整できます'))); return; }
  const vol = dev.status.vol ?? {}, aud = dev.status.aud ?? {}, usb = dev.status.usb ?? {};
  const is71 = dev.usbModeIndex === 1;
  const usable = i => is71 || i < 2;                      // 2ch 系のモードでは前 左右だけが使われる
  const usr = dev.eq.usr, usrOn = !!usr.groupCfg?.enable;
  const levels = vol.snk_ch_dB60 ? Array.from(vol.snk_ch_dB60, v => v / 60) : Array(8).fill(0);
  const changed = levels.some((v, i) => usable(i) && v !== 0);

  root.append(h('div', { class: 'stack' },
    h('div', { class: 'grid cols2' },
      card(['sliders', $t('チャンネル別の音量'), changed && h('button', { class: 'small ghost', onclick: e => run(e.currentTarget, async () => {
        await dev.applyChannelVolumes(levels.map((_, i) => (usable(i) ? 0 : levels[i]))); app.refresh();
      }, $t('すべて 0 dB に戻しました')) }, $t('すべて 0 dB に戻す'))],
        h('p', { class: 'muted' }, $t('チャンネルごとの音量バランスです(0 dB が最大)。後ろや横を相対的に目立たせたいときは、前やセンターを少し下げます。本体の音量(マスター)はここでは変更しません。')),
        CHANNEL_NAMES_8.map((name, i) => slider(CH_LABEL[name], { min: -20, max: 0, step: 0.5, value: Math.max(-20, levels[i]), format: dB, disabled: !usable(i),
          oncommit: v => send(async () => { await dev.setChannelVolume(i + 1, v); await dev.refreshStatus(32); }) })),
        !is71 && h('small', null, $t('現在は 2ch 系のモードのため、前 左右以外は使われません。'))),
      h('div', { class: 'stack' },
        card(['volume', $t('入力チャンネル'), chip(aud.state === 1 ? $t('再生中') : $t('停止中'), aud.state === 1 ? 'ok' : '')],
          speakerMap(aud.state === 1 ? aud.chBitmap : 0, usable)),
        card(['eq', $t('イコライザーのオン/オフ')],
          toggle($t('ゲームの音作り'), usrOn, on => dev.setEqEnable('usr', on).then(() => { app.refresh(); }), { hint: 'USR EQ' }),
          toggle($t('ヘッドホン補正'), !!dev.eq.spk.groupCfg?.enable, on => dev.setEqEnable('spk', on).then(() => { app.refresh(); }), { hint: 'SPK EQ' }),
          h('div', { class: 'row' }, h('button', { class: 'small ghost', onclick: () => go('eq') }, $t('イコライザーを開く')))))),
    h('div', { class: 'grid cols2' },
      card(['bolt', $t('低音ブースト')],
        h('div', { class: 'seg' }, [$t('オフ'), '1', '2', '3', '4'].map((t, i) => h('button', { class: (vol.snk_lfeBoost ?? 0) === i ? 'on' : '', onclick: e => run(e.currentTarget, async () => { await dev.setBassBoost(i); app.refresh(); }) }, t))),
        h('small', null, $t('低音を持ち上げます。FPS では爆発音や環境音が大きくなり足音が埋もれやすいので、オフがおすすめです。映画や音楽で迫力がほしいときに使います。'))),
      card(['headphones', $t('クロスフィード')],
        slider($t('フロント'), { min: 0, max: 50, step: 1, value: usr.preset?.xfeedFront ?? 0, disabled: !usrOn, oncommit: v => send(() => dev.setCrossfeed(0, v)) }),
        usr.preset?.nCh === 5 && slider($t('バック'), { min: 0, max: 50, step: 1, value: usr.preset?.xfeedBack ?? 0, disabled: !usrOn, oncommit: v => send(() => dev.setCrossfeed(1, v)) }),
        h('small', null, $t('左右の音を少し混ぜて、スピーカーで聞くような自然な広がりにします(0 = オフ)。左右の定位がぼやけるので FPS ではオフがおすすめです。')),
        !usrOn && h('p', { class: 'note warn' }, $t('クロスフィードは USR EQ の一部です。上の「ゲームの音作り」をオンにすると調整できます。')))),
    h('div', { class: 'grid cols2' },
      card(['shield', $t('音量リミッター')],
        slider($t('音量の上限'), { min: -40, max: 0, step: 1, value: Math.max(-40, Math.min(0, (vol.snk_limit_dB60 ?? 0) / 60)), format: dB, oncommit: v => send(() => dev.setVolumeLimit(v)) }),
        h('small', null, $t('本体の音量をこれ以上上げられないようにします(0 dB = 制限なし)。うっかり大音量にして耳を痛めるのを防げます。')),
        toggle($t('ミュート(消音)'), !!vol.snk_masterMute, on => dev.setMasterMute(on).then(() => { app.refresh(); }))),
      card(['mic', $t('マイク'), chip(usb.activeMic ? $t('使用中') : $t('未使用'), usb.activeMic ? 'ok' : '')],
        slider($t('マイク音量'), { min: -12, max: 12, step: 0.5, value: Math.max(-12, Math.min(12, (vol.micSnk_dB60 ?? 0) / 60)), format: dB, oncommit: v => send(() => dev.setMicVolume(v)) }),
        toggle($t('マイクをミュート'), !!vol.micSnk_mute, on => dev.setMicMute(on).then(() => { app.refresh(); })),
        h('small', null, $t('マイク付きのイヤホンやヘッドセットをつないだときの入力音量です。')))),
  ));
}
