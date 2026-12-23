import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/protocol.js';
import { T71Device } from '../js/device.js';
import { MockTransport } from '../js/mock.js';

async function connected() {
  const t = new MockTransport({ delay: 1 });
  const dev = new T71Device(t);
  await dev.connect();
  return { t, dev };
}
const peak = (freq, gain, q = 1.4) => ({ type: P.FILTER.Peak, freq, gain, q });

test('connect loads firmware, config, all status blocks and both EQ groups', async () => {
  const { dev } = await connected();
  assert.equal(dev.firmware, '1.5.9');
  assert.equal(dev.usbModeIndex, 0);
  for (const k of ['sys', 'batt', 'usb', 'aud', 'lcd', 'vol', 'playTime']) assert.ok(dev.status[k], k);
  for (const k of ['sys', 'batt', 'usb', 'aud', 'lcd', 'dac']) assert.ok(dev.config[k], k);
  assert.equal(dev.eq.usr.preset.nCh, 1);
  assert.equal(dev.eq.spk.preset.nCh, 2);
  await dev.disconnect();
});

test('applyEq writes config then chunks, and verifies by read-back', async () => {
  const { t, dev } = await connected();
  const preset = P.flatPreset(2);
  preset.channels[0].bands[0] = peak(3000, 4.5, 2);
  preset.channels[1].bands[3] = { type: P.FILTER.HS, freq: 9000, gain: -2.5, q: 0.7 };
  preset.channels[0].preGain = -4.7;
  t.sent.length = 0;
  await dev.applyEq('spk', preset, { enable: true });
  const cmds = t.sent.map(s => s.cmd);
  assert.deepEqual(cmds.slice(0, 3), [P.CMD.SetDevConfig, P.CMD.SetEqPreset, P.CMD.SetEqPreset]);
  assert.equal(dev.eq.spk.groupCfg.enable, 1);
  assert.equal(dev.eq.spk.groupCfg.presetIdx, 255);
  assert.equal(dev.eq.spk.preset.channels[0].bands[0].gain, 4.5);
  assert.equal(dev.eq.spk.preset.channels[0].preGain, -4.7);
  await dev.disconnect();
});

test('applyEq rejects a preset whose channel count does not match the USB mode', async () => {
  const { dev } = await connected();
  await assert.rejects(dev.applyEq('usr', P.flatPreset(5)), /5 チャンネル用/);
  await dev.disconnect();
});

test('read-back mismatch is reported as an error', async () => {
  const { t, dev } = await connected();
  const orig = t.send.bind(t);
  t.send = async body => {                               // 途中の 1 パケットを落とす
    const pkt = P.unframeReport(body);
    if (pkt.cmd === P.CMD.SetEqPreset && (pkt.data[1] & 15) === 1) return;
    return orig(body);
  };
  const preset = P.flatPreset(2);
  preset.channels[1].bands[9] = peak(8000, 3);
  await assert.rejects(dev.applyEq('spk', preset), /一致しません/);
  await dev.disconnect();
});

test('custom slot save / name / load round trip', async () => {
  const { dev } = await connected();
  const a = P.flatPreset(1); a.channels[0].bands[2] = peak(250, -3);
  await dev.applyEq('usr', a, { enable: true });
  await dev.savePreset('usr', 2, 'Apex 2.0ch');
  assert.equal(dev.eq.usr.names[2], 'Apex 2.0ch');
  await dev.applyEq('usr', P.flatPreset(1));
  assert.equal(dev.eq.usr.preset.channels[0].bands[2].type, P.FILTER.Bypass);
  await dev.loadPreset('usr', P.PRESET_INDEX.Custom1 + 2);
  assert.equal(dev.eq.usr.preset.channels[0].bands[2].gain, -3);
  await assert.rejects(dev.savePreset('usr', 10, 'x'), /範囲外/);
  await dev.disconnect();
});

test('channel volume is clamped to <= 0 dB and master is refused', async () => {
  const { t, dev } = await connected();
  t.sent.length = 0;
  await dev.applyChannelVolumes([-1.5, -1.5, -3, -6, 0, 0, 5, NaN]);
  const vols = t.sent.filter(s => s.cmd === P.CMD.SetVolume);
  assert.equal(vols.length, 7);
  assert.deepEqual([...vols[0].data], [1, 1, 0xff, 0xa6]);        // -1.5 dB * 60 = -90
  assert.deepEqual([...vols[6].data], [1, 7, 0, 0]);              // +5 dB は 0 に丸める
  assert.deepEqual(dev.status.vol.snk_ch_dB60.slice(0, 4), [-90, -90, -180, -360]);
  await assert.rejects(dev.setChannelVolume(0, -10), /範囲外/);
  await dev.disconnect();
});

test('USB mode switch disconnects, and after reconnect the USR EQ has 5 channels', async () => {
  const { t, dev } = await connected();
  let gone = false;
  dev.addEventListener('disconnected', () => { gone = true; });
  await dev.setUsbMode(1);
  await new Promise(r => setTimeout(r, 30));
  assert.ok(gone);
  assert.equal(dev.connected, false);
  await dev.connect();
  assert.equal(dev.usbModeIndex, 1);
  assert.equal(dev.expectedChannels('usr'), 5);
  await dev.applyEq('usr', P.flatPreset(5), { enable: true });
  await dev.disconnect();
});

test('requests time out with a clear message when the device is silent', async () => {
  const t = new MockTransport({ delay: 1 });
  t.send = async () => {};
  const dev = new T71Device(t);
  await assert.rejects(dev.connect(), /応答がありません/);
});

test('a preset name that first comes back empty is read again', async () => {
  const t = new MockTransport({ delay: 1 });
  const dev = new T71Device(t);
  await dev.connect();
  await dev.savePreset('usr', 0, 'My footsteps');
  await dev.disconnect();
  // 再接続直後の 1 回目だけ、名前の応答を空にする(実機の USB モード切り替え直後に観測した挙動)
  let dropped = 0;
  const dev2 = new T71Device(t);
  const deliver = t.onReport;
  t.onReport = (id, body) => {
    const pkt = P.unframeReport(body);
    if (pkt.cmd === P.CMD.RspEqPresetName && dropped === 0) { dropped++; return deliver(id, P.frameCommand(pkt.cmd, [pkt.data[0], pkt.data[1], 0])); }
    return deliver(id, body);
  };
  await dev2.connect();
  assert.equal(dropped, 1);
  assert.equal(dev2.eq.usr.names[0], 'My footsteps');
  await dev2.disconnect();
});

test('unchanged config / names from the device do not raise change events (so the UI is not redrawn while typing)', async () => {
  const { dev } = await connected();
  await dev.savePreset('usr', 1, 'My preset');
  const seen = [];
  dev.addEventListener('change', e => seen.push(e.detail.what));
  await dev.refreshConfig();
  await dev.refreshConfig();
  await dev.refreshNames();
  assert.deepEqual(seen.filter(w => w === 'config' || w === 'names'), []);
  await dev.setEqEnable('usr', false);                    // 本当に変わったときは知らせる
  assert.ok(seen.includes('config'));
  await dev.disconnect();
});

test('7.1ch USR EQ can be written while the unit is processing 2.0ch: lock temporarily, write, restore the lock', async () => {
  const { t, dev } = await connected();
  await dev.setUsbMode(1);                                 // USB モードを 7.1ch に
  await new Promise(r => setTimeout(r, 30));
  t.playing71 = false; t.syncProcessing();                 // 7.1ch の音声は流れていない・固定もオフ → 本体は 2.0ch 処理
  await dev.connect();
  assert.equal(dev.usbModeIndex, 1);
  assert.equal(dev.expectedChannels('usr'), 1, 'unit reports the 2.0ch USR EQ');
  assert.equal(dev.config.usb.chLock, 0);
  assert.ok(dev.canWriteUsr(5) && dev.canWriteUsr(1));
  const stereoBefore = P.hex(dev.eq.usr.presetBytes);
  t.sent.length = 0;
  const preset = P.flatPreset(5);
  preset.channels[3].bands[0] = { type: P.FILTER.Peak, freq: 1150, gain: 2.5, q: 1 };
  await dev.applyEq('usr', preset, { enable: true });
  const locks = t.sent.filter(s => s.cmd === P.CMD.SetUsbChLock).map(s => s.data[0]);
  assert.deepEqual(locks, [1, 0], 'lock on before writing, off again afterwards');
  assert.equal(dev.config.usb.chLock, 0);
  assert.equal(t.usrByMode[1].channels[3].bands[0].freq, 1150, '7.1ch preset stored in the unit');
  // 固定を戻したあと本体は 2.0ch 処理に戻り、2.0ch 用の EQ は手つかず
  await dev.refreshEq();
  assert.equal(dev.expectedChannels('usr'), 1);
  assert.equal(P.hex(dev.eq.usr.presetBytes), stereoBefore);
  await dev.disconnect();
});

test('a 7.1ch preset is refused when the USB mode itself is 2.0ch', async () => {
  const { dev } = await connected();
  assert.equal(dev.canWriteUsr(5), false);
  await assert.rejects(dev.applyEq('usr', P.flatPreset(5)), /5 チャンネル用/);
  await dev.disconnect();
});

test('volume limit, mute, mic and crossfeed commands use the official payloads and are clamped', async () => {
  const { t, dev } = await connected();
  t.sent.length = 0;
  await dev.setVolumeLimit(-6);
  await dev.setVolumeLimit(+10);                           // 上げる方向は 0 dB で頭打ち
  await dev.setMasterMute(true);
  await dev.setMicVolume(3.2);                             // 0.5 dB 刻みに丸める → 3.0
  await dev.setMicVolume(-99);
  await dev.setMicMute(true);
  const vols = t.sent.filter(s => s.cmd === P.CMD.SetVolume).map(s => [...s.data]);
  assert.deepEqual(vols, [[4, 0, 0xfe, 0x98], [4, 0, 0, 0], [8, 0, 1], [32, 0, 0, 180], [32, 0, 0xfd, 0x30], [64, 0, 1]]);
  assert.equal(dev.status.vol.snk_limit_dB60, 0);
  assert.equal(dev.status.vol.snk_masterMute, 1);
  assert.equal(dev.status.vol.micSnk_dB60, -720);
  assert.equal(dev.status.vol.micSnk_mute, 1);
  await dev.setEqEnable('usr', true);
  await dev.setCrossfeed(0, 22);
  assert.equal(dev.eq.usr.preset.xfeedFront, 22);
  await dev.setCrossfeed(0, 999);
  assert.equal(dev.eq.usr.preset.xfeedFront, 50);
  await assert.rejects(dev.setCrossfeed(2, 1), /範囲外/);
  await dev.setScreenRotate(180);
  assert.equal(dev.config.lcd.rotateDegree, 180);
  await dev.disconnect();
});

test('applyEq with save stores the written EQ in a custom slot while the temporary 7.1 lock is still held', async () => {
  const { t, dev } = await connected();
  await dev.setUsbMode(1);
  await new Promise(r => setTimeout(r, 30));
  t.playing71 = false; t.syncProcessing();
  await dev.connect();
  assert.equal(dev.usbModeIndex, 1);
  assert.equal(dev.expectedChannels('usr'), 1);            // 固定オフ・7.1ch の音声なし → 2.0ch 処理
  const preset = P.flatPreset(5);
  preset.channels[3].bands[0] = { ...preset.channels[3].bands[0], type: P.FILTER.Peak, gain: 2.5 };
  t.sent.length = 0;
  await dev.applyEq('usr', preset, { enable: true, save: { slot: 2, name: ' Apex 7.1 ' } });
  const order = t.sent.filter(s => [P.CMD.SetUsbChLock, P.CMD.SaveEqPreset, P.CMD.SetEqPresetName].includes(s.cmd)).map(s => s.cmd);
  assert.deepEqual(order, [P.CMD.SetUsbChLock, P.CMD.SaveEqPreset, P.CMD.SetEqPresetName, P.CMD.SetUsbChLock]);
  assert.equal(dev.config.usb.chLock, 0);                  // 固定は元に戻る
  await assert.rejects(dev.applyEq('spk', P.flatPreset(2), { save: { slot: 0, name: '  ' } }), /名前/);
  await assert.rejects(dev.applyEq('spk', P.flatPreset(2), { save: { slot: 99, name: 'x' } }), /範囲外/);
  await dev.disconnect();
});
