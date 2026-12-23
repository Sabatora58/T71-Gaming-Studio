// このファイルは tools/build-fps-profiles.mjs が生成します。手で編集しないでください。
// 生成日: 2026-12-23  /  根拠: analysis/research/*.json(公開情報)と analysis/*.json(録画の実測)
export const GRID_HZ = [20,22,25,28,32,36,40,45,50,57,63,71,80,90,101,113,127,143,160,180,202,226,254,285,320,359,403,453,508,570,640,718,806,905,1016,1140,1280,1437,1613,1810,2032,2281,2560,2874,3225,3620,4064,4561,5120,5747,6451,7241,8127,9123,10240,11494,12902,14482,16255,18246,20480];
export const SPATIAL_CUES = {"front":[{"type":5,"freq":400,"gain":1.5,"q":1.2},{"type":5,"freq":4100,"gain":1.5,"q":1},{"type":5,"freq":1150,"gain":-1,"q":1.2}],"back":[{"type":5,"freq":1150,"gain":2.5,"q":1},{"type":5,"freq":12300,"gain":2.5,"q":1.4},{"type":5,"freq":4000,"gain":-2,"q":1},{"type":5,"freq":350,"gain":-1,"q":1.2}],"side":[],"center":[{"type":3,"freq":150,"gain":-3,"q":0.7}]};
export const FPS_DATA = {
 "apex": {
  "stereo": [
   {
    "type": 5,
    "freq": 40,
    "gain": 1.3,
    "q": 0.87
   },
   {
    "type": 5,
    "freq": 103,
    "gain": -0.7,
    "q": 2
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -7,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 151,
    "gain": -3.1,
    "q": 1.24
   },
   {
    "type": 5,
    "freq": 215,
    "gain": 0.5,
    "q": 2
   },
   {
    "type": 5,
    "freq": 485,
    "gain": -1.4,
    "q": 1.11
   },
   {
    "type": 5,
    "freq": 2531,
    "gain": 1.4,
    "q": 0.52
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -1.6,
    "q": 0.7
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 39,
    "gain": 1.4,
    "q": 0.87
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -7.1,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 138,
    "gain": -3.2,
    "q": 1.27
   },
   {
    "type": 5,
    "freq": 491,
    "gain": -1.4,
    "q": 1.14
   },
   {
    "type": 5,
    "freq": 2531,
    "gain": 1.5,
    "q": 0.56
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -1.6,
    "q": 0.7
   }
  ],
  "levels": {
   "front": 0,
   "center": -1.5,
   "lfe": -8,
   "back": 1.5,
   "side": 0
  },
  "hrtf": false,
  "basis": {
   "grade": "A",
   "measured": {
    "recordings": 92,
    "minutes": 600.9,
    "labeling": "input-log",
    "analyzedAt": "2026-12-02"
   },
   "presetsUsed": 5,
   "presetsFound": 7,
   "sourceCount": 27,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Apex Legends Footstep EQ (ApexLegendsEQ.txt)",
     "url": "https://dovesonic.com/static/presets/ApexLegendsEQ.txt",
     "reliability": "medium"
    },
    {
     "name": "Apex footstep EQ (Equalizer APO + Peace, 13-band graphic)",
     "url": "https://note.com/aperun39/n/nc0b8dea91156",
     "reliability": "low"
    },
    {
     "name": "Best EQ Settings for Apex Legends Footsteps (10-band table)",
     "url": "https://evezone.evetech.co.za/performance-pulse/best-eq-settings-apex-footsteps/",
     "reliability": "low"
    },
    {
     "name": "General FPS preset + Apex tweak",
     "url": "https://www.ragequitters.in/blog/best-eq-settings-gaming-headset",
     "reliability": "low"
    },
    {
     "name": "Generic footstep recipe (all games incl. Apex)",
     "url": "https://blog.fifinedesign.com/learn/how-to-hear-footsteps-audio-better/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://www.ea.com/games/apex-legends/news/showdown-audio-update",
     "what": "Respawn audio dev blog 2025-10-21: Focused mix, threat system, multiband sidechain compres",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/news/amped-patch-notes",
     "what": "Season 27 patch notes (2025-11-03) confirming the audio features shipped",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/apex-legends/news/prodigy-patch-notes",
     "what": "Season 25 patch notes (2025-05-05): dropped-footstep monitoring, occlusion fix, per-legend",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/news/breach-patch-notes",
     "what": "Season 28 patch notes (2026-02-09): granular dialogue options, split bullet-impact audio",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/apex-legends/news/breach-game-updates",
     "what": "Season 28 preview (2026-02-03): new audio customization options",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/apex-legends/news/aftershock-event",
     "what": "Midseason patch notes 2026-03-23: enemy footsteps outside FOV louder (more so behind), con",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/news/overclocked-patch-notes",
     "what": "Season 29 patch notes (2026-05-04): audio fixes only, no footstep changes",
     "type": "official"
    },
    {
     "url": "https://www.ea.com/games/apex-legends/apex-legends/news/overclocked-midseason-patch-notes",
     "what": "2026-06-22 midseason notes: Deathbox respawn sound louder/farther",
     "type": "official"
    }
   ]
  },
  "target": [
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -5.9,
   -5.6,
   -5.3,
   -4.9,
   -4.6,
   -3.4,
   -2.4,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.6,
   -1.6,
   -1.6,
   -1.4,
   -1.1,
   -0.7,
   -0.4,
   0,
   0.2,
   0.5,
   0.6,
   0.7,
   0.9,
   1,
   1.2,
   1.3,
   1.3,
   1.2,
   1.1,
   0.9,
   0.9,
   0.9,
   0.8,
   0.6,
   0.3,
   0,
   -0.3,
   -0.6,
   -0.8,
   -1,
   -1.2,
   -1.3,
   -1.3,
   -1.4,
   -1.4
  ]
 },
 "valorant": {
  "stereo": [
   {
    "type": 5,
    "freq": 30,
    "gain": 0.9,
    "q": 1.4
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -3.9,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 355,
    "gain": -1.3,
    "q": 0.74
   },
   {
    "type": 5,
    "freq": 3770,
    "gain": 2.3,
    "q": 0.74
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -0.5,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 13291,
    "gain": -0.8,
    "q": 1.07
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 32,
    "gain": 0.8,
    "q": 2
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -3.8,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 353,
    "gain": -1.3,
    "q": 0.72
   },
   {
    "type": 5,
    "freq": 3770,
    "gain": 2.3,
    "q": 0.74
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -0.5,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 13062,
    "gain": -0.8,
    "q": 1.12
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -6,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "B",
   "measured": null,
   "presetsUsed": 9,
   "presetsFound": 13,
   "sourceCount": 33,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Valorant footsteps preset",
     "url": "https://dovesonic.com/guides/valorant-audio-settings-eq-guide",
     "reliability": "medium"
    },
    {
     "name": "eqloadout 'Footsteps' - VALORANT (eql-valorant-footsteps.txt",
     "url": "https://raw.githubusercontent.com/luanfernandes/eqloadout/HEAD/presets/eql-valorant-footsteps.txt",
     "reliability": "low"
    },
    {
     "name": "FootStep-EQ 'Valorant - Spatial Clarity'",
     "url": "https://raw.githubusercontent.com/santiniss/FootStep-EQ/HEAD/src/StrikeEQ/Services/PresetLibrary.cs",
     "reliability": "low"
    },
    {
     "name": "'Valorant gameplay sounds' GraphicEQ (HyperX Cloud III confi",
     "url": "https://gist.github.com/xardit/334b48aa5c67461085d4460aa9463edd",
     "reliability": "low"
    },
    {
     "name": "Preset 3 'FPS gaming, footstep clarity' (Apex, Valorant, CS2",
     "url": "https://equalizerapoguide.com/",
     "reliability": "medium"
    },
    {
     "name": "Generic FPS values 'for Valorant and CS2' (Peace GUI)",
     "url": "https://joltfly.com/best-eq-settings-for-footsteps-dominate-competitive-games",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-2-06",
     "what": "Patch 2.06 notes (2021-03-30): HRTF toggle added; only footsteps, reloads, DM respawns in ",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/game-updates/ask-valorant-6/",
     "what": "Ask VALORANT #6 (2020-08-27): flat footstep attenuation by design, stereo mix, 7.1 headset",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/dev/ask-valorant-apr-12/",
     "what": "Ask VALORANT 2021-04-12: HRTF does not change attenuation or occlusion",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-7-07/",
     "what": "Patch 7.07 notes (2023-10-03): only stereo and mono supported, surround output bug removed",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/game-updates/valorant-patch-notes-8-0/",
     "what": "Patch 8.0 notes (2024-01-09): Speaker Configuration (Stereo/Auto-Detect/Mono), third-party",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/dev/end-of-year-foundations-team",
     "what": "Foundations team post (2020-12-12): names Unreal and Wwise as core tech",
     "type": "official"
    },
    {
     "url": "https://playvalorant.com/en-us/news/dev/end-of-year-audio-discipline/",
     "what": "Audio Discipline year-end post (2020-12-17): opened, contains no technical audio data",
     "type": "official"
    },
    {
     "url": "https://steelseries.com/blog/best-audio-settings-fortnite-valorant-and-csgo-781",
     "what": "SteelSeries blog (2022-05-23): describes Sonar Valorant (babybay) and CS:GO (Twistzz) pres",
     "type": "official"
    }
   ]
  },
  "target": [
   -3.3,
   -3.3,
   -3.2,
   -3.2,
   -3.3,
   -3.4,
   -3.6,
   -3.8,
   -3.9,
   -4,
   -3.9,
   -3.8,
   -3.6,
   -2.8,
   -2.1,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.4,
   -1.2,
   -1,
   -0.9,
   -0.7,
   -0.6,
   -0.5,
   -0.4,
   -0.3,
   -0.1,
   0.1,
   0.4,
   0.6,
   0.9,
   1.1,
   1.3,
   1.5,
   1.7,
   1.8,
   1.9,
   1.8,
   1.6,
   1.2,
   0.8,
   0.4,
   0,
   -0.4,
   -0.7,
   -1,
   -1.2,
   -1.3,
   -1.4,
   -1.5,
   -1.5
  ]
 },
 "cs2": {
  "stereo": [
   {
    "type": 5,
    "freq": 31,
    "gain": 1.8,
    "q": 1.4
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -4.2,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 250,
    "gain": -3,
    "q": 0.69
   },
   {
    "type": 5,
    "freq": 1585,
    "gain": 0.6,
    "q": 1.25
   },
   {
    "type": 5,
    "freq": 3925,
    "gain": 3.5,
    "q": 0.89
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 1,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 13839,
    "gain": -1.1,
    "q": 1.05
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 33,
    "gain": 1.7,
    "q": 1.62
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -4.2,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 250,
    "gain": -3.1,
    "q": 0.76
   },
   {
    "type": 5,
    "freq": 3903,
    "gain": 3.7,
    "q": 0.77
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 1,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 12912,
    "gain": -1.2,
    "q": 0.98
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -6,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "B",
   "measured": null,
   "presetsUsed": 5,
   "presetsFound": 13,
   "sourceCount": 28,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "eqloadout 'Footsteps' - Counter-Strike 2 (eql-cs2-footsteps.",
     "url": "https://raw.githubusercontent.com/luanfernandes/eqloadout/HEAD/presets/eql-cs2-footsteps.txt",
     "reliability": "low"
    },
    {
     "name": "FootStep-EQ 'CS2 - Precision Footsteps'",
     "url": "https://raw.githubusercontent.com/santiniss/FootStep-EQ/HEAD/src/StrikeEQ/Services/PresetLibrary.cs",
     "reliability": "low"
    },
    {
     "name": "Preset 3 'FPS gaming, footstep clarity' (Apex, Valorant, CS2",
     "url": "https://equalizerapoguide.com/",
     "reliability": "medium"
    },
    {
     "name": "Equalizer APO + Peace starting preset (any game)",
     "url": "https://gear-rank.com/guides/cs2-valorant-audio-settings-footsteps-guide",
     "reliability": "low"
    },
    {
     "name": "'Footstep Focus EQ Profile' (generic)",
     "url": "https://centerpointgaming.com/best-eq-settings-footsteps.html",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=730&count=400&maxlength=0&format=json",
     "what": "Official CS2 release notes 2023-03 to 2026-11 via Steam news API (all SOUND/AUDIO sections",
     "type": "official"
    },
    {
     "url": "https://patched.gg/games/counter-strike-2/counter-strike-2-update-2026-04-01",
     "what": "patched.gg mirror of the 2026-04-01 release notes (audio items)",
     "type": "official"
    },
    {
     "url": "https://steelseries.com/blog/best-audio-settings-fortnite-valorant-and-csgo-781",
     "what": "SteelSeries blog (2022-05-23): Sonar CS:GO preset by Twistzz described qualitatively",
     "type": "official"
    },
    {
     "url": "https://csdb.gg/guides/audio-guide/",
     "what": "csdb.gg CS2 audio guide (reviewed 2026-07-13): Steam Audio always on, settings, frequency ",
     "type": "guide"
    },
    {
     "url": "https://esports-rambles.squarespace.com/blog/cs2-audio-settings",
     "what": "Esports Rambles: CS2 audio settings explained with console commands (snd_headphone_eq, snd",
     "type": "guide"
    },
    {
     "url": "https://prosettings.net/guides/cs2-options",
     "what": "prosettings.net CS2 options guide (mod. 2026-09-25): audio table and reasoning",
     "type": "guide"
    },
    {
     "url": "https://esportfire.com/article/the-best-cs2-audio-settings",
     "what": "esportfire: audio settings of 60+ pros (EQ/isolation/perspective stats), research by @Thou",
     "type": "measurement"
    },
    {
     "url": "https://x.com/ThourCS2/status/1900176742415032651",
     "what": "Thour's X post comparing EQ profiles on footstep audio (waveform/spectrogram) - NOT OPENED",
     "type": "measurement"
    }
   ]
  },
  "target": [
   -2.7,
   -2.7,
   -2.7,
   -2.8,
   -2.9,
   -3.1,
   -3.4,
   -3.8,
   -4.1,
   -4.3,
   -4.3,
   -4.2,
   -4,
   -3.7,
   -3.4,
   -3.2,
   -3.1,
   -3.1,
   -3.1,
   -3.3,
   -3.5,
   -3.6,
   -3.5,
   -3.3,
   -3,
   -2.6,
   -2.3,
   -1.9,
   -1.6,
   -1.4,
   -1.2,
   -1,
   -0.7,
   -0.5,
   -0.2,
   0.1,
   0.4,
   0.6,
   0.8,
   1,
   1.3,
   1.5,
   1.9,
   2.4,
   2.8,
   3.2,
   3.3,
   3.1,
   2.7,
   2.3,
   1.9,
   1.1,
   0.5,
   0,
   0,
   0,
   -0.1,
   -0.3,
   -0.4,
   -0.5,
   -0.6
  ]
 },
 "fortnite": {
  "stereo": [
   {
    "type": 3,
    "freq": 105,
    "gain": -1.2,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 189,
    "gain": -1.3,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 2824,
    "gain": 0.9,
    "q": 0.7
   }
  ],
  "surroundBase": [
   {
    "type": 3,
    "freq": 105,
    "gain": -1.2,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 189,
    "gain": -1.3,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 2824,
    "gain": 0.9,
    "q": 0.7
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -6,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 4,
   "presetsFound": 5,
   "sourceCount": 31,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Fortnite Starter EQ (FortniteStarterEQ.txt)",
     "url": "https://dovesonic.com/guides/fortnite-audio-settings-eq-guide",
     "reliability": "low"
    },
    {
     "name": "Balanced Footstep Enhancement Profile (GENERIC, not Fortnite",
     "url": "https://walkthroughs.games/blog/best-eq-settings-for-gaming-hear-footsteps-fast",
     "reliability": "low"
    },
    {
     "name": "Aggressive Competitive Profile (GENERIC, not Fortnite-specif",
     "url": "https://walkthroughs.games/blog/best-eq-settings-for-gaming-hear-footsteps-fast",
     "reliability": "low"
    },
    {
     "name": "Peace GUI starting profile (GENERIC, not Fortnite-specific)",
     "url": "https://joltfly.com/best-eq-settings-for-footsteps-dominate-competitive-games",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://store.epicgames.com/news/fortnite-on-pc-best-settings-for-competitive-play-in-2026",
     "what": "Epic's own competitive settings article (2026-05-01): 3D Headphones On, Visualize Sound Ef",
     "type": "official"
    },
    {
     "url": "https://www.fortnite.com/news/can-you-hear-me-walking-spatial-audio-updates?lang=en-US",
     "what": "Epic spatial audio plan (2018-09-21): more HF content in footsteps, above/below contrast, ",
     "type": "official"
    },
    {
     "url": "https://www.fortnite.com/patch-notes/v6-00?lang=en-US",
     "what": "v6.00 patch notes (2018-09-27): pitch/echo elevation processing of footsteps, glider audio",
     "type": "official"
    },
    {
     "url": "https://www.fortnite.com/patch-notes/v8-00?lang=en-US",
     "what": "v8.00 patch notes (2019-02-27): above/below footstep improvements, other cue changes",
     "type": "official"
    },
    {
     "url": "https://www.fortnite.com/patch-notes/v9-10?lang=en-US",
     "what": "v9.10 patch notes (2019-05-22): occluded footsteps/landing louder, pickaxe spatialization,",
     "type": "official"
    },
    {
     "url": "https://www.epicgames.com/help/c-202300000001636/c-202300000001719/how-do-i-enable-3d-headphones-in-fortnite-on-my-playstation-5-a202300000017341",
     "what": "Epic help: 3D Headphones on PS5 requires system 3D Audio",
     "type": "official"
    },
    {
     "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/spatialization-overview-in-unreal-engine",
     "what": "Unreal docs: panning vs binaural (HRTF) spatialization, binaural only suits headphones",
     "type": "official"
    },
    {
     "url": "https://dev.epicgames.com/documentation/en-us/unreal-engine/audio-engine-overview-in-unreal-engine",
     "what": "Unreal docs: panner supports stereo/5.1/7.1, HRTF via spatialization plugins",
     "type": "official"
    }
   ]
  },
  "target": [
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.5,
   -1.6,
   -1.7,
   -1.7,
   -1.8,
   -1.8,
   -1.7,
   -1.6,
   -1.5,
   -1.4,
   -1.4,
   -1.3,
   -1.1,
   -1,
   -0.9,
   -0.8,
   -0.8,
   -0.8,
   -0.8,
   -0.8,
   -0.7,
   -0.5,
   -0.3,
   -0.1,
   0.1,
   0.2,
   0.3,
   0.3,
   0.4,
   0.6,
   0.7,
   0.8,
   0.8,
   0.8,
   0.8,
   0.7,
   0.6,
   0.6,
   0.5,
   0.4,
   0.2,
   0.2,
   0.1,
   0,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1
  ]
 },
 "cod": {
  "stereo": [
   {
    "type": 5,
    "freq": 42,
    "gain": -1.4,
    "q": 1.19
   },
   {
    "type": 5,
    "freq": 93,
    "gain": 0.7,
    "q": 1.35
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -4.6,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 158,
    "gain": 2.1,
    "q": 0.88
   },
   {
    "type": 5,
    "freq": 240,
    "gain": 0.6,
    "q": 1.37
   },
   {
    "type": 5,
    "freq": 432,
    "gain": -0.9,
    "q": 1.4
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -1.1,
    "q": 0.7
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 42,
    "gain": -1.5,
    "q": 1.25
   },
   {
    "type": 5,
    "freq": 93,
    "gain": 0.9,
    "q": 1.84
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -4.5,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 170,
    "gain": 2.5,
    "q": 0.93
   },
   {
    "type": 5,
    "freq": 453,
    "gain": -1,
    "q": 1.93
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -1.1,
    "q": 0.7
   }
  ],
  "levels": {
   "front": 0,
   "center": -1.5,
   "lfe": -10,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 4,
   "presetsFound": 7,
   "sourceCount": 43,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Warzone Footstep EQ (WarzoneEQ.txt)",
     "url": "https://dovesonic.com/static/presets/WarzoneEQ.txt",
     "reliability": "medium"
    },
    {
     "name": "Modern Warfare 4 Footstep EQ (ModernWarfare4EQ.txt)",
     "url": "https://dovesonic.com/static/presets/ModernWarfare4EQ.txt",
     "reliability": "medium"
    },
    {
     "name": "Peace GUI 'Competitive Steps' (general FPS starting point)",
     "url": "https://joltfly.com/best-eq-settings-for-footsteps-dominate-competitive-games/",
     "reliability": "low"
    },
    {
     "name": "Generic footstep recipe (all games incl. Warzone)",
     "url": "https://blog.fifinedesign.com/learn/how-to-hear-footsteps-audio-better/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://www.callofduty.com/blog/2024/10/call-of-duty-black-ops-6-dynamic-soundscape-audio-intel",
     "what": "Official Treyarch audio blog 2024-10-14: Project Acoustics, live-mix priority system, Enha",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/patchnotes/2026/11/call-of-duty-mw4-warzone-season-1-patch-notes",
     "what": "Official Warzone Season 1 (MW4 era) notes: Zodiac footstep/occlusion improvement (2026-11-",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/patchnotes/2026/11/call-of-duty-modern-warfare-4-season-1-patch-notes",
     "what": "Official MW4 Season 1 notes: audio fixes (gunfire near walls, Audio Mix description bug), ",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/patchnotes/2026/07/call-of-duty-bo7-warzone-season-05-patch-notes",
     "what": "Official Warzone Season 05 (BO7 era, 2026-07) notes: Supply Drone audio reduced, misc audi",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/patchnotes/2026/04/call-of-duty-bo7-warzone-season-03-patch-notes",
     "what": "Official Warzone Season 03 (2026-04) notes: audio bug fixes only",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/patchnotes/2026/06/call-of-duty-bo7-warzone-season-04-patch-notes",
     "what": "Official Warzone Season 04 (2026-06) notes: no audio/footstep entries found",
     "type": "official"
    },
    {
     "url": "https://www.callofduty.com/blog/2025/11/call-of-duty-black-ops-7-accessibility-features-settings",
     "what": "Official BO7 accessibility blog: Reduce Tinnitus Sound, Asymmetrical Hearing Compensation,",
     "type": "official"
    },
    {
     "url": "https://embody.co/blogs/gaming/decoding-enhanced-headphones-mode",
     "what": "Embody 2024-10-24: how EHM/HRTF works in-engine vs post-mix spatializers; Universal vs Per",
     "type": "official"
    }
   ]
  },
  "target": [
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -6,
   -5.9,
   -5.7,
   -5.2,
   -4.5,
   -3.6,
   -2.7,
   -1.9,
   -1.1,
   -0.4,
   0.2,
   0.7,
   1.1,
   1.4,
   1.4,
   1.3,
   0.9,
   0.5,
   0,
   -0.5,
   -0.8,
   -1,
   -1,
   -1,
   -0.8,
   -0.6,
   -0.3,
   -0.1,
   -0.1,
   -0.2,
   -0.4,
   -0.6,
   -0.8,
   -0.8,
   -0.6,
   -0.4,
   -0.2,
   -0.1,
   -0.1,
   -0.2,
   -0.2,
   -0.1,
   -0.1,
   -0.1,
   -0.3,
   -0.6,
   -0.9,
   -1.1,
   -1.3,
   -1.4,
   -1.4,
   -1.4,
   -1.4,
   -1.4,
   -1.4
  ]
 },
 "r6": {
  "stereo": [
   {
    "type": 5,
    "freq": 43,
    "gain": -1.1,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 122,
    "gain": 0.7,
    "q": 1.4
   },
   {
    "type": 5,
    "freq": 167,
    "gain": 2.2,
    "q": 0.96
   },
   {
    "type": 5,
    "freq": 2067,
    "gain": -0.6,
    "q": 1.02
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -0.6,
    "q": 0.7
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 43,
    "gain": -1.1,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 122,
    "gain": 0.7,
    "q": 1.4
   },
   {
    "type": 5,
    "freq": 167,
    "gain": 2.2,
    "q": 0.96
   },
   {
    "type": 5,
    "freq": 2067,
    "gain": -0.6,
    "q": 1.02
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": -0.6,
    "q": 0.7
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -5,
   "back": 1.5,
   "side": 0
  },
  "hrtf": false,
  "basis": {
   "grade": "B",
   "measured": null,
   "presetsUsed": 6,
   "presetsFound": 8,
   "sourceCount": 36,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "DoveSonic Siege preset (Windows)",
     "url": "https://dovesonic.com/guides/rainbow-six-siege-audio-settings-eq-guide",
     "reliability": "medium"
    },
    {
     "name": "WASD Life R6 footstep EQ (2026)",
     "url": "https://wasdlife.com/gaming/rainbow-six/best-r6-audio-settings/",
     "reliability": "low"
    },
    {
     "name": "Gaming Tech Zone – Rainbow Six Siege starting point",
     "url": "https://www.gamingtechzone.com/best-equalizer-settings-for-games/",
     "reliability": "low"
    },
    {
     "name": "Steam user 10-band footstep EQ (2019)",
     "url": "https://steamcommunity.com/app/359550/discussions/0/1634166237654286859",
     "reliability": "low"
    },
    {
     "name": "Settings Base – R6 equalizer guidance (2021)",
     "url": "https://settingsbase.com/rainbow-six-siege-equalizer-settings/",
     "reliability": "low"
    },
    {
     "name": "GameVoyages generic footstep EQ (lists R6 Siege as 1-5 kHz)",
     "url": "https://gamevoyages.com/what-frequencies-correspond-to-footsteps/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/HyDyYTuRkWtyYQ3WDFeEL/rainbow-six-siege-status-report",
     "what": "Ubisoft status report 2020-06-11: how propagation works, known sound bugs, rebuild plan",
     "type": "official"
    },
    {
     "url": "https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/roadmap",
     "what": "Ubisoft roadmap: Siege X Audio Overhaul released 2025-06-10 (reverb + propagation rework)",
     "type": "official"
    },
    {
     "url": "https://gamedeveloper.com/design/game-design-deep-dive-dynamic-audio-in-destructible-levels-in-i-rainbow-six-siege-i-",
     "what": "2017-01-18 deep dive with Audio Director L.P. Dion: propagation nodes, obstruction vs occl",
     "type": "official"
    },
    {
     "url": "https://gamewave.fr/rainbow-six-siege/le-son-dans-rainbow-six-siege/",
     "what": "2015-11-03 interview with L.P. Dion: sound travels through openings, vertical sounds can b",
     "type": "official"
    },
    {
     "url": "https://www.ginx.tv/en/interview-creative-director-siege-x-changes",
     "what": "2025-05-27 interview with Creative Director Alex Karpazis: Siege X audio = propagation + r",
     "type": "official"
    },
    {
     "url": "https://mp1st.com/title-updates-and-patches/rainbow-six-siege-update-3-00-siege-x-and-y10s2-0",
     "what": "Siege X / Y10S2.0 patch notes 2025-06-10: audio overhaul, Tinnitus SFX option",
     "type": "official"
    },
    {
     "url": "https://80.lv/articles/learn-all-about-dynamic-audio-in-rainbow-six-siege",
     "what": "2017-01-18 summary of the same Dion article (reflection/absorption/diffraction)",
     "type": "guide"
    },
    {
     "url": "https://press-start.com.au/previews/2025/03/14/rainbow-six-siege-x-hands-on-preview-the-most-ambitious-update-yet/",
     "what": "2025-03-14 hands-on: 'Audio 2.0', sound varies more with walls/elevation/distance",
     "type": "guide"
    }
   ]
  },
  "target": [
   -1.3,
   -1.3,
   -1.3,
   -1.2,
   -1.2,
   -1.2,
   -1.1,
   -1.1,
   -1,
   -0.9,
   -0.7,
   -0.5,
   -0.1,
   0.4,
   1,
   1.5,
   1.9,
   2.1,
   2.1,
   1.9,
   1.7,
   1.4,
   1,
   0.8,
   0.5,
   0.4,
   0.2,
   0.1,
   0,
   0,
   -0.1,
   -0.2,
   -0.2,
   -0.2,
   -0.3,
   -0.4,
   -0.5,
   -0.7,
   -0.8,
   -0.9,
   -0.9,
   -0.8,
   -0.7,
   -0.6,
   -0.5,
   -0.6,
   -0.6,
   -0.6,
   -0.6,
   -0.6,
   -0.5,
   -0.6,
   -0.6,
   -0.6,
   -0.7,
   -0.7,
   -0.7,
   -0.7,
   -0.7,
   -0.7,
   -0.7
  ]
 },
 "ow2": {
  "stereo": [
   {
    "type": 5,
    "freq": 45,
    "gain": 0.9,
    "q": 0.85
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -3.5,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 202,
    "gain": -2,
    "q": 0.58
   },
   {
    "type": 5,
    "freq": 3320,
    "gain": 1.7,
    "q": 0.75
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 45,
    "gain": 0.9,
    "q": 0.85
   },
   {
    "type": 3,
    "freq": 105,
    "gain": -3.5,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 202,
    "gain": -2,
    "q": 0.58
   },
   {
    "type": 5,
    "freq": 3320,
    "gain": 1.7,
    "q": 0.75
   }
  ],
  "levels": {
   "front": 0,
   "center": -0.5,
   "lfe": -5,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 2,
   "presetsFound": 3,
   "sourceCount": 38,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Joltfly 'Competitive Steps' (generic FPS, article lists Over",
     "url": "https://joltfly.com/best-eq-settings-for-footsteps-dominate-competitive-games/",
     "reliability": "low"
    },
    {
     "name": "GameVoyages generic footstep EQ",
     "url": "https://gamevoyages.com/what-frequencies-correspond-to-footsteps/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://archive.org/stream/GDC2016Lawlor/GDC2016-Lawlor_djvu.txt",
     "what": "Slide text of GDC 2016 'Overwatch – The Elusive Goal: Play by Sound': pillars, importance ",
     "type": "official"
    },
    {
     "url": "https://gdcvault.com/play/1023010/Overwatch-The-Elusive-Goal-Play",
     "what": "GDC Vault session page (Scott Lawlor, Tomas Neumann, 2016)",
     "type": "official"
    },
    {
     "url": "https://overwatch.blizzard.com/en-us/news/patch-notes/ptr/2018/11/",
     "what": "Official PTR notes Nov 2018: Windows Spatial Audio option, overrides in-game setting",
     "type": "official"
    },
    {
     "url": "https://overwatch.blizzard.com/en-us/news/patch-notes/live/2022/11",
     "what": "Official notes 2022-11-17: PC default audio mix = studio reference; Mercy glide sound re-E",
     "type": "official"
    },
    {
     "url": "https://overwatch.blizzard.com/en-us/news/patch-notes/live/2023/01",
     "what": "Official notes 2023-01-24: footstep mixing adjusted to make enemy footsteps more audible",
     "type": "official"
    },
    {
     "url": "https://overwatch.blizzard.com/en-us/news/patch-notes/live/2023/02",
     "what": "Official Feb 2023 notes (no footstep entry — the Season 3 attenuation change was undocumen",
     "type": "official"
    },
    {
     "url": "https://overwatch.blizzard.com/en-us/news/patch-notes/live/2023/03",
     "what": "Official notes 2023-03-07: Distance Attenuation on Enemy Footsteps set to middle ground",
     "type": "official"
    },
    {
     "url": "https://www.pcgamesn.com/overwatch/overwatch-devs-on-creating-a-game-you-can-play-by-sound-and-announcing-dolby-atmos-support",
     "what": "2016-03-18 report of the talk: importance system, unique hero footsteps, path-distance fix",
     "type": "guide"
    }
   ]
  },
  "target": [
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3.1,
   -3,
   -2.9,
   -2.8,
   -2.7,
   -2.5,
   -2.4,
   -2.2,
   -2,
   -1.9,
   -1.7,
   -1.6,
   -1.4,
   -1.2,
   -1.1,
   -0.9,
   -0.8,
   -0.6,
   -0.5,
   -0.3,
   -0.1,
   0,
   0.2,
   0.3,
   0.5,
   0.7,
   0.8,
   1,
   1.1,
   1.3,
   1.4,
   1.4,
   1.4,
   1.2,
   1,
   0.8,
   0.5,
   0.3,
   0.1,
   0,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1,
   -0.1
  ]
 },
 "pubg": {
  "stereo": [
   {
    "type": 5,
    "freq": 31,
    "gain": -0.8,
    "q": 1.4
   },
   {
    "type": 5,
    "freq": 91,
    "gain": 1,
    "q": 0.74
   },
   {
    "type": 5,
    "freq": 420,
    "gain": -1,
    "q": 0.72
   },
   {
    "type": 5,
    "freq": 3339,
    "gain": 1.9,
    "q": 0.91
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 0.2,
    "q": 0.7
   }
  ],
  "surroundBase": [
   {
    "type": 5,
    "freq": 32,
    "gain": -0.9,
    "q": 2
   },
   {
    "type": 5,
    "freq": 92,
    "gain": 0.9,
    "q": 0.72
   },
   {
    "type": 5,
    "freq": 422,
    "gain": -1,
    "q": 0.72
   },
   {
    "type": 5,
    "freq": 3301,
    "gain": 1.9,
    "q": 0.91
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 0.2,
    "q": 0.7
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -8,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "B",
   "measured": null,
   "presetsUsed": 7,
   "presetsFound": 9,
   "sourceCount": 30,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "PUBG Footstep EQ (PUBGeq.txt)",
     "url": "https://dovesonic.com/guides/pubg-audio-settings-eq-guide",
     "reliability": "medium"
    },
    {
     "name": "HyperX Cloud III for PUBG (starter filters)",
     "url": "https://dovesonic.com/guides/hyperx-cloud-iii-pubg-eq",
     "reliability": "low"
    },
    {
     "name": "Logitech G Pro X for PUBG (starter filters)",
     "url": "https://dovesonic.com/guides/logitech-g-pro-x-pubg-eq",
     "reliability": "low"
    },
    {
     "name": "PUBG (10-band table)",
     "url": "https://windowsreport.com/equalizer-settings-gaming/",
     "reliability": "low"
    },
    {
     "name": "Steam user 8-band (ThermaL1102)",
     "url": "https://steamcommunity.com/app/578080/discussions/1/2381701715719099988/",
     "reliability": "low"
    },
    {
     "name": "Steam user 8-band (Ozull)",
     "url": "https://steamcommunity.com/app/578080/discussions/1/2381701715719099988/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://www.pcgamer.com/pubg-apologises-for-lack-of-transparency-on-gunshot-audio-changes",
     "what": "PUBG Corp statement (2018-05-24): HRTF plugin extended from movement/explosions/casings to",
     "type": "official"
    },
    {
     "url": "https://www.pcgamer.com/how-gunshot-sounds-work-in-playerunknowns-battlegrounds",
     "what": "Developer explanation (2017-03-29) of propagation delay 340 m/s, crack vs whizz, distance-",
     "type": "official"
    },
    {
     "url": "https://devtrackers.gg/pubg/p/5c0da102-dev-letter-footstep-sound-rebalance",
     "what": "Dev Letter: Footstep Sound Rebalance (July 2020, Update 8.1): distance tiers, per-surface ",
     "type": "official"
    },
    {
     "url": "https://tipsall360.blogspot.com/2019/08/dev-letter-sound-improvement-plan.html",
     "what": "Mirror of Dev Letter: Sound Improvement Plan (2019-08-20): F7 reducer, footstep falloff, r",
     "type": "official"
    },
    {
     "url": "https://www.gamermaps.net/news/pubg-dev-letter-rustle-rattle-sounds-improvement",
     "what": "Mirror of Dev Letter: Rustle/Rattle Sounds (2019-03-29, Update 27)",
     "type": "official"
    },
    {
     "url": "https://devtrackers.gg/pubg/p/b2a9efd9-getting-a-sense-of-pubg-pt-4",
     "what": "Getting a Sense of PUBG pt.4 (2020-11-19): designed audible ranges of guns, reload overhau",
     "type": "official"
    },
    {
     "url": "https://pubg.com/news/7988",
     "what": "Patch Notes 33.1 (2024-12-03): red zone rework with new sounds",
     "type": "official"
    },
    {
     "url": "https://pubg.com/news/9273",
     "what": "Patch Notes 38.1 (2025-10-14): Panzerfaust sight sound louder, Karakin gunfire/black zone ",
     "type": "official"
    }
   ]
  },
  "target": [
   -1.1,
   -1.1,
   -1.1,
   -1.1,
   -1,
   -0.9,
   -0.6,
   -0.3,
   0,
   0.2,
   0.4,
   0.4,
   0.4,
   0.4,
   0.4,
   0.4,
   0.4,
   0.3,
   0.1,
   -0.2,
   -0.5,
   -0.7,
   -0.9,
   -1,
   -1.1,
   -1.2,
   -1.2,
   -1.2,
   -1.1,
   -1.1,
   -0.9,
   -0.9,
   -0.8,
   -0.6,
   -0.5,
   -0.3,
   -0.1,
   0.1,
   0.3,
   0.5,
   0.7,
   0.9,
   1.1,
   1.2,
   1.4,
   1.5,
   1.4,
   1.2,
   0.9,
   0.5,
   0.2,
   0,
   0,
   0.1,
   0.1,
   0.1,
   0.1,
   0,
   0,
   -0.1,
   -0.1
  ]
 },
 "tarkov": {
  "stereo": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.3,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 118,
    "gain": -1.1,
    "q": 1.4
   },
   {
    "type": 5,
    "freq": 548,
    "gain": -1.2,
    "q": 1.23
   },
   {
    "type": 5,
    "freq": 3705,
    "gain": 2.1,
    "q": 0.73
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 0.8,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 13759,
    "gain": -0.8,
    "q": 1.06
   }
  ],
  "surroundBase": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.4,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 119,
    "gain": -1.2,
    "q": 1.93
   },
   {
    "type": 5,
    "freq": 551,
    "gain": -1.2,
    "q": 1.16
   },
   {
    "type": 5,
    "freq": 3705,
    "gain": 2.1,
    "q": 0.72
   },
   {
    "type": 4,
    "freq": 10000,
    "gain": 0.7,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 14000,
    "gain": -0.8,
    "q": 1.08
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -6,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "B",
   "measured": null,
   "presetsUsed": 6,
   "presetsFound": 7,
   "sourceCount": 36,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Escape from Tarkov footstep EQ",
     "url": "https://dovesonic.com/guides/escape-from-tarkov-audio-settings-eq-guide",
     "reliability": "medium"
    },
    {
     "name": "Quick preset (PC headsets)",
     "url": "https://evezone.evetech.co.za/deep-dives/best-audio-settings-tarkov-compressor-eq/",
     "reliability": "low"
    },
    {
     "name": "Footsteps (eql-tarkov-footsteps.txt)",
     "url": "https://raw.githubusercontent.com/luanfernandes/eqloadout/main/presets/eql-tarkov-footsteps.txt",
     "reliability": "low"
    },
    {
     "name": "Aggressive cuts (eql-tarkov-aggressive.txt)",
     "url": "https://raw.githubusercontent.com/luanfernandes/eqloadout/main/presets/eql-tarkov-aggressive.txt",
     "reliability": "low"
    },
    {
     "name": "Footsteps Boost (graphic EQ)",
     "url": "https://www.valkyrieee.com/articles/tarkov-sound-settings/",
     "reliability": "low"
    },
    {
     "name": "Exemplary EQ (Sonic Studio III, 10-band)",
     "url": "https://forum.escapefromtarkov.com/topic/84242-equalizers-and-sound-settings-set-yourself/",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://steelseries.com/en-gb/blog/best-audio-settings-for-escape-from-tarkov-1133",
     "what": "Official Sonar presets for EFT and EFT Arena with band centres and their purpose (2024-08-",
     "type": "official"
    },
    {
     "url": "https://www.dbltap.com/posts/escape-from-tarkov-0-13-patch-notes-revealed-01gnd34w8xeg",
     "what": "0.13.0.0 notes: Steam Audio replaced by Oculus Audio, binaural recommended (2022-12-28)",
     "type": "official"
    },
    {
     "url": "https://www.ginx.tv/en/patch-notes-14",
     "what": "0.13.1.0 notes: Oculus Spatializer update, reverb with headsets, door occlusion (2023-07)",
     "type": "official"
    },
    {
     "url": "https://www.theloadout.com/escape-from-tarkov/patch-crouch-audio-fix",
     "what": "0.13.0.2: crouch footstep volume and binaural duplication fixes (2023-01-27)",
     "type": "official"
    },
    {
     "url": "https://www.techradar.com/news/escape-from-tarkovs-latest-update-fixes-a-long-standing-bug",
     "what": "May 2023 patch: headset volume lowered, highs amplified, hearing-radius bonus per headset",
     "type": "official"
    },
    {
     "url": "https://wccftech.com/escape-from-tarkov-patch-0-16-7-adds-fixes-for-audio-ai-and-several-highly-requested-quality-of-life-updates/",
     "what": "0.16.7.0 audio engine expansion: obstruction, walls, floors, stairways, bushes (2025-06-23",
     "type": "official"
    },
    {
     "url": "https://www.pcgamesn.com/escape-from-tarkov/update-audio-overhaul",
     "what": "0.16.7.0 audio overhaul summary (2025-06-23)",
     "type": "official"
    },
    {
     "url": "https://insider-gaming.com/tarkov-patch-overhauls-immersive-audio/",
     "what": "0.16.7.0 audio summary, vertical transmission, quieter bushes (2025-06-23)",
     "type": "official"
    }
   ]
  },
  "target": [
   -2.6,
   -2.6,
   -2.6,
   -2.6,
   -2.6,
   -2.6,
   -2.5,
   -2.5,
   -2.4,
   -2.4,
   -2.3,
   -2.3,
   -2.3,
   -2.4,
   -2.5,
   -2.3,
   -2.1,
   -1.8,
   -1.3,
   -0.9,
   -0.5,
   -0.2,
   -0.2,
   -0.3,
   -0.5,
   -0.9,
   -1.2,
   -1.3,
   -1.3,
   -1.2,
   -1,
   -0.8,
   -0.6,
   -0.5,
   -0.4,
   -0.3,
   -0.1,
   0.2,
   0.5,
   0.8,
   1.1,
   1.3,
   1.4,
   1.6,
   1.8,
   1.9,
   1.9,
   1.8,
   1.7,
   1.4,
   1,
   0.7,
   0.5,
   0.3,
   0.1,
   0,
   -0.1,
   -0.2,
   -0.3,
   -0.3,
   -0.4
  ]
 },
 "finals": {
  "stereo": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.6,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 343,
    "gain": -1,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3009,
    "gain": 1.5,
    "q": 0.69
   }
  ],
  "surroundBase": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.6,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 343,
    "gain": -1,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3009,
    "gain": 1.5,
    "q": 0.69
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -8,
   "back": 1.5,
   "side": 0
  },
  "hrtf": false,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 1,
   "presetsFound": 3,
   "sourceCount": 33,
   "researchedAt": "2026-12-02",
   "presets": [
    {
     "name": "Footsteps (eql-thefinals-footsteps.txt)",
     "url": "https://raw.githubusercontent.com/luanfernandes/eqloadout/main/presets/eql-thefinals-footsteps.txt",
     "reliability": "low"
    }
   ],
   "sources": [
    {
     "url": "https://www.thefinals.wiki/wiki/Update:12.0.0",
     "what": "Season 12 patch notes: footstep rework, spatial occlusion/attenuation, destruction and com",
     "type": "official"
    },
    {
     "url": "https://patched.gg/games/the-finals/prime-time",
     "what": "Season 12 release date (2026-10-20) and summary of footstep rework",
     "type": "official"
    },
    {
     "url": "https://www.reachthefinals.com/patchnotes/160",
     "what": "Official 1.6.0 notes: footstep audio and mix update with dev note (2024-01-31)",
     "type": "official"
    },
    {
     "url": "https://www.gfinityesports.com/article/the-finals-1-6-0-patch-notes",
     "what": "1.6.0 notes copy with date",
     "type": "official"
    },
    {
     "url": "https://www.thefinals.wiki/wiki/Update:2.6.0",
     "what": "2.6.0: enemy footstep priority, attenuation and occlusion tweak",
     "type": "official"
    },
    {
     "url": "https://www.videogamer.com/news/the-finals-update-2-6-0-patch-notes",
     "what": "2.6.0 notes with article date (2024-05-02)",
     "type": "official"
    },
    {
     "url": "https://www.thefinals.wiki/wiki/Update:7.0.0",
     "what": "Season 7: global sound reprioritisation against footstep culling",
     "type": "official"
    },
    {
     "url": "https://www.thefinals.wiki/wiki/Update:10.0.0",
     "what": "Season 10 audio fixes: hit-indicator limits, reloads, pings, jump pad",
     "type": "official"
    }
   ]
  },
  "target": [
   -2.8,
   -2.8,
   -2.8,
   -2.8,
   -2.8,
   -2.8,
   -2.7,
   -2.7,
   -2.7,
   -2.6,
   -2.6,
   -2.5,
   -2.3,
   -2.2,
   -2,
   -1.8,
   -1.6,
   -1.4,
   -1.2,
   -1.1,
   -1,
   -1,
   -1,
   -1.1,
   -1.1,
   -1.2,
   -1.2,
   -1.1,
   -1,
   -0.9,
   -0.7,
   -0.6,
   -0.5,
   -0.3,
   -0.2,
   -0.1,
   0.1,
   0.3,
   0.5,
   0.7,
   0.9,
   1.1,
   1.2,
   1.2,
   1.2,
   1.1,
   1.1,
   1,
   0.8,
   0.7,
   0.5,
   0.3,
   0.2,
   0,
   -0.1,
   -0.2,
   -0.2,
   -0.3,
   -0.3,
   -0.3,
   -0.3
  ]
 },
 "deltaforce": {
  "stereo": [
   {
    "type": 3,
    "freq": 105,
    "gain": -1.6,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 320,
    "gain": -0.6,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3134,
    "gain": 1,
    "q": 0.78
   }
  ],
  "surroundBase": [
   {
    "type": 3,
    "freq": 105,
    "gain": -1.6,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 320,
    "gain": -0.6,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3134,
    "gain": 1,
    "q": 0.78
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -8,
   "back": 1.5,
   "side": 0
  },
  "hrtf": true,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 0,
   "presetsFound": 2,
   "sourceCount": 28,
   "researchedAt": "2026-12-23",
   "presets": [],
   "sources": [
    {
     "url": "https://playday.one/2026/12/14/1v1-an-interview-with-delta-forces-design-director-on-combats-evolution/",
     "what": "Design director on Verity Mode mix: convolution reverb, early reflections, HDR mixing; Zen",
     "type": "official"
    },
    {
     "url": "https://patchbot.io/games/delta-force/articles/2138-major-update-season-aurora-is-coming",
     "what": "Season Aurora notes copy (live 2026-11-10): Verity Mode (preview), MCX LT range, zipline, ",
     "type": "official"
    },
    {
     "url": "https://deltaforce.garena.com/en/news/all/YVRATP",
     "what": "Official Season Echo notes (2026-04-21): spatial positioning of character/item sounds, hel",
     "type": "official"
    },
    {
     "url": "https://deltaforce.garena.com/en/news/all/V6J38U",
     "what": "Official Season Break notes (2025-07-09): ability sound ranges, suppressor grades, voice l",
     "type": "official"
    },
    {
     "url": "https://mp1st.com/title-updates-and-patches/delta-force-new-season-update-war-ablaze-console-patch-1-037-105",
     "what": "War Ablaze notes (2025-09-23): HRTF added for mobile, indoor/outdoor transitions, Tide Pri",
     "type": "official"
    },
    {
     "url": "https://mp1st.com/title-updates-and-patches/delta-force-ahsarah-update-deployed-via-patch-1-037-108",
     "what": "Ahsarah notes (2025-11-17): door kick 50 m, ladder sounds, medical sounds across floors, r",
     "type": "official"
    },
    {
     "url": "https://www.purexbox.com/news/2025/08/delta-force-dev-announces-plans-for-lots-more-xbox-features-and-fps-improvements",
     "what": "Console Q&A (2025-08-29): developers to optimise running and climbing sound effects",
     "type": "official"
    },
    {
     "url": "https://www.dolby.com/en-gb/experience/delta-force/",
     "what": "Dolby page for the game: Dolby Access only, no in-game option named",
     "type": "official"
    }
   ]
  },
  "target": [
   -1.6,
   -1.6,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.7,
   -1.6,
   -1.5,
   -1.4,
   -1.2,
   -1.1,
   -1,
   -0.9,
   -0.8,
   -0.8,
   -0.7,
   -0.7,
   -0.6,
   -0.6,
   -0.7,
   -0.7,
   -0.7,
   -0.7,
   -0.7,
   -0.6,
   -0.5,
   -0.4,
   -0.3,
   -0.2,
   -0.1,
   -0.1,
   0,
   0.1,
   0.3,
   0.4,
   0.5,
   0.6,
   0.7,
   0.7,
   0.8,
   0.8,
   0.7,
   0.6,
   0.5,
   0.4,
   0.3,
   0.1,
   0.1,
   0,
   -0.1,
   -0.1,
   -0.1,
   -0.2,
   -0.2,
   -0.2,
   -0.3
  ]
 },
 "generic": {
  "stereo": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.7,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 326,
    "gain": -1,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3134,
    "gain": 1.6,
    "q": 0.75
   }
  ],
  "surroundBase": [
   {
    "type": 3,
    "freq": 105,
    "gain": -2.7,
    "q": 0.7
   },
   {
    "type": 5,
    "freq": 326,
    "gain": -1,
    "q": 0.5
   },
   {
    "type": 5,
    "freq": 3134,
    "gain": 1.6,
    "q": 0.75
   }
  ],
  "levels": {
   "front": 0,
   "center": -1,
   "lfe": -6,
   "back": 1.5,
   "side": 0
  },
  "hrtf": false,
  "basis": {
   "grade": "C",
   "measured": null,
   "presetsUsed": 0,
   "presetsFound": 0,
   "sourceCount": 0,
   "researchedAt": null,
   "presets": [],
   "sources": []
  },
  "target": [
   -2.7,
   -2.7,
   -2.7,
   -2.8,
   -2.8,
   -2.9,
   -2.9,
   -2.9,
   -2.9,
   -2.8,
   -2.8,
   -2.8,
   -2.5,
   -2.3,
   -2,
   -1.8,
   -1.6,
   -1.5,
   -1.4,
   -1.2,
   -1.2,
   -1.1,
   -1,
   -1,
   -1.1,
   -1.2,
   -1.2,
   -1.2,
   -1.1,
   -1,
   -0.8,
   -0.6,
   -0.5,
   -0.3,
   -0.2,
   -0.2,
   0,
   0.3,
   0.5,
   0.6,
   0.9,
   1.1,
   1.2,
   1.2,
   1.3,
   1.3,
   1.3,
   1.1,
   0.9,
   0.6,
   0.4,
   0.3,
   0.1,
   0,
   -0.1,
   -0.2,
   -0.2,
   -0.3,
   -0.3,
   -0.4,
   -0.5
  ]
 }
};
