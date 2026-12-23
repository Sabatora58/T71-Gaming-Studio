// 実機での確認: 音量リミッター・ミュート・マイク・低音ブースト・クロスフィード・画面設定のコマンド。
// どれも「現在と同じ値」を書き直すだけなので、音や設定は変わらない。前後の状態が一致することを確かめる。
// 使い方: node tools/verify-device-audio.mjs   ※ server.py を起動しておくこと(T71_URL で接続先を変更可)
import { T71Device } from '../js/device.js';
import { BridgeTransport } from '../js/transport.js';
import { CMD, hex } from '../js/protocol.js';

const dev = new T71Device(new BridgeTransport(process.env.T71_URL ?? 'http://127.0.0.1:7171'));
dev.addEventListener('error', e => console.log('  device error:', e.detail.message));
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) failed++; };
const snkOnly = v => Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('snk_') || k.startsWith('micSnk_')));
const state = () => JSON.stringify({ vol: snkOnly(dev.status.vol), usr: hex(dev.eq.usr.presetBytes), lcd: dev.config.lcd, sys: dev.config.sys, usrCfg: dev.eq.usr.groupCfg });

await dev.connect();
await dev.refreshStatus();
const v = dev.status.vol, a = dev.status.aud, u = dev.status.usb;
console.log(`T71 v${dev.firmware} / USB ${dev.usbModeIndex === 1 ? '7.1ch' : '2.0ch系'} / 処理 ${dev.expectedChannels('usr')} 系統 / 再生 ${a.state} / fs ${a.fs}`);
console.log(`  入力チャンネル chBitmap=${a.chBitmap.toString(2).padStart(8, '0')}  rms=${JSON.stringify(Array.from(a.rms))}`);
console.log(`  音量 master ${v.snk_master_dB60 / 60} dB / limit ${v.snk_limit_dB60 / 60} dB / mute ${v.snk_masterMute} / chMute ${v.snk_chMuteMask} / lfeBoost ${v.snk_lfeBoost} / mode ${v.mode}`);
console.log(`  マイク activeMic=${u.activeMic}  snk ${v.micSnk_dB60 / 60} dB mute ${v.micSnk_mute} / src ${v.micSrc_dB60 / 60} dB mute ${v.micSrc_mute}`);
console.log(`  画面 明るさ ${dev.config.lcd.brightness} / 向き ${dev.config.lcd.rotateDegree} / ボタン明るさ ${dev.config.sys.btnBrightness}`);
console.log(`  クロスフィード 前 ${dev.eq.usr.preset.xfeedFront} / 後 ${dev.eq.usr.preset.xfeedBack} / USR EQ enable ${dev.eq.usr.groupCfg.enable}`);
const before = state();

try {
  const step = async (name, fn) => { await fn(); await dev.refreshStatus(); await dev.refreshConfig(); check(`${name}: 同じ値の書き直しで状態が変わらない`, state() === before); };
  await step('音量リミッター', () => dev.setVolumeLimit(v.snk_limit_dB60 / 60));
  await step('マスターミュート', () => dev.setMasterMute(!!v.snk_masterMute));
  await step('低音ブースト', () => dev.setBassBoost(v.snk_lfeBoost));
  await step('マイク音量', () => dev.setMicVolume(v.micSnk_dB60 / 60));
  await step('マイクミュート', () => dev.setMicMute(!!v.micSnk_mute));
  await step('画面の明るさ', () => dev.setByte(CMD.SetScreenBrightness, dev.config.lcd.brightness));
  await step('ボタンの明るさ', () => dev.setByte(CMD.SetButtonBrightness, dev.config.sys.btnBrightness));
  await step('画面の向き', () => dev.setScreenRotate(dev.config.lcd.rotateDegree));
  if (dev.eq.usr.groupCfg.enable) {
    await step('クロスフィード(前)', () => dev.setCrossfeed(0, dev.eq.usr.preset.xfeedFront));
    if (dev.eq.usr.preset.nCh === 5) await step('クロスフィード(後)', () => dev.setCrossfeed(1, dev.eq.usr.preset.xfeedBack));
  } else console.log('SKIP  クロスフィード(USR EQ が無効のため)');
} catch (e) { check('例外なし', false, e.message); }

await dev.refreshEq(); await dev.refreshStatus(); await dev.refreshConfig();
const after = state();
if (after !== before) {
  const x = JSON.parse(before), y = JSON.parse(after);
  for (const k of Object.keys(x)) if (JSON.stringify(x[k]) !== JSON.stringify(y[k])) console.log('  差分', k, JSON.stringify(x[k]).slice(0, 200), '->', JSON.stringify(y[k]).slice(0, 200));
}
check('終了時の状態が開始時と一致', after === before);
await dev.disconnect();
process.exit(failed ? 1 : 0);
