// -----------------------------------------------------------------------------
// The configuration (address list, interval, language) and what is kept under
// /data (the ADB key, the identified devices).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DEFAULT_CONFIG, normalizeConfig, parseHosts } from '../src/config.js';
import { hostText, hostsFromMdns, isDeviceAddress } from '../src/search.js';
import { Store } from '../src/store.js';
import { recordingLogger } from './helpers/world.js';

test('addresses: separators, ports, pasted URLs, duplicates, mistakes', () => {
  const { hosts, invalid } = parseHosts(
    ' 192.0.2.10, 192.0.2.11:5556;\nadb://192.0.2.12  shield.home, 192.0.2.10:5555, 300.1.1.1, 192.0.2, tv:99999 ',
  );
  assert.deepEqual(
    hosts.map((h) => h.address),
    ['192.0.2.10:5555', '192.0.2.11:5556', '192.0.2.12:5555', 'shield.home:5555'],
  );
  assert.deepEqual(invalid, ['300.1.1.1', '192.0.2', 'tv:99999']);
  assert.deepEqual(parseHosts(undefined), { hosts: [], invalid: [] });
});

test('mDNS results: IPv4 addresses, the port when not 5555, each address once', () => {
  // The shape the Gladys core returns for an mdns scan. Two devices both named
  // "Android.local" get each other's addresses: the union is kept.
  const results = [
    {
      name: 'adb-F0000000000A._adb._tcp.local',
      host: 'Android.local',
      addresses: ['192.0.2.10', 'fe80::1', '192.0.2.11'],
      port: 5555,
      txt: [],
    },
    {
      name: 'adb-F0000000000B._adb._tcp.local',
      host: 'Android.local',
      addresses: ['192.0.2.11', '192.0.2.10'],
      port: 5555,
      txt: [],
    },
    { name: 'adb-x._adb._tcp.local', host: 'box.local', addresses: ['192.0.2.12'], port: 5556 },
    { name: 'adb-y._adb._tcp.local', host: null, addresses: [], port: null, txt: [] },
    { name: 'adb-z._adb._tcp.local', host: 'bad.local', addresses: ['300.1.2.3'], port: 5555 },
    {
      name: 'adb-w._adb._tcp.local',
      host: 'odd.local',
      addresses: ['127.0.0.1', '0.0.0.0', '169.254.10.20', '224.0.0.251', '255.255.255.255'],
      port: 5555,
    },
  ];
  assert.deepEqual(hostsFromMdns(results).map(hostText), [
    '192.0.2.10',
    '192.0.2.11',
    '192.0.2.12:5556',
  ]);
  // The tests' fake devices listen on 127.0.0.1: the filter can be replaced.
  assert.deepEqual(hostsFromMdns(results, { keep: () => true }).map(hostText), [
    '192.0.2.10',
    '192.0.2.11',
    '192.0.2.12:5556',
    '127.0.0.1',
    '0.0.0.0',
    '169.254.10.20',
    '224.0.0.251',
    '255.255.255.255',
  ]);
  assert.deepEqual(hostsFromMdns(undefined), []);
  assert.deepEqual(hostsFromMdns([null, { addresses: 'x' }]), []);
});

test('device addresses: no 0.x, loopback, link-local, multicast, reserved or broadcast', () => {
  for (const ip of [
    '192.168.1.20',
    '10.0.0.2',
    '172.16.5.4',
    '100.64.0.1',
    '8.8.8.8',
    '223.255.255.254',
  ]) {
    assert.equal(isDeviceAddress(ip), true, ip);
  }
  for (const ip of [
    '0.0.0.0',
    '0.1.2.3',
    '127.0.0.1',
    '127.1.2.3',
    '169.254.1.1',
    '224.0.0.251',
    '239.255.255.250',
    '240.0.0.1',
    '255.255.255.255',
    '192.168.1.256',
    '192.168.1',
    'fe80::1',
    undefined,
  ]) {
    assert.equal(isDeviceAddress(ip), false, String(ip));
  }
});

test('normalization: defaults, bounds of the interval, unknown language', () => {
  const config = normalizeConfig();
  assert.deepEqual(config.hosts, []);
  assert.equal(config.pollInterval, DEFAULT_CONFIG.poll_interval);
  assert.equal(config.language, 'fr');
  assert.equal(normalizeConfig({ poll_interval: '2' }).pollInterval, 5);
  assert.equal(normalizeConfig({ poll_interval: 600 }).pollInterval, 60);
  assert.equal(normalizeConfig({ poll_interval: 'abc' }).pollInterval, 10);
  assert.equal(normalizeConfig({ language: 'it' }).language, 'fr');
  assert.equal(normalizeConfig({ language: 'es' }).language, 'es');
});

test('the ADB key is created once, kept private, and reused', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'gladys-androidtv-adb-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const lines = [];
  const first = new Store({ dir, logger: recordingLogger(lines) });
  await first.load();
  assert.match(first.privateKey, /BEGIN PRIVATE KEY/);
  const second = new Store({ dir, logger: recordingLogger(lines) });
  await second.load();
  assert.equal(second.privateKey, first.privateKey, 'the devices keep trusting Gladys');
  assert.ok(!lines.some((l) => l.text.includes('PRIVATE KEY')));
});

test('identified devices are saved, and an address moves to the device that has it now', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'gladys-androidtv-adb-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new Store({ dir, logger: recordingLogger() });
  await store.load();
  assert.equal(store.update('aaa111', { address: '192.0.2.10:5555', model: 'A' }), true);
  assert.equal(store.update('aaa111', { address: '192.0.2.10:5555', model: 'A' }), false);
  store.update('bbb222', { address: '192.0.2.10:5555', model: 'B' });
  assert.equal(store.get('aaa111').address, null);
  assert.equal(store.findByAddress('192.0.2.10:5555').uid, 'bbb222');
  await store.flush();
  const saved = JSON.parse(await readFile(join(dir, 'androidtv-adb.json'), 'utf8'));
  assert.equal(saved.devices.bbb222.model, 'B');

  const reloaded = new Store({ dir, logger: recordingLogger() });
  await reloaded.load();
  assert.equal(reloaded.findByAddress('192.0.2.10:5555').uid, 'bbb222');
});

test('a corrupted state file or a read-only /data are not fatal, and said once', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'gladys-androidtv-adb-'));
  t.after(async () => {
    await chmod(dir, 0o700);
    await rm(dir, { recursive: true, force: true });
  });
  await writeFile(join(dir, 'androidtv-adb.json'), '{not json');
  const lines = [];
  const store = new Store({ dir, logger: recordingLogger(lines) });
  await store.load();
  assert.deepEqual(store.devices, {});
  if (process.getuid?.() === 0) {
    return; // root writes anyway: the read-only case cannot be simulated
  }
  await chmod(dir, 0o500);
  store.update('aaa111', { address: '192.0.2.10:5555' });
  store.update('aaa111', { address: '192.0.2.11:5555' });
  await store.flush();
  assert.equal(lines.filter((l) => l.level === 'warn').length, 1);
});
