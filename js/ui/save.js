// 「T71 本体に保存」の共通部品。EQ を本体のカスタム枠に入れておくと、PC がなくても本体だけで呼び出せる。
// 1) 保存先の枠を選ぶ → 2) 名前を付ける → 3) ボタン 1 つで「書き込み + 保存」まで行う。
// T71 へ EQ を入れる操作はこの部品だけにしている(単独の「書き込む」ボタンは置かない)。
import { h, app, run, card, icon, applied } from './core.js';
import { PRESET_INDEX, hex } from '../protocol.js';
import { $t } from '../i18n.js';

// 枠の選択と入力中の名前は、画面を描き直しても消えないようここに持つ(name が null のときは既定の名前を表示)
const st = { usr: { slot: null, name: null }, spk: { slot: null, name: null } };
export function resetSaveState() { for (const k of ['usr', 'spk']) st[k] = { slot: null, name: null }; }

const GROUP_LABEL = { usr: 'USR EQ', spk: 'SPK EQ' };

/**
 * group: 'usr' | 'spk'
 * opts.pending(): まだ T71 に書き込んでいない内容があれば { preset, enable, label } を返す(なければ null = いま T71 に入っている EQ を保存)
 * opts.defaultName: 名前欄の初期値 / opts.what: 保存する内容の説明 / opts.onSaved(slot, name) / opts.allowLoad: 呼び出しボタンを出す
 */
export function saveCard(group, opts = {}) {
  const dev = app.device;
  const s = st[group];
  const n = dev ? dev.customSlotCount(group) : (group === 'usr' ? 10 : 20);
  const names = dev?.eq[group].names ?? {};
  if (s.slot === null || s.slot >= n) { const free = Array.from({ length: n }, (_, i) => i).find(i => !names[i]); s.slot = free ?? 0; }
  const pending = opts.pending?.() ?? null;
  const shownName = s.name ?? names[s.slot] ?? opts.defaultName ?? '';

  const nameInput = h('input', { type: 'text', maxlength: 30, value: shownName, placeholder: $t('保存する名前'), 'aria-label': $t('本体に保存する名前({0})', [GROUP_LABEL[group]]), style: 'flex:1; min-width:180px',
    oninput: e => { s.name = e.target.value; } });
  const slots = h('div', { class: 'slots', role: 'radiogroup', 'aria-label': $t('カスタム枠') }, Array.from({ length: n }, (_, i) =>
    h('button', { class: `slot ${s.slot === i ? 'on' : ''} ${names[i] ? 'used' : ''}`, role: 'radio', 'aria-checked': String(s.slot === i), onclick: () => { s.slot = i; s.name = null; app.refresh(); } },
      h('span', { class: 'no' }, i + 1), h('span', { class: 'nm' }, names[i] || $t('空き')))));

  const save = async () => {
    const name = nameInput.value.trim();
    if (!name) throw new Error($t('保存する名前を入力してください'));
    const slot = s.slot;
    if (names[slot] && names[slot] !== name && !confirm($t('カスタム {0}「{1}」を上書きしますか?', [slot + 1, names[slot]]))) return null;
    await opts.beforeSave?.();
    if (pending) await dev.applyEq(group, pending.preset, { enable: pending.enable ?? true, save: { slot, name } });
    else await dev.savePreset(group, slot, name);
    applied.set(group, { label: name, hex: hex(dev.eq[group].presetBytes ?? []) });
    s.name = null;
    opts.onSaved?.(slot, name);
    app.refresh();
    return [slot + 1, name];
  };

  return card(['save', $t('T71 本体に保存')],
    h('p', { class: 'muted' }, $t('本体のカスタム枠に保存しておくと、PC につないでいないときも T71 のボタン操作だけで呼び出せます。')),
    h('div', { class: 'save-steps' },
      h('div', { class: 'ss' }, h('span', { class: 'num' }, '1'), h('div', { class: 'body' }, h('strong', null, $t('保存先の枠を選ぶ')), slots)),
      h('div', { class: 'ss' }, h('span', { class: 'num' }, '2'), h('div', { class: 'body' }, h('strong', null, $t('名前を付ける')),
        h('div', { class: 'row' }, nameInput), h('small', null, $t('T71 の画面に表示される名前です(30 文字まで)。')))),
      h('div', { class: 'ss' }, h('span', { class: 'num' }, '3'), h('div', { class: 'body' }, h('strong', null, $t('保存する')),
        h('small', null, $t('保存する内容: {0}', [opts.what ?? (pending ? pending.label : $t('いま T71 に入っている {0}', [GROUP_LABEL[group]]))])),
        h('div', { class: 'row' },
          h('button', { class: 'primary', disabled: !dev, onclick: e => run(e.currentTarget, save, r => (r ? $t('カスタム {0}「{1}」に保存しました', r) : $t('保存を取りやめました'))) },
            icon('save', 16), $t('この枠に保存')),
          opts.allowLoad !== false && h('button', { class: 'ghost', disabled: !dev || !names[s.slot], onclick: e => run(e.currentTarget, async () => {
            if (opts.confirmLoad && !opts.confirmLoad()) return null;
            await dev.loadPreset(group, PRESET_INDEX.Custom1 + s.slot);
            applied.set(group, { label: names[s.slot], hex: hex(dev.eq[group].presetBytes ?? []) });
            opts.onLoaded?.(); app.refresh(); return true;
          }, r => (r ? $t('枠から呼び出しました') : '')) }, $t('この枠を呼び出す')),
          h('button', { class: 'ghost danger small', disabled: !dev || !names[s.slot], title: $t('枠の名前を消して「空き」に戻します'), onclick: e => run(e.currentTarget, async () => {
            if (!confirm($t('カスタム {0}「{1}」の名前を消して空きに戻しますか?', [s.slot + 1, names[s.slot]]))) return null;
            await dev.deletePresetName(group, s.slot); app.refresh(); return true;
          }, r => (r ? $t('枠を空きに戻しました') : '')) }, $t('枠を空ける'))),
        opts.extra,
        !dev && h('small', null, $t('T71 に接続すると保存できます。'))))),
  );
}
