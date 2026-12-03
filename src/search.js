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

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * The addresses of the raw mDNS results of the core
 * ([{ name, host, addresses, port, txt }]), as typed in the configuration:
 * IPv4 only, the port only when it is not 5555, each address once. Devices
 * sharing a host name ("Android.local") get each other's addresses from the
 * core: the union is still the right list.
 * @param {unknown} results
 * @returns {{ host: string, port: number, address: string }[]}
 */
export function hostsFromMdns(results) {
  const texts = [];
  for (const result of Array.isArray(results) ? results : []) {
    const port = Number.isInteger(result?.port) ? result.port : DEFAULT_PORT;
    for (const ip of Array.isArray(result?.addresses) ? result.addresses : []) {
      if (typeof ip === 'string' && IPV4.test(ip)) {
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
