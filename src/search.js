// -----------------------------------------------------------------------------
// The "Search the network" action: the devices that announce network
// debugging over mDNS (DNS-SD service _adb._tcp, instance "adb-<serial>",
// port 5555), found by the Gladys core on behalf of the container (manifest
// `network_discovery`: a container on a bridge network never hears mDNS).
//
// Seen on a Freebox Player POP (Android 10): debugging on, it announces
// _adb._tcp next to _androidtvremote2._tcp and _googlecast._tcp. Not checked
// on other models yet: the typed addresses stay the fallback.
// -----------------------------------------------------------------------------

import { DEFAULT_PORT } from './adb/connection.js';
import { parseHosts } from './config.js';

/** The DNS-SD service type adbd announces when it listens on the network. */
export const ADB_SERVICE = '_adb._tcp';

/** How long the core listens for the answers (the core accepts 1 to 30 s). */
export const SEARCH_SECONDS = 5;

/** How long an announced address has to answer ADB before it is left out. */
export const PROBE_MS = 3000;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Whether an IPv4 address can be a device on the local network: not 0.x, not
 * loopback (127.x), not link-local (169.254.x), not multicast (224.x to
 * 239.x), not reserved or broadcast (240.x to 255.255.255.255).
 * @param {string} ip
 */
export function isDeviceAddress(ip) {
  if (typeof ip !== 'string' || !IPV4.test(ip)) {
    return false;
  }
  const [a, b, ...rest] = ip.split('.').map(Number);
  if ([a, b, ...rest].some((octet) => octet > 255)) {
    return false;
  }
  return a !== 0 && a !== 127 && !(a === 169 && b === 254) && a < 224;
}

/**
 * The addresses of the raw mDNS results of the core
 * ([{ name, host, addresses, port, txt }]), as typed in the configuration:
 * device IPv4 addresses only, the port only when it is not 5555, each
 * address once. The core resolves each announcement by its host name, and
 * many Android devices are called "Android.local": the list may hold devices
 * without network debugging (a Chromecast, a TV with debugging off). The hub
 * keeps only the addresses that answer ADB (answersAdb).
 * @param {unknown} results
 * @param {{ keep?: (ip: string) => boolean }} [options] which addresses to
 * keep (isDeviceAddress; the tests' fake devices listen on 127.0.0.1)
 * @returns {{ host: string, port: number, address: string }[]}
 */
export function hostsFromMdns(results, { keep = isDeviceAddress } = {}) {
  const texts = [];
  for (const result of Array.isArray(results) ? results : []) {
    const port = Number.isInteger(result?.port) ? result.port : DEFAULT_PORT;
    for (const ip of Array.isArray(result?.addresses) ? result.addresses : []) {
      if (typeof ip === 'string' && IPV4.test(ip) && keep(ip)) {
        texts.push(port === DEFAULT_PORT ? ip : `${ip}:${port}`);
      }
    }
  }
  return parseHosts(texts.join(', ')).hosts;
}

/** How a host is written in the configuration field. */
export function hostText({ host, port }) {
  return port === DEFAULT_PORT ? host : `${host}:${port}`;
}
