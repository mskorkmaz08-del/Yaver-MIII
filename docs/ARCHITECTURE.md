# Yaver M III: how it fits together

## What it is

Yaver M III, live at https://mskorkmaz08-del.github.io/Yaver-MIII/, is Yaver for anyone. It has every section of this app (study, lessons with the workshop, cards and tests, calendar, money, food, habits, body, people, map, skills, the assistant and its tools, voice, sync) but not Mustafa's fixed study program, and none of the personal wording in the screens or the assistant's prompt.

- **A program you build.** On first open, a four-step builder asks what you want to learn (presets for coding, data, a language, an exam, school, or your own), your subjects (level, priority, topics, links), when you study (days, one to three sessions a day, 25 to 90 minutes, a fixed timetable or "whenever I'm ready") and how it should adapt. Each topic becomes one lesson. You can also just tell Yaver what you want, and it builds or changes the program with `set_study_program`.
- **Lessons without and with AI.** Every lesson starts as a short plan that works offline (recall, learn, practice, exit questions). "Write week n with Yaver" has the assistant write full lessons at your level into the `courseLessons` store.
- **It adapts.** Subjects with low lesson or test scores, lessons sent back for another go, or "too hard" ratings get more of next week; ones rated easy get fewer, and Yaver suggests moving a subject's level up or down. Past weeks stay as they were.
- **A new look.** Light and dark (following the device, or chosen in Settings) with six accent colours, the device's own font, large touch targets and segmented controls. On a phone there is a tab bar with Home, Study, the Yaver button, Calendar and More; on an iPad or a narrow window a side rail with every section; on a computer a full sidebar with the week's study ring and the command bar.
- **A health tracker you build.** Health starts by asking for your goals (lose weight, build muscle, eat better, sleep better, energy and mood, less stress, heart health, medicines and vitals, get fitter, athletic body). Each goal switches on what is worth tracking for it, and you choose the details: weight, calories and protein (from logged meals), water, sleep, steps, active minutes, mood, energy, stress, blood pressure, resting heart rate, blood sugar, medicine doses, or your own metric. Today shows each one with a one-tap way to log it.
- **It adapts too.** Each Monday it looks at last week. A target met on most logged days moves a step toward your goal, one rarely met steps back so it stays reachable, and calories move by 150 when your weigh-ins say you are losing or gaining off pace. Something never logged for two weeks is offered for removal. It also points out patterns in your own data (for example mood after good nights) and readings worth showing a doctor, without diagnosing anything. With adapting off, the same changes wait as suggestions.
- **Food, Body and CVT live inside Health.** Food is this app's diet tracking, including logging a photo or a typed meal at once while Gemini estimates it in the background. Body follows your goal weight; the athletic target and training plan appear only if "Athletic body" is a goal. CVT, the computer vision trainer, is CaliCoach from Mark II, renamed and built in at `cvt/`: it counts reps from the camera and scores your form, and its workouts count as active minutes, light Body's muscle map and are readable by the assistant (`get_cvt`).
- **Separate data.** M III keeps its own database (`yaver-m3`), backups and encrypted sync file (`yaver-m3-sync.enc`), so it never mixes with Yaver M1's data; it can import an M1 backup. Its service worker only manages `yaver-m3-*` caches.

## Inventor missions (Study → Missions)

A personal learning path made from the owner's inventor readiness exam: nine missions of hands-on tasks (Workbench, Path planner, Sensors talk, Arm in code, First neural nets, Robot eyes, Make and move, ROS 2 robot, Learning robot), 43 tasks and about 115 hours, each mission ending with a demo. Because M III is for anyone, missions stay hidden until switched on: Settings › You and goals › *Inventor missions*, or opening the app with `?missions`.

- **Data** (`js/missions.js`): the missions are fixed in code. A ticked task is one synced `kv` row, `mission:<task id>` = `{ done, at }`; the current mission is the first one not finished.
- **Screen** (`js/views/missions.js`, route `#missions`, under Study): totals, then one card per mission that opens to its demo and tasks. Each task has a tick and an *Ask* button; each mission has *Ask about mission n* and *How do I start?*. Study shows a card with the current mission and next task; the command bar lists Missions.
- **Chat about a mission**: *Ask* opens the assistant with the mission and task already typed in the box (`openAssistant('', { draft })`), so the question goes to whichever AI is set (Claude by key, Claude on the Mac, or Gemini). The tools `get_missions` and `tick_mission_task` let it read the missions and tick a task when the user says it is done; when missions are on, the assistant's context names the current mission, the next task and the owner's setup, and the system prompt tells it to coach one small step at a time.
- **Test**: `node tests/missions.mjs`.

## The rebuild: `next/` and `bot/`

A from-scratch Yaver is being built in `next/` (served at `/Yaver-MIII/next/`) and will replace the app at the root once it is approved. It shares no code with the app described in the rest of this page.

- **What it is.** A planner that plays like a game: add a task in one line, tick it off, earn XP. Three screens only. *Today* shows the one thing to do next and the rest of the day. *Plan* is a week strip (opens into a month) plus a Someday pile. *Me* is your level, six life areas (Body, Mind, Work, People, Home, Money) as stats, a five-week heat map and badges. The round + button (or the N key) opens the composer from anywhere.
- **The composer** (`next/js/composer.js`) is one text box. `parseQuick` in `next/js/dates.js` reads days, times, lengths, repeats and size out of the words ("dentist fri 15:30 for 45m", "gym every weekday 7am", "report !!!") without AI; chips fix whatever it got wrong. With a Gemini or Claude key, *Smart add* splits a longer note into several items, and the mic sends a voice note to Gemini (`next/js/ai.js`).
- **The game** (`next/js/game.js`). Only finishing a task earns XP: 10, 25 or 60 by size, up to x3 for several in 20 minutes, less when late. Levels need 100·(n-1)^1.5 XP. A streak counts days with at least one finished task. Every tick is a row in the `logs` store, so Undo simply removes it. Repeating tasks create their next copy when ticked.
- **The living logo** (`next/js/logo.js`). The logo is drawn from the level: two blades at level 1, one more per level up to ten, then a white inner swirl from level 10 and sparks from level 18. It appears in the Today top bar, on the Me card, on the level-up card and as the browser tab icon. The installed app icon in `next/icons/` is a fixed form of it (six blades, three inner), because a home screen icon cannot change after install.
- **Data** (`next/js/store.js`): IndexedDB `yaver-v4` with four stores, `tasks`, `events`, `logs` and `kv` (settings), loaded into memory at start. Keys (`geminiKey`, `claudeKey`, `botSecret`) are left out of backups. Settings can import tasks and events from the old `yaver-m3` database.
- **Look** (`next/css/app.css`): "Quiet Ice", the direction Mustafa picked from the design options. Near-black with one ice-blue accent, hairlines instead of boxes, the day's count as one big number beside seven small bars for the week, and an outlined Next card with a soft glow. Space Grotesk for numbers and headings, Inter for text, JetBrains Mono for labels and times (all bundled, OFL). Dark and Light themes. Tab pills along the bottom with a round + on phones, a side rail from 900px.
- **Telegram bot** (`bot/worker.js`, set-up in `bot/README.md`). A Cloudflare Worker on the owner's own account receives Telegram's webhook, has Gemini turn text, voice notes, video notes, videos and photos into tasks and events, and keeps them in Workers KV (`in:<id>` keys). `next/js/telegram.js` collects that inbox when the app opens and every two minutes, acknowledges what it saved, and posts a snapshot of today and tomorrow so the bot can answer `/today`, accept `done 2`, and send reminders from its every-minute cron. The app and the Worker share one secret (`APP_SECRET`), which is also the webhook's secret token; the first account to press Start owns the bot. No token or key is in this repository.
- **Service worker** (`next/sw.js`): its caches are named `yaver-m3-next-…`; the root `sw.js` skips that prefix.
- **Tests**: `node tests/next-app.mjs` (Playwright, site on port 8765) and `node tests/next-bot.mjs` (the Worker against a pretend Telegram, Gemini and KV; no network).

## Where it lives

M III started in the `m3/` folder of [yaver](https://github.com/mskorkmaz08-del/yaver) and moved to this repository on 2026-11-29 so it has its own address and Home Screen icon. It is still on `mskorkmaz08-del.github.io`, the same site as Yaver M1, so the browser treats them as one origin: the database, the CVT database and M1's backup import keep working across both. That also means caches are shared, which is why every cache name starts with `yaver-m3-` (M1's service worker keeps those).

The two files it borrowed from M1, `vendor/anthropic-sdk.js` and `vendor/leaflet/`, are copied here.

## One app: CVT inside Health

CVT (the computer vision trainer, CaliCoach from Mark II) is its own small app in `cvt/`, with its own IndexedDB (`yaver-m3-cvt`), because the camera loop, pose model and 3D replay are large and only load when you train. It no longer feels like a separate app:

- **It runs inside Health › CVT.** `js/views/cvt.js` holds `cvt/?embed=1` in a frame in the page. In embedded mode (`html.embed`) CVT drops its own header and back link, its sections (Train, History, Progress, Guide, Settings) sit on top as pills, the page flows and tells the app its height so the frame grows to fit.
- **A workout takes the whole screen.** When training starts, or a sheet such as the workout summary is open, CVT tells the app (`postMessage`, `{cvt, type: 'full'}`), and the app makes the frame cover the screen (`body.cvt-full`) and hides its own bars. Finishing hands the screen back.
- **Saved workouts come straight in.** CVT posts `saved` after a workout or an import, and the app copies it into the synced `cvtSessions` store (`js/cvt.js`). New data only redraws the summary under the trainer (`update()`), never the frame, so a sync can't restart a workout.
- **Same look.** `cvt/style.css` uses M III's tokens: light and dark, the accent picked in Settings (read from `localStorage` `yaverTheme`/`yaverAccent`, and live through the `storage` event), system type, soft cards and frosted tabs. The camera stage and its HUD stay dark on purpose.
- **Still works on its own.** `cvt/` without `?embed` is the full-screen app with a bottom tab bar and a back button to Yaver, reachable from the button in Health › CVT's header.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `css/app.css`, `js/` | the app (ES modules, no build) |
| `js/views/` | one module per screen |
| `js/ai/` | the assistant, its tools, Claude and Gemini, voice, the Mac bridge |
| `js/program.js`, `js/views/program.js` | the study program engine and its four-step builder |
| `js/health.js`, `js/views/health.js` | the adaptive health tracker |
| `js/cvt.js`, `js/views/cvt.js` | reads CVT's workouts into M III; the CVT screen that holds the trainer |
| `cvt/` | CVT itself: camera, pose, rep counting, form scoring, replay |
| `vendor/` | Anthropic SDK and Leaflet, served as-is |
| `sw.js` | service worker: offline copy, network first; bump `VERSION` when files change |
| `js/missions.js`, `js/views/missions.js` | inventor missions: the tasks, ticks and the Missions screen |
| `tests/` | Playwright tests: `smoke.mjs`, `health.mjs`, `cvt-embed.mjs`, `missions.mjs` |
