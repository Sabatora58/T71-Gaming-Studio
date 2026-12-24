// T71 との通信路。どちらも「レポート ID を除いた本体」を送受信する同じ形をしている。
//  - BridgeTransport: 付属のローカルサーバー(server.py)経由。どのブラウザでも動く。
//  - WebHidTransport: Chrome / Edge の WebHID でブラウザから直接つなぐ。
import { hex, unhex } from './protocol.js';
import { $t } from './i18n.js';

const VENDOR_ID = 0x1fc9;                   // NXP(T71 のマイコン)
const USAGE_PAGE = 0xff00;
const REPORT_OUT = 2;

// server.py が返すエラーコード → 表示言語でのメッセージ
const BRIDGE_ERRORS = {
  not_found: () => $t('Qudelix-T71 が見つかりません。USB で接続されているか確認してください'),
  open_failed: d => $t('T71 を開けませんでした (Windows エラー {0})', [d]),
  not_connected: () => $t('T71 と接続されていません'),
  write_failed: d => $t('T71 への送信に失敗しました (Windows エラー {0})', [d]),
  forbidden: () => $t('この要求は許可されていません'),
};

export class BridgeTransport {
  constructor(base = '') {
    this.base = base;
    this.reportSize = 127;
    this.isOpen = false;
    this.onReport = () => {};
    this.onClose = () => {};
    this.abort = null;
  }

  async #post(path, body) {
    const res = await fetch(this.base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-T71-Studio': '1' }, body: JSON.stringify(body ?? {}),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(BRIDGE_ERRORS[json.code]?.(json.detail) ?? json.error ?? $t('ローカルサーバーがエラーを返しました ({0})', [res.status]));
    return json;
  }

  async open() {
    const info = await this.#post('/api/hid/open');
    this.reportSize = info.outputReportBytes - 1;
    this.product = info.product;
    await this.#listen();
    this.isOpen = true;
  }

  // Server-Sent Events を fetch で読む(Node でもブラウザでも同じコードで動く)
  async #listen() {
    this.abort?.abort();
    const abort = this.abort = new AbortController();
    const res = await fetch(this.base + '/api/hid/events', { headers: { 'X-T71-Studio': '1' }, signal: abort.signal });
    if (!res.ok || !res.body) throw new Error($t('ローカルサーバーの受信チャンネルを開けませんでした'));
    const reader = res.body.getReader(), dec = new TextDecoder();
    let ready;
    const opened = new Promise(r => { ready = r; });
    (async () => {
      let buf = '';
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data: '));
            buf = buf.slice(i + 2);
            if (!line) continue;
            const msg = JSON.parse(line.slice(6));
            if (msg.type === 'hello') ready();
            else if (msg.type === 'report') this.onReport(msg.id, unhex(msg.body));
            else if (msg.type === 'closed') { this.isOpen = false; this.onClose(msg.reason ?? 'device'); }
          }
        }
      } catch { /* 中断または通信断 */ }
      ready();
      if (!abort.signal.aborted && this.isOpen) { this.isOpen = false; this.onClose('server'); }
    })();
    await opened;
  }

  async send(body) { await this.#post('/api/hid/send', { id: REPORT_OUT, body: hex(body) }); }

  async close() {
    this.isOpen = false;
    this.abort?.abort();
    await this.#post('/api/hid/close').catch(() => {});
  }
}

export class WebHidTransport {
  constructor() {
    this.reportSize = 127;
    this.isOpen = false;
    this.device = null;
    this.onReport = () => {};
    this.onClose = () => {};
    this.onInput = e => this.onReport(e.reportId, new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
    this.onGone = e => { if (e.device === this.device) { this.isOpen = false; this.onClose('device'); } };
  }
  static get supported() { return typeof navigator !== 'undefined' && 'hid' in navigator; }

  static #vendorCollection(dev) { return dev.collections?.find(c => c.usagePage === USAGE_PAGE); }

  // requestNew=true のときだけブラウザの機器選択ダイアログを出す(ボタン操作の直後に呼ぶこと)
  async open({ requestNew = true } = {}) {
    if (!WebHidTransport.supported) throw new Error($t('このブラウザは WebHID に対応していません(Chrome か Edge を使ってください)'));
    const usable = d => d.vendorId === VENDOR_ID && WebHidTransport.#vendorCollection(d);
    let dev = (await navigator.hid.getDevices()).find(usable);
    if (!dev && requestNew) {
      // 絞り込みはメーカー ID だけにする。usagePage でも絞ると、HID の用途情報を返さない環境(Android など)で一覧に出なくなるおそれがある。
      // 1 台の機器に複数の HID インターフェースがあっても、ブラウザは 1 項目にまとめて全部を返すので、設定用のものを usable で選ぶ。
      const picked = await navigator.hid.requestDevice({ filters: [{ vendorId: VENDOR_ID }] });
      dev = picked.find(usable);
      if (!dev && picked.length) {
        // 選ばれたのに使えないときは、原因を調べられるよう実際に見えた内容を出す
        const hex4 = n => `0x${Number(n).toString(16).padStart(4, '0')}`;
        const seen = picked.map(d => `${d.productName || '?'} [${(d.collections ?? []).map(c => `${hex4(c.usagePage)}/${hex4(c.usage)}`).join(', ') || '-'}]`).join(' / ');
        throw new Error($t('T71 は選ばれましたが、設定用の通信口が見つかりません(検出: {0})', [seen]));
      }
      if (!dev) throw new Error($t('T71 が選択されませんでした。一覧に Qudelix-T71 が出ないときは、USB をつなぎ直してください。スマートフォンでは、本体設定の OTG 接続がオンになっているかも確認してください。'));
    }
    if (!dev) throw new Error($t('T71 が選択されませんでした'));
    if (!dev.opened) await dev.open();
    const out = WebHidTransport.#vendorCollection(dev).outputReports?.find(r => r.reportId === REPORT_OUT);
    const size = out?.items?.[0]?.reportCount;
    if (!size) throw new Error($t('T71 の送信用レポートが見つかりません'));
    this.reportSize = size;
    this.product = dev.productName;
    this.device = dev;
    dev.addEventListener('inputreport', this.onInput);
    navigator.hid.addEventListener('disconnect', this.onGone);
    this.isOpen = true;
  }

  async send(body) { await this.device.sendReport(REPORT_OUT, body); }

  async close() {
    this.isOpen = false;
    this.device?.removeEventListener('inputreport', this.onInput);
    navigator.hid?.removeEventListener('disconnect', this.onGone);
    await this.device?.close().catch(() => {});
    this.device = null;
  }
}
