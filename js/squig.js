// squig.link の測定データベースを読む。
// 仕組み: squigsites.json(データベース一覧) → 各 DB の data/phone_book.json(機種一覧)
//         → data/<ファイル名> L.txt / R.txt(周波数特性)。いずれも CORS 許可付きで公開されている。
import { parseCurveText } from './dsp.js';
import { $t } from './i18n.js';

const ROOT = 'https://squig.link';
// squig.link 自身の横断検索から除外を申し出ているデータベース(squigsites.js の optedOut と同じ)。
// 取得できなかったときの控え。
const OPTED_OUT_FALLBACK = ['64audio', 'bloomaudio', 'cammyfi', 'crinacle', 'eliseaudio', 'hbb', 'joycesreview', 'kr0mka', 'graph', 'vsg'];
const TYPE_LABEL = { IEMs: $t('イヤホン'), Headphones: $t('ヘッドホン'), Earbuds: $t('インナーイヤー'), 5128: $t('イヤホン(5128)') };
// 一覧の控えは言語をまたいで使い回すので、表示名は保存せず表示のたびに引く
export const typeLabel = type => TYPE_LABEL[type] ?? String(type);
const CACHE_KEY = 'squig-index-v1';

async function getText(url, fetchImpl = fetch) {
  const res = await fetchImpl(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return (await res.text()).replace(/^﻿/, '');
}
const getJson = async (url, f) => JSON.parse(await getText(url, f));

export function siteBaseUrl(site) {
  if (site.urlType === 'root') return ROOT;
  if (site.urlType === 'altDomain') return String(site.altDomain ?? '').replace(/\/$/, '');
  if (site.urlType === 'subdomain') return `https://${site.username}.squig.link`;
  return `${ROOT}/lab/${site.username}`;
}

export function parseOptedOut(js) {
  const m = /optedOut\s*=\s*\[([^\]]*)\]/.exec(js);
  if (!m) return null;
  return [...m[1].matchAll(/['"]([^'"]+)['"]/g)].map(x => x[1]);
}

// データベース一覧: [{ id, site, name, type, typeLabel, base }]
export async function loadDatabases(fetchImpl = fetch) {
  const sites = await getJson(`${ROOT}/squigsites.json`, fetchImpl);
  let optedOut = OPTED_OUT_FALLBACK;
  try { optedOut = parseOptedOut(await getText(`${ROOT}/squigsites.js`, fetchImpl)) ?? optedOut; } catch { /* 控えを使う */ }
  const out = [];
  for (const site of sites) {
    if (optedOut.includes(site.username)) continue;
    const root = siteBaseUrl(site);
    if (!/^https:\/\//.test(root)) continue;
    for (const db of site.dbs ?? []) {
      const folder = `/${String(db.folder ?? '/').replace(/^\/+|\/+$/g, '')}/`.replace('//', '/');
      out.push({
        id: `${site.username}${folder}`, site: site.username, name: site.name, type: db.type,
        typeLabel: TYPE_LABEL[db.type] ?? db.type, base: root + folder,
      });
    }
  }
  return out;
}

// phone_book.json を平らな機種リストにする
export function flattenPhoneBook(book, db) {
  const out = [];
  for (const brand of Array.isArray(book) ? book : []) {
    const brandName = String(brand?.name ?? '').trim();
    for (const phone of brand?.phones ?? []) {
      if (typeof phone === 'string') { out.push(entry(db, brandName, phone, [phone], [''])); continue; }
      const files = [phone.file ?? phone.name].flat().filter(f => typeof f === 'string' && f);
      if (!files.length) continue;
      const suffix = [phone.suffix ?? ''].flat();
      const name = [phone.name].flat().find(n => typeof n === 'string' && n) ?? files[0];   // name が配列のデータベースもある
      out.push(entry(db, brandName, name, files, files.map((_, i) => String(suffix[i] ?? ''))));
    }
  }
  return out.filter(e => !/^_/.test(e.brand) && !/target/i.test(e.files[0]));
}
function entry(db, brand, name, files, suffixes) {
  return { db: db.id, base: db.base, source: db.name, type: db.type, typeLabel: db.typeLabel, brand, name, files, suffixes, search: `${brand} ${name}`.toLowerCase() };
}

// 全データベースの機種一覧を集める(同時 6 接続)。onProgress(done, total)
export async function buildIndex(databases, { onProgress, fetchImpl = fetch, concurrency = 6 } = {}) {
  const all = [], failed = [];
  let done = 0, next = 0;
  async function worker() {
    while (next < databases.length) {
      const db = databases[next++];
      try { all.push(...flattenPhoneBook(await getJson(`${db.base}data/phone_book.json`, fetchImpl), db)); }
      catch { failed.push(db.id); }
      onProgress?.(++done, databases.length);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  all.sort((a, b) => a.search.localeCompare(b.search) || a.source.localeCompare(b.source));
  return { entries: all, failed, builtAt: Date.now() };
}

// 空白区切りの語をすべて含む機種を返す
export function searchIndex(entries, query, { type = '', limit = 80 } = {}) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out = [];
  for (const e of entries) {
    if (type && e.type !== type) continue;
    if (!words.every(w => e.search.includes(w))) continue;
    out.push(e);
    if (out.length >= limit) break;
  }
  return out;
}

// 測定データ(L/R)を読む。片側しか無い、または無印ファイルだけのデータベースにも対応する。
export async function loadMeasurement(item, fileIndex = 0, fetchImpl = fetch) {
  const file = item.files[fileIndex];
  const url = suffix => `${item.base}data/${encodeURIComponent(file + suffix)}.txt`;
  const tryLoad = async suffix => { try { return parseCurveText(await getText(url(suffix), fetchImpl)); } catch { return null; } };
  const [L, R] = await Promise.all([tryLoad(' L'), tryLoad(' R')]);
  if (L || R) return { L, R, file };
  const mono = await tryLoad('');
  if (!mono) throw new Error($t('測定データを取得できませんでした({0})', [file]));
  return { L: mono, R: null, file };
}

// 各データベースの config*.js からターゲット曲線の名前を取り出す(JavaScript は実行せず文字列として読む)
export function parseTargets(configJs) {
  const noComments = configJs.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/([^:"'])\/\/.*$/gm, '$1');
  const start = noComments.search(/\btargets\s*=\s*\[/);
  if (start < 0) return [];
  let depth = 0, end = -1;
  for (let i = noComments.indexOf('[', start); i < noComments.length; i++) {
    if (noComments[i] === '[') depth++;
    else if (noComments[i] === ']' && --depth === 0) { end = i; break; }
  }
  if (end < 0) return [];
  const block = noComments.slice(start, end + 1);
  const names = [];
  for (const m of block.matchAll(/files\s*:\s*\[([^\]]*)\]/g)) {
    for (const s of m[1].matchAll(/"([^"]+)"|'([^']+)'/g)) names.push(s[1] ?? s[2]);
  }
  // 「Δ」で始まるものは差分表示用の基準で、補正の目標には向かない
  return [...new Set(names)].filter(n => !/^[∆Δ]/.test(n.trim()));
}

export async function loadTargetList(base, fetchImpl = fetch) {
  const html = await getText(base, fetchImpl);
  const src = [...html.matchAll(/<script[^>]+src="([^"]*config[^"]*\.js)[^"]*"/gi)].map(m => m[1])[0];
  if (!src) return [];
  const configUrl = new URL(src, base).href;
  if (!/^https:\/\//.test(configUrl)) return [];
  return parseTargets(await getText(configUrl, fetchImpl));
}

// ターゲット曲線を読む。置き場所はデータベースによって data/ 直下と data/targets/ などに分かれる。
const TARGET_DIRS = ['data/', 'data/targets/', 'data/target/'];
export async function loadTarget(base, name, fetchImpl = fetch) {
  const file = encodeURIComponent(name + ' Target') + '.txt';
  let last;
  for (const dir of TARGET_DIRS) {
    try { return parseCurveText(await getText(base + dir + file, fetchImpl)); } catch (e) { last = e; }
  }
  throw new Error($t('ターゲット曲線「{0}」が見つかりません({1})', [name, last?.message ?? '']));
}

// 名前から「標準として選ぶターゲット」を決める(Harman 系 → JM-1 → IEF → 先頭)
export function pickDefaultTarget(names, type) {
  // 「In-Room」はスピーカー用の目標なのでヘッドホン・イヤホンの標準候補から外す
  const usable = names.filter(n => !/in-?room/i.test(n));
  const order = type === 'Headphones'
    ? [/harman.*2018/i, /harman.*(oe|over|aeoe)/i, /harman(?!.*(ie|in-?ear))/i, /tilt|hpdc/i, /kemar.*df|diffuse/i]
    : [/harman.*(ie|in-?ear).*2019/i, /harman.*2019/i, /harman/i, /jm-?1/i, /ief/i];
  for (const re of order) { const hit = usable.find(n => re.test(n)); if (hit) return hit; }
  return usable[0] ?? names[0] ?? null;
}

// 用途別のおすすめターゲット。名前の付け方はデータベースごとに違うので、候補を優先順に探す。
//   fps   : 低音を盛らないニュートラル系(爆発や環境音のうなりを増やさない)
//   media : 低音に厚みのある Harman 系(音楽・映画向け)
//   voice : 拡散音場(DF)系・ニュートラル系(中域が素直)
// ヘッドホンの Harman 2018 は低音の持ち上げが穏やかなので fps でも次点に入れている。
const USE_RULES = {
  iem: {
    fps: [/ief.*neutral/i, /jm-?1/i, /df.*tilt|tilt/i, /neutral/i, /diffuse.?field|\bdf\b/i],
    media: [/harman.*(ie|in-?ear).*2019/i, /harman.*2019/i, /harman/i],
    voice: [/diffuse.?field|\bdf\b/i, /ief.*neutral/i, /etymotic/i, /neutral/i, /jm-?1/i],
  },
  headphone: {
    fps: [/tilt|hpdc/i, /harman.*2018/i, /harman.*(oe|over|aeoe)/i, /neutral/i, /kemar.*df|diffuse.?field|\bdf\b/i],
    media: [/harman.*2018/i, /harman.*(oe|over|aeoe)/i, /harman(?!.*(ie|in-?ear))/i],
    voice: [/kemar.*df|diffuse.?field|\bdf\b/i, /tilt|hpdc/i, /neutral/i],
  },
};
export const TARGET_USES = ['fps', 'media', 'voice'];

// 戻り値: { fps: 名前 | null, media: 名前 | null, voice: 名前 | null }
export function recommendTargets(names, type) {
  const usable = names.filter(n => !/in-?room/i.test(n));
  const rules = USE_RULES[type === 'Headphones' ? 'headphone' : 'iem'];
  const out = {};
  for (const use of TARGET_USES) {
    out[use] = null;
    for (const re of rules[use]) { const hit = usable.find(n => re.test(n)); if (hit) { out[use] = hit; break; } }
  }
  return out;
}

// ---- ブラウザ内キャッシュ(IndexedDB)。Node では使わない。
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('t71studio', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function cacheGet(key = CACHE_KEY) {
  try {
    const db = await idb();
    const val = await new Promise((res, rej) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    db.close();
    return val ?? null;        // 控えは「取得中の仮表示」と「オフライン時の代替」にだけ使う(呼び出し側で毎回取り直す)
  } catch { return null; }
}
export async function cacheSet(value, key = CACHE_KEY) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(value, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
    db.close();
  } catch { /* キャッシュできなくても動作に支障はない */ }
}
