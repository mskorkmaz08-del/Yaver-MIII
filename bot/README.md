# Yaver's Telegram bot

Message your own bot and it lands in Yaver: text, voice notes, video notes, videos and photos become tasks or calendar events. `/today` shows your day, `done 2` ticks a task off, and the bot reminds you when something with a time is due.

The bot is one small file, `worker.js`, that runs on your own free Cloudflare account, so it answers even when the Yaver app is closed. Nothing secret is in this repository: the three keys below are typed into Cloudflare only.

## Set it up (about ten minutes, once)

1. **Make the bot.** In Telegram open [@BotFather](https://t.me/BotFather), send `/newbot`, pick a name, and copy the **token** it gives you.
2. **Get a Gemini key** (free) at [Google AI Studio](https://aistudio.google.com/apikey). It is what understands voice and video. Without it the bot still takes text.
3. **Create the service.** Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) (a free account is enough), then:
   - *Storage & Databases › KV › Create*: name it `yaver`.
   - *Workers & Pages › Create › Worker* (start from "Hello World"): name it `yaver-bot`, deploy, then *Edit code*, replace everything with the contents of [`worker.js`](worker.js), and *Deploy*.
   - In the Worker's *Settings › Bindings › Add › KV namespace*: variable name `KV`, namespace `yaver`.
   - In *Settings › Variables and Secrets*, add three **secrets**:
     - `BOT_TOKEN`: the BotFather token
     - `GEMINI_KEY`: the Gemini key
     - `APP_SECRET`: any long password you make up (letters, digits, `_` and `-` only; 20 or more characters)
   - In *Settings › Trigger Events › Add › Cron Triggers*: `* * * * *` (every minute; this is what sends reminders).
4. **Connect the app.** In Yaver open *Me › Settings › Telegram bot*, paste the Worker's address (it looks like `https://yaver-bot.<your-name>.workers.dev`) and the same `APP_SECRET`, and press **Connect**. The app points Telegram at your service.
5. **Press Start in your bot.** The first person to press Start becomes its only user; everyone else is ignored.

## Using it

| You send | What happens |
| --- | --- |
| `call the bank tomorrow 10am` | a task for tomorrow at 10:00 |
| a voice note: "dentist on Friday at half past three, and buy milk" | an event on Friday 15:30 and a task |
| a video note or a photo of a note | the same, read from what is said or shown |
| `/today` | today's events and open tasks, numbered |
| `done 2` | ticks off number 2 (XP is added when you next open Yaver) |

New items wait in the service until the app collects them (when you open it, and every two minutes while it is open). Reminders and the 08:00 summary use the list the app last sent, so they follow your phone's time zone.

## Good to know

- Telegram lets bots download files up to 20 MB; longer videos are refused with a clear reply.
- On Cloudflare's free plan a single message gets about 30 seconds of work, enough for voice notes and short videos.
- To hand the bot to a different Telegram account, send `POST /owner` with the secret, or delete the `owner` key in KV, then press Start again.
- To stop everything, delete the Worker. Your tasks stay in the app.
