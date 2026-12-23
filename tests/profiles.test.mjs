import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as P from '../js/protocol.js';
import * as F from '../js/fps-profiles.js';
import * as PR from '../js/profiles.js';
import * as S from '../js/squig.js';
import { channelResponse, logGrid } from '../js/dsp.js';
import { T71Device } from '../js/device.js';
import { MockTransport } from '../js/mock.js';

const fx = n => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');

test('every title builds a valid, non-clipping preset for 2.0ch and 7.1ch', () => {
  const grid = logGrid();
  assert.ok(F.TITLES.length >= 10);
  for (const t of F.TITLES) {
    for (const [mode, nCh] of [['stereo', 1], ['surround', 5]]) {
      for (const k of [0.5, 1, 1.5]) {
        const p = F.buildTitlePreset(t.id, mode, k);
        assert.equal(p.channels.length, nCh, `${t.id} ${mode}`);
        const bytes = P.encodeEqPreset(p);
        assert.equal(bytes.length, P.eqPresetSize(nCh, 10));
        assert.deepEqual(P.decodeEqPreset(bytes).channels.map(c => c.preGain), p.channels.map(c => c.preGain));
        for (const c of p.channels) {
          assert.ok(Math.max(...channelResponse(c, grid)) <= 0.05, `${t.id} ${mode} x${k} clips`);
          assert.ok(c.preGain >= -24 && c.preGain <= 0);
        }
        PR.normalizePreset(p);
      }
    }
    const s = F.buildTitlePreset(t.id, 'surround');
    assert.ok(s.channels[2].preGain < s.channels[0].preGain, `${t.id}: LFE is lowered`);
    assert.ok(s.channels[2].bands.every(b => b.type === P.FILTER.Bypass));
    const zero = F.buildTitlePreset(t.id, 'stereo', 0);
    assert.ok(zero.channels[0].bands.every(b => b.gain === 0) && zero.channels[0].preGain === 0);
  }
  assert.equal(new Set(F.TITLES.map(t => t.id)).size, F.TITLES.length);
  // タイトルごとに中身が違うこと
  const sig = t => JSON.stringify(F.buildTitlePreset(t.id, 'stereo').channels);
  assert.equal(new Set(F.TITLES.map(sig)).size, F.TITLES.length);
});

test('7.1ch presets carry direction cues on front/back only, scaled by the spatial setting', () => {
  const grid = logGrid(20, 20000, 12);
  const at = f => grid.reduce((best, g, i) => (Math.abs(Math.log(g / f)) < Math.abs(Math.log(grid[best] / f)) ? i : best), 0);
  for (const t of F.TITLES) {
    const off = F.buildTitlePreset(t.id, 'surround', 1, 0), on = F.buildTitlePreset(t.id, 'surround', 1, 1), strong = F.buildTitlePreset(t.id, 'surround', 1, 2);
    const resp = (p, ch) => channelResponse(p.channels[ch], grid, { includePreGain: false });
    // 空間強調 0: フロント・バック・サイドは同じ音作り
    assert.deepEqual(off.channels[0].bands, off.channels[3].bands, t.id);
    assert.deepEqual(off.channels[0].bands, off.channels[4].bands, t.id);
    // 後ろ - 前 の差: 1.15 kHz と 12 kHz で持ち上がり、4 kHz で下がる
    const diff = p => resp(p, 3).map((v, i) => v - resp(p, 0)[i]);
    const d1 = diff(on), d2 = diff(strong);
    assert.ok(d1[at(1150)] > 2.5 && d1[at(12300)] > 1.8 && d1[at(4000)] < -2.5, `${t.id} ${d1[at(1150)].toFixed(1)} ${d1[at(12300)].toFixed(1)} ${d1[at(4000)].toFixed(1)}`);
    assert.ok(d2[at(1150)] > d1[at(1150)] * 1.7, `${t.id}: spatial 2 doubles the cue`);
    // サイドは方向補正なし(片側の耳だけに出るため)。バックは音量を少し上げる
    assert.deepEqual(on.channels[4].bands, off.channels[4].bands, t.id);
    assert.ok(on.channels[3].preGain > on.channels[0].preGain, `${t.id}: back level raised`);
    assert.ok(on.channels[0].bands.filter(b => b.type !== P.FILTER.Bypass).length <= 10);
  }
});

// 目標カーブは 5 kHz から抑えているが、フィルターの裾があるので、耳介の手がかり(第 1 ノッチ 6.5〜9 kHz)がある 6 kHz 以上で確かめる
test('2.0ch presets of HRTF titles leave the 6-12 kHz cue region within about 2 dB', () => {
  const grid = logGrid(6000, 12500, 24);
  for (const t of F.TITLES.filter(x => x.hrtf)) {
    const r = channelResponse(F.buildTitlePreset(t.id, 'stereo').channels[0], grid, { includePreGain: false });
    const span = Math.max(...r) - Math.min(...r);
    assert.ok(Math.max(...r.map(Math.abs)) <= 2.6 && span <= 3.2, `${t.id}: max ${Math.max(...r.map(Math.abs)).toFixed(1)} span ${span.toFixed(1)}`);
  }
  assert.ok(F.TITLES.filter(x => x.hrtf).length >= 6);
});

test('generated data records where every title profile comes from', () => {
  for (const t of F.TITLES) {
    assert.ok(['A', 'B', 'C'].includes(t.grade), t.id);
    assert.ok(t.summary && t.tip, t.id);
    if (t.id !== 'generic') assert.ok(t.basis.sourceCount >= 20 && t.basis.sources.every(s => /^https?:\/\//.test(s.url)), t.id);
  }
  const apex = F.titleById('apex');
  assert.equal(apex.grade, 'A');
  assert.ok(apex.basis.measured.recordings >= 50 && apex.basis.measured.minutes >= 300);
});

test('text EQ round trip and AutoEq-style input', () => {
  const p = F.buildTitlePreset('apex', 'surround');
  const back = PR.textToPreset(PR.presetToText(p, { title: 'Apex' }));
  assert.equal(back.nCh, 5);
  assert.deepEqual(back.channels.map(c => c.preGain), p.channels.map(c => c.preGain));
  assert.deepEqual(back.channels[3].bands.map(b => [b.type, b.freq, b.gain]), p.channels[3].bands.map(b => [b.type, b.freq, b.gain]));
  const autoeq = 'Preamp: -6.2 dB\nFilter 1: ON LSC Fc 105 Hz Gain 5.5 dB Q 0.70\nFilter 2: ON PK Fc 2500 Hz Gain -3,2 dB Q 1.41\nFilter 3: OFF PK Fc 9000 Hz Gain 2.0 dB Q 2.00\n';
  const a = PR.textToPreset(autoeq);
  assert.equal(a.nCh, 1);
  assert.deepEqual(a.channels[0].bands.slice(0, 3).map(b => [b.type, b.gain]), [[P.FILTER.LS, 5.5], [P.FILTER.Peak, -3.2], [P.FILTER.Bypass, 2]]);
  assert.equal(a.channels[0].bands.length, 10);
  // 公式ツールの L/R 形式(Channel 宣言つき)
  const lr = PR.textToPreset('TYPE: PEQ\r\n\r\nChannel: L\r\nPreamp: -1.0 dB \r\nFilter 1: ON PK Fc 100 Hz Gain 1.0 dB Q 1.000 \r\n\r\nChannel: R\r\nPreamp: -2.0 dB \r\nFilter 1: ON PK Fc 200 Hz Gain 2.0 dB Q 1.000 \r\n');
  assert.deepEqual(lr.channels.map(c => [c.preGain, c.bands[0].freq]), [[-1, 100], [-2, 200]]);
});

test('bad input is rejected with a message that names the problem', () => {
  assert.throws(() => PR.textToPreset('Preamp: 0 dB\nFilter 1: ON XX Fc 100 Hz Gain 1 dB Q 1'), /2 行目.*XX/s);
  assert.throws(() => PR.textToPreset('hello'), /1 行目/);
  assert.throws(() => PR.textToPreset('Preamp: -3 dB'), /フィルターが 1 つも/);
  assert.throws(() => PR.textToPreset('Filter 1: ON PK Fc 100 Hz Gain 99 dB Q 1'), /ゲイン/);
  assert.throws(() => PR.normalizeProfile({ format: 'x' }), /プロファイルではありません/);
  assert.throws(() => PR.normalizeProfile({ format: PR.PROFILE_FORMAT, version: 99 }), /新しい形式/);
  assert.throws(() => PR.parseImport('{bad json'), /JSON として読めません/);
  assert.throws(() => PR.parseImport('  '), /空/);
  const p = PR.makeProfile({ name: 'x', usr: { preset: P.flatPreset(1) } });
  assert.throws(() => PR.normalizeProfile({ ...p, channelVolumes: [0, 0, 0, 0, 0, 0, 0, 3] }), /チャンネル音量 8/);
  assert.throws(() => PR.normalizeProfile({ ...p, usr: { preset: P.flatPreset(3) } }), /1\(2\.0ch 用\)か 5/);
});

test('profile JSON survives export -> import, including a bundle', () => {
  const usr = { enable: true, headroom: -1.5, preset: F.buildTitlePreset('valorant', 'stereo') };
  const spk = { enable: true, headroom: 0, preset: P.flatPreset(2) };
  const prof = PR.makeProfile({ name: 'VALORANT × テスト機', usr, spk, channelVolumes: [0, 0, -2, 0, -1.5, -1.5, -0.5, -1], meta: { game: 'valorant' } });
  const [again] = PR.parseImport(JSON.stringify(prof));
  assert.deepEqual(again, prof);
  assert.equal(again.mode, 'stereo');
  const store = new Map();
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const lib = new PR.Library(storage);
  lib.add(prof); lib.add({ ...prof, name: '2 つ目' });
  const bundle = PR.parseImport(JSON.stringify(lib.exportBundle()));
  assert.deepEqual(bundle.map(b => b.name), ['2 つ目', 'VALORANT × テスト機']);
  const lib2 = new PR.Library(storage);
  assert.equal(lib2.items.length, 2);
  lib2.remove(lib2.items[0].id);
  assert.equal(lib2.items.length, 1);
});

test('applyProfile writes both EQ groups and refuses a mode mismatch', async () => {
  const dev = new T71Device(new MockTransport({ delay: 1 }));
  await dev.connect();
  const mono = P.flatPreset(1);
  mono.channels[0].bands[0] = { type: P.FILTER.Peak, freq: 3000, gain: -4, q: 2 };
  const prof = PR.makeProfile({ name: 't', usr: { preset: F.buildTitlePreset('cs2', 'stereo') }, spk: { preset: P.flatPreset(2) } });
  prof.spk.preset = PR.fitChannels(PR.normalizePreset(mono), 2);
  assert.deepEqual(await PR.applyProfile(dev, prof), ['USR EQ', 'SPK EQ']);
  assert.equal(dev.eq.spk.preset.channels[1].bands[0].gain, -4, 'mono correction copied to R');
  const want = F.buildTitlePreset('cs2', 'stereo').channels[0].bands.map(b => [b.type, b.freq, b.gain]);
  assert.deepEqual(dev.eq.usr.preset.channels[0].bands.map(b => [b.type, b.freq, b.gain]), want);
  const cap = PR.captureProfile(dev, 'capture');
  assert.deepEqual(cap.usr.preset.channels[0].bands.map(b => [b.type, b.freq, b.gain]), want);
  assert.equal(cap.channelVolumes.length, 8);
  const sur = PR.makeProfile({ name: 's', usr: { preset: F.buildTitlePreset('cs2', 'surround') } });
  await assert.rejects(PR.applyProfile(dev, sur), /7\.1ch 用ですが.*2\.0ch モード/s);
  await dev.disconnect();
});

test('squig.link parsers', () => {
  assert.deepEqual(S.parseOptedOut("let optedOut = [\n 'a',\n \"b\"\n];"), ['a', 'b']);
  const targets = S.parseTargets(fx('graphtool-config-sample.js'));
  assert.deepEqual(targets, ['Example Neutral', 'Harman IE 2019']);
  assert.equal(S.pickDefaultTarget(targets, 'IEMs'), 'Harman IE 2019');
  assert.equal(S.pickDefaultTarget(['A', 'B'], 'IEMs'), 'A');
  const db = { id: 'x/', base: 'https://x.squig.link/', name: 'X', type: 'IEMs', typeLabel: 'イヤホン' };
  const flat = S.flattenPhoneBook([
    { name: '_EQ', phones: [{ name: 'Sandbox', file: 'EQ sandbox' }] },
    { name: 'Brand', phones: [{ name: 'One', file: 'Brand One' }, { name: 'Two', file: ['Brand Two', 'Brand Two deep'], suffix: ['', '(deep)'] }, 'Plain'] },
  ], db);
  assert.deepEqual(flat.map(e => [e.brand, e.name, e.files.length]), [['Brand', 'One', 1], ['Brand', 'Two', 2], ['Brand', 'Plain', 1]]);
  assert.equal(S.searchIndex(flat, 'brand two').length, 1);
  assert.equal(S.searchIndex(flat, '').length, 0);
  assert.equal(S.siteBaseUrl({ urlType: 'labFolder', username: 'u' }), 'https://squig.link/lab/u');
  // 用途別のおすすめ: イヤホンはニュートラル系 / Harman / DF、ヘッドホンは傾き付き DF / Harman 2018 / DF
  assert.deepEqual(S.recommendTargets(['IEF Neutral 2023', 'Harman IE 2019v2', 'Diffuse Field', 'Harman In-Room Flat'], 'IEMs'),
    { fps: 'IEF Neutral 2023', media: 'Harman IE 2019v2', voice: 'Diffuse Field' });
  assert.deepEqual(S.recommendTargets(['Harman 2018', 'HPDC 10dB Tilt KEMAR DF', 'KEMAR DF (KB50xx)'], 'Headphones'),
    { fps: 'HPDC 10dB Tilt KEMAR DF', media: 'Harman 2018', voice: 'HPDC 10dB Tilt KEMAR DF' });
  assert.deepEqual(S.recommendTargets(['Harman 2018', 'Harman In-Room Flat'], 'Headphones'), { fps: 'Harman 2018', media: 'Harman 2018', voice: null });
  assert.deepEqual(S.recommendTargets(['Some Reviewer'], 'IEMs'), { fps: null, media: null, voice: null });
});

test('per-sound tuning moves the level inside that sound band, keeps the rest, and stays within 10 bands', async () => {
  const SB = await import('../js/sound-bands.js');
  const grid = logGrid(20, 20000, 24);
  const at = (resp, lo, hi) => { const v = resp.filter((_, i) => grid[i] >= lo && grid[i] <= hi); return v.reduce((a, b) => a + b, 0) / v.length; };
  for (const t of F.TITLES) {
    const bands = SB.soundBands(t.id);
    assert.deepEqual([...new Set(bands.map(b => b.kind))], SB.SOUND_KINDS.map(k => k.id), `${t.id}: every kind has a band`);
    for (const b of bands) assert.ok(b.from >= 20 && b.to <= 20000 && b.from < b.to, `${t.id}: ${b.kind} range`);
    for (const mode of ['stereo', 'surround']) {
      const base = F.buildTitlePreset(t.id, mode);
      const zero = F.buildTitlePreset(t.id, mode, 1, 1, { steps: 0, gun: 0 });
      assert.deepEqual(zero, base, `${t.id} ${mode}: zero tuning changes nothing`);
      // すべての種類を動かした最悪のケースでも、狙った合成特性との差が小さいこと
      const tune = { steps: 4, gun: -4, boom: -6, voice: 2, cue: 3 };
      const tuned = F.buildTitlePreset(t.id, mode, 1, 1, tune);
      const extras = SB.tuneFilters(t.id, tune);
      tuned.channels.forEach((ch, ci) => {
        assert.equal(ch.bands.length, 10);
        if (mode === 'surround' && ci === 2) return;       // LFE は低音のうなりだけ
        const want = channelResponse({ preGain: 0, bands: [...base.channels[ci].bands, ...extras] }, grid, { includePreGain: false });
        const got = channelResponse(ch, grid, { includePreGain: false });
        // レベル差(プリアンプに入る分)を除いた形の誤差
        const diff = got.map((v, i) => v - want[i]).filter((_, i) => grid[i] >= 30 && grid[i] <= 14000);
        const mean = diff.reduce((a, b) => a + b, 0) / diff.length;
        const rms = Math.sqrt(diff.reduce((a, v) => a + (v - mean) ** 2, 0) / diff.length);
        assert.ok(rms < 1.0, `${t.id} ${mode} ch${ci}: shape error ${rms.toFixed(2)} dB`);
        assert.ok(Math.max(...channelResponse(ch, grid)) <= 0.05, `${t.id} ${mode} ch${ci}: no clipping`);
      });
    }
    // 足音だけ上げると、足音の帯域が上がる
    const b0 = channelResponse(F.buildTitlePreset(t.id, 'stereo').channels[0], grid, { includePreGain: false });
    const b1 = channelResponse(F.buildTitlePreset(t.id, 'stereo', 1, 1, { steps: 4 }).channels[0], grid, { includePreGain: false });
    const step = bands.filter(b => b.kind === 'steps').at(-1);
    const d = b1.map((v, i) => v - b0[i]);
    assert.ok(at(d, step.from, step.to) > 1.5, `${t.id}: footstep band rises (${at(d, step.from, step.to).toFixed(2)} dB)`);
  }
});
