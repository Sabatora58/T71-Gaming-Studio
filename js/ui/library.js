// プロファイル管理画面: 取り込み・インポート・エクスポート・適用。
import { h, app, run, toast, download, pickFiles, pageHead } from './core.js';
import { captureProfile, applyProfile, parseImport, presetToText } from '../profiles.js';
import { $t, localeTag, joinList } from '../i18n.js';

const MODE_LABEL = { stereo: $t('2.0ch 用'), surround: $t('7.1ch 用') };
const parts = { usr: true, spk: true, volumes: false };
let draftName = '';          // 入力中の名前(画面を描き直しても消えないように保持)

function contents(p) {
  return [p.usr && 'USR EQ', p.spk && 'SPK EQ', p.channelVolumes && $t('7.1ch 個別音量')].filter(Boolean).join(' + ');
}

export function render(root) {
  const dev = app.device;
  const nameInput = h('input', { type: 'text', placeholder: $t('名前(例: 普段使い)'), maxlength: 60, style: 'width:240px', 'aria-label': $t('取り込むプロファイルの名前'), value: draftName,
    oninput: e => { draftName = e.target.value; } });
  const items = app.library.items;

  root.append(pageHead($t('プロファイル管理'), $t('設定をひとまとめにして PC に保存・復元できます。ファイルにして共有することもできます。')), h('div', { class: 'stack' },
    h('div', { class: 'grid cols2' },
      h('div', { class: 'card stack' },
        h('h2', null, $t('いまの T71 の設定を取り込む')),
        h('p', { class: 'muted' }, $t('T71 に入っている USR EQ・SPK EQ・7.1ch 個別音量を、ひとまとめのプロファイルとして保存します。設定を変える前のバックアップにも使えます。')),
        h('div', { class: 'row' }, nameInput,
          h('button', { class: 'primary', disabled: !dev, onclick: e => run(e.target, async () => {
            await dev.refreshEq(); await dev.refreshStatus();
            const name = nameInput.value.trim() || $t('T71 の設定 {0}', [new Date().toLocaleString(localeTag())]);
            app.library.add(captureProfile(dev, name)); draftName = ''; app.refresh();
          }, $t('マイプロファイルに取り込みました')) }, $t('取り込む'))),
        !dev && h('small', null, $t('T71 に接続すると取り込めます。')),
      ),
      h('div', { class: 'card stack' },
        h('h2', null, $t('ファイルの読み込み・書き出し')),
        h('p', { class: 'muted' }, $t('読み込めるもの: T71 Gaming Studio のプロファイル(.json)、まとめファイル、テキスト形式の EQ(AutoEq の ParametricEQ.txt や公式ツールの書き出し)。')),
        h('div', { class: 'row' },
          h('button', { onclick: async () => {
            const files = await pickFiles({ accept: '.json,.txt', multiple: true });
            let ok = 0;
            for (const f of files) {
              try { for (const p of parseImport(f.text, f.name)) { app.library.add(p); ok++; } }
              catch (err) { toast(`${f.name}: ${err.message}`, 'error'); }
            }
            if (ok) { toast($t('{0} 件のプロファイルを読み込みました', [ok]), 'ok'); app.refresh(); }
          } }, $t('ファイルから読み込む')),
          h('button', { disabled: !items.length, onclick: () => download(`T71Studio_profiles_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(app.library.exportBundle(), null, 2)) }, $t('すべてを 1 ファイルに書き出す')),
        ),
      ),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'row between' },
        h('h2', null, $t('マイプロファイル({0})', [items.length])),
        h('div', { class: 'row' }, h('span', { class: 'muted' }, $t('適用する項目:')),
          [['usr', 'USR EQ'], ['spk', 'SPK EQ'], ['volumes', $t('7.1ch 個別音量')]].map(([k, label]) =>
            h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: parts[k], onchange: e => { parts[k] = e.target.checked; } }), label)))),
      items.length ? items.map(({ id, profile: p }) => h('div', { class: 'lib-item' },
        h('div', null,
          h('strong', null, p.name), ' ',
          p.mode && h('span', { class: `badge ${p.mode === 'surround' ? 'b' : 'a'}` }, MODE_LABEL[p.mode]), ' ',
          h('span', { class: 'badge' }, contents(p)),
          h('div', { class: 'muted' }, [p.note, new Date(p.createdAt).toLocaleString(localeTag())].filter(Boolean).join($t(' ・ ')))),
        h('div', { class: 'row' },
          h('button', { class: 'primary small', disabled: !dev, onclick: e => run(e.target, async () => {
            const done = await applyProfile(dev, p, parts); app.refresh(); return done;
          }, done => $t('「{0}」の {1} を T71 に書き込みました', [p.name, joinList(done)])) }, $t('T71 に適用')),
          h('button', { class: 'small', onclick: () => download(`${p.name}.t71profile.json`, JSON.stringify(p, null, 2)) }, $t('書き出す')),
          p.usr && h('button', { class: 'small ghost', title: $t('AutoEq / 公式ツールと互換のテキスト形式'), onclick: () => download(`${p.name}_USR.txt`, presetToText(p.usr.preset, { title: p.name }), 'text/plain') }, $t('USR をテキストで')),
          p.spk && h('button', { class: 'small ghost', title: $t('AutoEq / 公式ツールと互換のテキスト形式'), onclick: () => download(`${p.name}_SPK.txt`, presetToText(p.spk.preset, { title: p.name }), 'text/plain') }, $t('SPK をテキストで')),
          h('button', { class: 'small ghost danger', onclick: () => { if (confirm($t('「{0}」を削除しますか?', [p.name]))) { app.library.remove(id); app.refresh(); } } }, $t('削除')),
        ),
      )) : h('div', { class: 'empty' }, $t('まだプロファイルがありません。上の「取り込む」や「ゲームプロファイル」から追加できます')),
    ),
  ));
}
