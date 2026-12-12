# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

### Added

- **Search the network for devices and connect them**: Gladys looks for the devices announcing network debugging
  (mDNS `_adb._tcp`), adds to the configuration the addresses that answer ADB (checked without sending the key,
  so without a prompt; 0.x, loopback, link-local, multicast and broadcast addresses left out) and connects them.
  The message asks to reload the page before saving the configuration, which would otherwise remove them.
  Checked that a Freebox Player POP announces itself this way; the typed addresses stay the fallback.

### Changed

- The catalog description names the Freebox Player POP, so searching "freebox" or "pop" in the Gladys integrations finds this one (without the `keywords` field, which needs Gladys 5.3.0).

## [1.1.0] - 2026-12-08

### Added

- Readable names for Free TV, TF1+, M6+, RMC BFM Play, Okoo, TuneIn Radio and Radioplayer, and for packages
  seen on a Freebox Player POP (its home screen, the Freebox launcher of Disney+, the Android TV builds of Apple
  TV and Paramount+), in the **Application** list and in the scene action and trigger lists. An application
  installed under two packages (the home screen of a Freebox Player POP, which also holds Google's) shows once
  in the **Application** list.
- Documentation: a **Freebox Player POP** section (Free TV, its home screen, standby), and the POP named next
  to the NVIDIA SHIELD.

### Fixed

- **Connect the devices** shows its message in red, in the language of the user,
  when no address is typed or when a device could not be connected, instead of
  in green as a success.

## [1.0.1] - 2026-10-13

### Added

- Control of Android TV, Google TV, NVIDIA SHIELD, Android boxes and Amazon Fire
  TV over network ADB (port 5555), in plain JavaScript: no `adb` binary, no
  cloud. Devices are added by IP address and identified by their serial number.
- One device per TV or box: power (screen on or standby, wake and sleep), the
  application on screen with a readable name (choosing one opens it), the
  playback state, the volume when the device reports it, and the remote keys.
- The "Allow USB debugging?" prompt opens at the first connection, then through
  the _Connect the devices_ action, which also shows the key fingerprint.
- Scene triggers: _An application comes to the screen_ and _Playback starts,
  pauses or stops_.
- Scene actions: _Open an application on the TV_, _Press a remote key_ and
  _Open an address on the TV_. No free shell command, on purpose.
- Dashboard widget _ADB remote_: state, application, playback, volume and four
  keys of your choice.
- The integration reads its devices on its own timer (every 10 s while on,
  every minute in standby, connection closed in standby), and publishes only
  what changes.
- Texts in English, French, German and Spanish, and the documentation in the
  four languages.
- `scripts/probe.mjs`, to check what the integration reads on a real device.

[Unreleased]: https://github.com/guim31/gladys-androidtv-adb/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/guim31/gladys-androidtv-adb/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/guim31/gladys-androidtv-adb/releases/tag/v1.0.1
