# Prayer Times v4.0.0 checklist

Built from v3.0.10 (v3.0.9 was not used).

- [x] 1. Dictionary: v3.0.8 grammar (LEX, determine, featuresFor) from live state; 3,700 normalized-distinct progress + 3,700 reward sentences per language (EN and native BN); progress covers done, next + time, open, partial, ignored, recovered, all done, past days; reward only after Mark Complete and names the exact prayer/event (recovered and Other voluntary reachable); dhikr / 23:1 / voluntary quotes stay removed; reward toggle and Blessed Reminder stay; Eid/Tarawih/Jumu‘ah gated by the calendar; no filler, date tags, baked times or guilt; day-of-year + slot picking, no same-day repeat, no Date.now() seed; padded v3.0.10 banks and force_unique path removed.
- [x] 2. Faster boot: cities1000 lazy-loaded after first paint; City/Country search awaits the same helper; main index JS 0.69 MB without the TSV; time-to-filled-clock measured at 1x and 4x CPU against v3.0.8 and v3.0.10.
- [x] 3. Version 4.0.0 everywhere; old suites’ version checks marked [changed in v4.0.0].
- [x] 4. Astrolabe readable in every light theme (marks ≥3:1, words ≥4.5:1, measured); CSS colours/strokes/weights only; dark themes unchanged; clock dial and settings button checked (already readable); before/after screenshots in shots400/astro-before and astro-after.
- [x] Tests: new tests/dictionary.test.js; boot e2e (scripts/e2e-v400.mjs); unit skips stay at 5; e2e-v302…v310 and e2e-v400 pass in EN and BN.

Standing rules: every file under 25 MB, every folder under 99 entries; zip split into 18,000,000-byte parts.
