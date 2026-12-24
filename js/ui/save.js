// 「T71 本体に保存」の共通部品。EQ を本体のカスタム枠に入れておくと、PC がなくても本体だけで呼び出せる。
// 1) 保存先の枠を選ぶ → 2) 名前を付ける → 3) ボタン 1 つで「書き込み + 保存」まで行う。
// T71 へ EQ を入れる操作はこの部品だけにしている(単独の「書き込む」ボタンは置かない)。
import { h, app, run, card, icon, applied } from './core.js';
import { PRESET_INDEX, hex } from '../protocol.js';
import { fitChannels } from '../profiles.js';
import { $t } from '../i18n.js';

// 枠の選択と入力中の名前は、画面を描き直しても消えないようここに持つ(name が null のときは既定の名前を表示)
const st = { usr: { slot: null, name: null }, spk: { slot: null, name: null } };
export function resetSaveState() { for (const k of ['usr', 'spk']) st[k] = { slot: null, name: null }; corr.slot = null; corr.name = null; }

// ---- ヘッドホン補正(SPK EQ)をかんたん設定でゲームプロファイルと一緒に保存するときの保存先 ----
// 枠は自動で決める: 同じ名前の枠があればそこ(上書きしても内容は同じ)、なければ最初の空き枠。ユーザーが選び直した枠は corr.slot に持つ。
// 名前は機器名が既定で、ユーザーが入力した名前は corr.name に持つ(別の機器の補正に変わったら既定に戻す)。
const corr = { slot: null, name: null, label: null };
/** 補正の保存先 { slot, name, names, count }。補正が未選択なら null */
export function correctionTarget() {
  const dev = app.device, c = app.correction;
  if (!dev || !c) return null;
  const count = dev.customSlotCount('spk'), names = dev.eq.spk.names ?? {};
  if (corr.label !== c.label) { corr.label = c.label; corr.name = null; }
  const fallback = (String(c.label).trim() || 'Headphone').slice(0, 30);
  const name = (corr.name ?? '').trim().slice(0, 30) || fallback;      // 空欄なら機器名
  let slot = corr.slot;
  if (slot === null || slot >= count) {
    const all = Array.from({ length: count }, (_, i) => i);
    slot = all.find(i => names[i] === name) ?? all.find(i => !names[i]) ?? 0;
  }
  return { slot, name, names, count };
}
/** 補正の保存先の枠と名前を決める欄(かんたん設定で使う) */
export function correctionSlotPicker() {
  const t = correctionTarget();
  if (!t) return null;
  return h('div', { class: 'stack corr-slot' },
    h('label', { for: 'corrSlot', class: 'lbl' }, h('strong', null, $t('ヘッドホン補正の保存先(SPK EQ)'))),
    h('div', { class: 'row' },
      h('select', { id: 'corrSlot', onchange: e => { corr.slot = Number(e.target.value); app.refresh(); } }, Array.from({ length: t.count }, (_, i) =>
        h('option', { value: i, selected: t.slot === i }, t.names[i] ? $t('カスタム {0}: {1}', [i + 1, t.names[i]]) : $t('カスタム {0}(空き)', [i + 1])))),
      // 入力中に枠の自動選択が動いて保存先が変わらないよう、表示している枠をここで確定する(描き直さないので入力は途切れない)
      h('input', { type: 'text', maxlength: 30, value: corr.name ?? t.name, placeholder: $t('保存する名前'), 'aria-label': $t('本体に保存する名前({0})', ['SPK EQ']), style: 'flex:1; min-width:180px',
        oninput: e => { corr.name = e.target.value; corr.slot = t.slot; } })),
    h('small', null, $t('T71 の画面に表示される名前です(30 文字まで)。')));
}
/** 別の名前が入っている枠に補正を保存しようとしているとき、上書きしてよいか尋ねる(取りやめなら false) */
export function confirmCorrectionOverwrite() {
  const t = correctionTarget();
  return !t || !t.names[t.slot] || t.names[t.slot] === t.name || confirm($t('SPK EQ のカスタム {0}「{1}」を上書きしますか?', [t.slot + 1, t.names[t.slot]]));
}
/** 補正を SPK EQ に書き込み、枠に保存する。戻り値は保存先 [枠番号(1 始まり), 名前] */
export async function saveCorrection(dev) {
  const t = correctionTarget();
  if (!t) return null;
  await dev.applyEq('spk', fitChannels(app.correction.preset, dev.expectedChannels('spk')), { enable: true, save: { slot: t.slot, name: t.name } });
  applied.set('spk', { label: app.correction.label, hex: hex(dev.eq.spk.presetBytes ?? []) });
  corr.slot = null;      // 次回は同じ名前の枠が自動で選ばれる
  return [t.slot + 1, t.name];
}

const GROUP_LABEL = { usr: 'USR EQ', spk: 'SPK EQ' };

/**
 * group: 'usr' | 'spk'
 * opts.pending(): まだ T71 に書き込んでいない内容があれば { preset, enable, label } を返す(なければ null = いま T71 に入っている EQ を保存)
 * opts.beforeSave(): 保存の直前に行う処理。false を返すと保存を取りやめる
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
    if (await opts.beforeSave?.() === false) return null;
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
