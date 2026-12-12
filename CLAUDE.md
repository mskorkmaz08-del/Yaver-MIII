# Working on Yaver M III

Yaver M III is a no-build PWA: plain ES modules served as-is by GitHub Pages from `main`. Read `docs/ARCHITECTURE.md` for how it fits together.

## Every change

1. **Bump `VERSION` in `sw.js`** whenever app files change, and add new app files to its `FILES` list. Keep cache names starting with `yaver-m3-`: Yaver M1 shares this origin and its service worker keeps only those.
2. **Keep `docs/ARCHITECTURE.md` current** when a screen, store, AI tool or flow changes.
3. **Run the checks** from the repo root with the site served on port 8765 (`python3 -m http.server 8765`): `node tests/smoke.mjs`, `node tests/health.mjs`, `node tests/cvt-embed.mjs`, `node tests/missions.mjs`. Launch Chromium with `executablePath: '/opt/pw-browsers/chromium'` in the cloud container (and `ln -s /opt/node22/lib/node_modules/playwright node_modules/playwright`, since ESM ignores NODE_PATH).
4. Never commit API keys or tokens: the repo and site are public. Keys are typed into the app on each device.
5. **The rebuild lives in `next/` (app) and `bot/` (Telegram bot service).** It has its own `next/sw.js` (bump its `VERSION`, keep the `yaver-m3-next-` prefix, list new files) and its own checks: `node tests/next-app.mjs` and `node tests/next-bot.mjs`. Do not reuse the old app's code or layout there.
6. CVT is always called CVT (computer vision trainer), never CaliCoach, in what the user sees.
