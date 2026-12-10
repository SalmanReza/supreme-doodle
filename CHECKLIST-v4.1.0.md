# Prayer Times v4.1.0 checklist

Built from v4.0.0. Items are from the agreed list (410work/AGREED.md). An item is ticked only after it was tested in the running app (browser e2e) or, for code-only facts, by the unit tests named. Times are Asia/Dhaka (UTC+6).

## Grammar
- [x] Progress text on the v3.0.8 grammar engine (logic kept), wording upgraded; 709,289 EN / 596,027 BN distinct lines (tests/progress-lines.test.js, tests/dictionary.test.js).
- [x] New reward grammar: names the prayer marked + a vetted virtue (46, Qur’an / Bukhari / Muslim), Bangla native with Bangla digits; 920,630 EN / 731,939 BN distinct (674,609 / 549,479 on ordinary days, both ≥451,233). Reward only after Mark Complete, names only that prayer, follows a language switch (e2e-v400 C, e2e-v410 R).
- [x] Samples sent to the user mid-build in both languages.

## Reward line
- [x] One accent line under the progress line (bar + crescent, no box), theme accent, readable; at most two lines (shorter line chosen, tight fallback); space reserved so nothing jumps; EN/BN × widths × themes (e2e-v410 R).

## Clock
- [x] Three even-width live rings (hour, minute, second) with glowing tips; marks at 12/3/6/9, no numerals (e2e-v410-cwx C, e2e-v307 H, e2e-v310 10).
- [x] Centre: time, seconds, Gregorian date, Hijri date from the app’s own code (25 Jumada II 1448 on 6 Dec 2026 by day), fitted inside the inner ring in EN/BN at every width (C).
- [x] Rolling 12-hour prayer ring: now → now+12h, clock positions, fades behind the hour tip, next prayer highlighted; 5 main solid, 5 voluntary hollow (Ishraq/Duha, Awwabin, Qiyam al-Layl, Tahajjud, Witr), forbidden times red (sunrise, zawal, sunset); clean labels, no collisions (C, X).
- [x] Digital time panel removed; clock takes half the card (C).
- [x] Themed and readable in all 20 themes (C, e2e-v400 G).

## Weather
- [x] Open-Meteo, no key, app coordinates; temperature, condition, feels-like, humidity, wind, rain %, high/low, hourly strip (W).
- [x] 15-minute refresh and instant refresh on online / wake / focus / location change; “Updated N min ago” ticks; hourly row advances; Live/Forecast tag (W, unit tests).
- [x] Offline: saved 7-day forecast labelled Forecast with last update; no saved data → says so (W, sweep D configs).
- [x] CSP connect-src allows https://api.open-meteo.com; the only request that leaves the app (e2e-v306 I, tests/v306).
- [x] EN and BN (Bangla digits), all themes (W, sweep).

## Expand
- [x] Whole clock + weather panel expands on click with the old clock’s glide and close; big clock + full weather (24-hour strip, 7-day forecast, sunrise/sunset, UV, pressure, visibility, cloud cover, rain amount) (X, e2e-v304 L).

## Astrolabe
- [x] Sky display inside design 2’s four outer rings (live arc ring for sun/twilight/moon, 0–360° compass, 24-hour, ecliptic with ticks and no month names) + the four round corner readouts (Sun, Moon, Twilight, Moon age) (e2e-v410-cwx A).
- [x] Hover info on every part (planet, sun, moon, rule, readouts, rings, stars), shown inside the window, Bangla in Bangla (A).
- [x] Live sun and moon; moon phase shape, lit %, rise/set, age; Venus, Mars, Jupiter, Saturn; live readout ring; constellation lines; finer scales (A, tests/v410-astrolabe.test.js).
- [x] Current functions kept: open large page, Flip, Rotate drag, Esc/back, glide from every page (A, e2e-v304 L, e2e-v306 M, e2e-v307 D/E).
- [x] Fully themed, readable in all 20 themes: words ≥4.5:1, marks ≥3:1 (A, e2e-v400 G, unit astroPalette).
- [x] Flip and Rotate buttons restyled (A screenshots).

## Layout and borders
- [x] Preferred Time card padding restored (countdown-page cards had padding: inherit → 0).
- [x] Countdown not cut off: no clip findings on any screen at any width/font (sweep).
- [x] Even spacing under the new top row (same gap as between the two top cards); cards grow to fit.
- [x] Automated sweep (scripts/e2e-v410-sweep.mjs): 7 screens × 8 widths (420–2560) × compact on/off × EN/BN × 3 times, every font, every theme, offline configs; checks overflow, clip, text touching a border (<3 px), midword breaks, controls outside cards, contrast. Findings fixed and re-checked.

## Tests and release
- [x] npm test, npm run check, npm run web:build.
- [x] Older e2e suites for the changed parts only; changed assertions marked [changed in v4.1.0].
- [x] Release zip without node_modules/dist/build/target, fresh unzip + npm ci + npm test, 18,000,000-byte parts, joined SHA-256 verified, every file < 25 MB and every folder < 99 entries.

Standing rules: every file under 25 MB, every folder under 99 entries; zip split into 18,000,000-byte parts.
