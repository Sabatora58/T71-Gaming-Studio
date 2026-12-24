<p align="center"><img src="assets/icon-256.png" width="96" alt=""></p>
<h1 align="center">T71 Gaming Studio</h1>
<p align="center">An unofficial configuration tool for the <b>Qudelix-T71</b> USB DAC/amp, built for competitive FPS players.<br>
<a href="README.ja.md">日本語</a></p>

![Home screen](docs/screenshots/home.png)

> **Unofficial.** This project is not affiliated with, endorsed by, or supported by Qudelix, Inc.
> "Qudelix" and "T71" are names of their respective owner and are used here only to say what the tool works with.
> It talks to the device with the same commands the official app uses, as observed from that app. Use it at your own risk.

## What it does

| Screen | |
|---|---|
| **Quick setup** | A step-by-step guide: connect → pick your headphones → pick the game and output mode (2.0ch / 7.1ch) → write. The previous state is backed up automatically, and the last page lists what to set in Windows and in the game. |
| **Home** | Live device status (USB mode, output jack, volume, battery), the name of the tuning currently loaded, which channels are receiving audio, profile switching (pick a game profile or a headphone profile saved on the device and the T71 switches to it) and EQ on/off. |
| **Game profiles** | Per-title tone profiles for 11 games (Apex Legends, VALORANT, CS2, Fortnite, Call of Duty, Rainbow Six Siege, Overwatch 2, PUBG, Escape from Tarkov, THE FINALS, Delta Force) plus a generic one, in 2.0ch and 7.1ch versions. The graph shows where footsteps, gunfire, explosions, voices and reload sounds sit for the selected game, and each of those can be raised or lowered on its own (±6 dB) in addition to the overall strength. Can be combined with your headphone correction. |
| **Headphone correction** | Pick your earphones or headphones from the [squig.link](https://squig.link/) measurement databases (about 23,000 entries), choose a target curve, and get an automatic 10-band correction for SPK EQ. |
| **Sound tuning** | Per-channel volumes for 7.1, bass boost, crossfeed, volume limiter, mute and microphone level. |
| **Equalizer** | Edit USR EQ (tone shaping) and SPK EQ (headphone correction), 10 bands each. Every write is read back from the device and compared. |
| **Profile manager** | Capture the current device settings, export / import profiles as files (own JSON format, or AutoEq-style `ParametricEQ.txt`). |
| **Device settings** | USB mode (2.0ch / 7.1ch / PS5 / Switch), DAC filter, gain, screen and button brightness, screen rotation. |

**Saving to the T71 itself:** the Game profiles, Headphone correction and Equalizer screens each have a "Save on T71" card. This is the only way the app puts an EQ on the device: pick a slot, give it a name, and one button writes the EQ (read back and compared) and stores it in that custom slot. Saved slots can be recalled with one click from Home, or from the T71's own buttons without a PC. When Quick setup combines a game profile with a headphone correction, the correction is also saved to an SPK EQ custom slot ; you can choose the slot and the name (the headphone's name by default).

**Updates:** on start the app checks the latest GitHub release and shows a notice in the lower left when a newer version exists. In the EXE, **Update** downloads the new EXE, swaps it in and restarts the app (the source is fixed to this repository's releases; size and SHA-256 are verified before the swap). The only thing sent to GitHub is the version query.

Languages: 日本語, English, 简体中文, 繁體中文, 한국어, Español, Français, Deutsch, Português (Brasil), Русский.

More screenshots: [quick setup](docs/screenshots/wizard.png) · [game profiles](docs/screenshots/fps-profiles.png) · [sound tuning](docs/screenshots/sound.png) · [equalizer](docs/screenshots/equalizer.png) · [device settings](docs/screenshots/device-settings.png)

## Web version (nothing to install)

Open **https://sabatora58.github.io/T71-Gaming-Studio/** in **Chrome or Edge** on a PC and click **Connect to T71**. The browser shows a list of devices; pick Qudelix-T71.

- It talks to the T71 directly through the browser's WebHID. Firefox, Safari and phones cannot connect (use the EXE below instead). iPhone and iPad browsers have no WebHID. Chrome 158 or later on Android does have WebHID, but on the one phone tested (Android 17) the T71 never appeared in the device list, so Android is not supported.
- You always get the latest version. Saved profiles live in that browser and are not shared with the EXE.
- The only thing missing is the button that opens the Windows sound settings.

## Download and run (EXE)

1. Download `T71GamingStudio.exe` from the [Releases](../../releases) page. No installation, and nothing else to install.
2. Connect the T71 by USB. Close the official Qudelix app tab if it is open (two apps changing settings at once will disagree).
3. Double-click `T71GamingStudio.exe`. The app opens in its own window. Click **Connect to T71**.

Closing the window quits the app. No device at hand? Click **Demo mode** to try every screen; nothing is written anywhere.

Notes

- Windows 10 / 11 only. The window is drawn by Microsoft Edge or Google Chrome (already present on Windows); if neither is found, the app opens in your default browser.
- The executable is not code-signed, so Windows SmartScreen may show a warning the first time ("More info" → "Run anyway"). You can also build it yourself (below) or run it from source.
- Everything runs locally. The app only goes online to read measurements from squig.link.
- Before changing a lot, use **Profile manager → Capture** to save your current settings so you can go back.

## About the FPS profiles

The numbers are generated, not hand-tuned, from material kept in this repository:

- **Published information** for each title (developer statements and patch notes, published EQ presets, frequency analyses): about 330 sources and 75 presets, in [`analysis/research/`](analysis/research).

- With ordinary headphones the T71 renders 7.1 by downmixing (USR EQ per channel group → downmix → SPK EQ), not with HRTF. The 7.1ch profiles therefore add small "directional band" cues (Blauert; So et al. 2011) to the front and back channel groups to help tell front from back. This is an extrapolation from research done with HRTF rendering and it varies between listeners; the **Spatial emphasis** slider turns it down or off.
- Games change with patches. The research is dated 2026-12-02.

Details (in Japanese): [docs/DEVELOPMENT.ja.md](docs/DEVELOPMENT.ja.md).

## Choosing a target for headphone correction

The headphone correction screen lists the target curves of the database your measurement comes from and points out which one suits each use. A rough guide:

| Use | Recommended target | Why |
|---|---|---|
| **FPS (competitive)** | A neutral target without a bass boost: IEF Neutral, JM-1 or DF with a tilt. For over-ear headphones, a tilted DF target or Harman 2018 | Explosions and ambient rumble are not exaggerated, so footsteps are less likely to be buried. Games with their own HRTF also expect a roughly diffuse-field headphone |
| **Music, movies and immersive games** | Harman (IE 2019 for earphones, 2018 for over-ear headphones) | Fuller bass and more impact, based on the response most listeners preferred. It works against hearing footsteps |
| **Calls, streaming and checking sound** | Diffuse field (DF) or a neutral target | An uncolored midrange, so voices come through clearly |

A target is a matter of preference; there is no single right answer. If the low end gets too thin after combining a neutral correction with an FPS profile, lower the profile's **Strength**.

## Run from source / build

Requirements: Windows, Python 3.10+ (standard library only at run time). Node.js 20+ is needed only for the tests and tools.

```
python server.py          # start the app (same as the exe)
node --test               # run the tests (no device or network needed)
build.bat                 # build dist\T71GamingStudio.exe (needs: pip install pyinstaller)
```

How it works: a small local server (`server.py`, bound to 127.0.0.1 only) serves the UI and relays HID reports between the page and the T71's vendor-defined HID interface. The protocol notes are in [`js/protocol.js`](js/protocol.js). Verified on firmware 1.5.9.

## Contributing

Bug reports with the firmware version and the communication log (Device settings → Communication log) are very welcome, especially from firmware versions other than 1.5.9. Translations live in [`js/locales/`](js/locales); the source strings are Japanese and `node --test` checks that every language is complete.

## Disclaimer

- This is an unofficial tool. It is **not affiliated with, endorsed by, or supported by Qudelix, Inc.** Please do not contact Qudelix about it.
- **Use it at your own risk.** The software is provided "as is", without warranty of any kind.
- To the extent permitted by law, the author accepts **no responsibility for any malfunction, damage or loss** arising from the use of this software, including problems with the T71, connected equipment, hearing, or data.

See the [license](LICENSE) for the full terms.

## License

[MIT](LICENSE). Measurement data from squig.link is not included in this repository; it is fetched at run time and belongs to the respective reviewers.
