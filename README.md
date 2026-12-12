# Yaver M III

Yaver for anyone: a study program you build that adapts to you, a health tracker with food logging and CVT (a computer vision trainer that counts reps and scores your form from the camera), calendar, money, habits, people, a map and an AI assistant that can do things for you. Light and dark, phone, iPad and computer layouts, works offline.

Live at **https://mskorkmaz08-del.github.io/Yaver-MIII/** once GitHub Pages is on.

## Put it online (GitHub Pages)

Settings → Pages → *Deploy from a branch* → `main`, folder `/ (root)`. There is no build step: the files are served as they are.

## Install

- **iPhone / iPad:** open the address in Safari → Share → *Add to Home Screen*.
- **Computer:** open it in Chrome or Edge → the install icon in the address bar.

API keys (Claude, Gemini) and the sync token are typed into the app on each device and never stored in this repository.

## Run it locally

```
python3 -m http.server 8765
```

then open http://localhost:8765/.

## Tests

With the site served on port 8765:

```
node tests/smoke.mjs      # onboarding, the program builder, every screen on phone, iPad, laptop
node tests/health.mjs     # the health tracker, food, Body and CVT data
node tests/cvt-embed.mjs  # CVT inside the app: frame, full-screen workouts, theme
node tests/missions.mjs   # inventor missions: ticks, Ask, the AI tools
```

`SHOTS=1` saves screenshots to `tests/shots/`. How the app fits together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
