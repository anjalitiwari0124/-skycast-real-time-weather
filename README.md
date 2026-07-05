# Skycast — Real-time Weather App ☀️🌧️❄️

A beautiful, fully-interactive weather web app built with **vanilla HTML + CSS + JavaScript** and the free **Open-Meteo API** (no API key required).

---

## ✨ Features

1. 🔍 **Search any city worldwide** (live autocomplete via Open-Meteo Geocoding API)
2. 🎙️ **Voice search** — tap the mic and say things like *"weather in Tokyo"* or just *"Mumbai"*, with live listening animation and transcript feedback
3. 📍 **Geolocation** — detect user's current location
4. ⚠️ **Smart weather alerts** — auto-generated warnings for extreme heat/cold, high wind, heavy rain/snow, thunderstorms, poor air quality, and high UV
5. ⭐ **Favorites & city comparison** — save cities and compare them side by side at a glance
6. 🛰️ **Live precipitation radar map** — animated radar overlay via RainViewer
7. 🌗 **Moon phase** (calculated locally) + toggleable **7-day / 16-day extended forecast**
8. ⏰ **24-hour hourly forecast** with precipitation chance
9. 📈 **Temperature trend chart** (custom canvas, no library)
10. 🎨 **Dynamic backgrounds** based on weather condition (clear/cloudy/rain/snow/thunder/fog) + day/night
11. 🌡️ **°C / °F toggle** (saved across sessions)
12. 🕓 **Recent searches** (saved with localStorage)
13. 🌓 **Dark / Light mode** toggle
14. 🌫️ **Air Quality Index** (US AQI) + color-coded health level
15. 🌅 **Sunrise / Sunset** times
16. 🌬️ Wind, humidity, pressure, UV index
17. 📤 **Share as image card** — generates a branded, downloadable weather card (great for stories/social) with native share-sheet support on mobile
18. ✨ Glassmorphism UI with animated rain/snow/stars

---

## 📁 Project Files

```
index.html   → page structure & markup
style.css    → all styling (glassmorphism, backgrounds, animations, responsive layout)
app.js       → all app logic (fetching, rendering, voice search, share card, chart)
README.md    → this file
```

Just make sure all three files (`index.html`, `style.css`, `app.js`) sit in the same folder — `index.html` loads the other two.

This version also loads **Leaflet** (map library) from cdnjs for the radar map — no download needed, it's linked directly in `index.html`.

---

## ⚠️ Smart Weather Alerts — how it works

Open-Meteo (the free API this app runs on) doesn't provide official government alert feeds — those require a paid, keyed service. Instead, Skycast generates **smart alerts** by checking the live forecast against sensible thresholds:

| Alert | Trigger |
|---|---|
| Thunderstorm Warning | Thunderstorm codes in current or next 6 hours |
| Extreme Heat Warning / Heat Advisory | Daily high ≥ 42°C / ≥ 37°C |
| Extreme Cold Warning / Wind Chill Advisory | Daily low ≤ -15°C / ≤ 0°C with wind ≥ 20 km/h |
| High Wind Warning / Advisory | Wind ≥ 60 km/h / ≥ 40 km/h |
| Winter Storm Warning / Heavy Rain Alert | Heavy snow/rain codes with high precipitation probability |
| Air Quality Alert | US AQI > 150 (unhealthy) or > 200 (hazardous) |
| High UV Advisory | UV Index ≥ 8 |

Each alert is color-coded (yellow = advisory, orange = watch, red = warning), dismissible, and clearly labeled as **not an official government warning** — just a heads-up computed from the data already being fetched.

---

## ⭐ Favorites & Compare — how it works

Click the star icon next to any city name to save it. Saved cities appear as chips below the search bar — click one to jump straight to it, or click the **✕** to remove it.

Click the **scale/balance icon** in the top bar to open the **Compare** view — it fetches live conditions for every favorite in parallel and shows them side by side (temperature, condition, humidity, wind), so you can quickly see, say, how Tokyo compares to Toronto right now.

---

## 🛰️ Live Radar Map — how it works

The "Live Radar" card embeds a **Leaflet** map centered on your searched city with a live precipitation overlay from **RainViewer** (free, no API key). Hit the play button to animate through the last ~2 hours of radar frames and watch precipitation move across the map.

---

## 🌗 Moon Phase & Extended Forecast — how it works

The app always fetches **16 days** of daily forecast data from Open-Meteo. A tile next to Sunrise/Sunset shows today's moon phase (🌑🌒🌓🌔🌕🌖🌗🌘), calculated **locally in the browser** using a standard astronomical formula (days since a known new moon ÷ the 29.53-day synodic month) — no extra API call, and it always works even if a weather provider doesn't support lunar data. A pill toggle on the forecast card lets you switch between a **7-day** and full **16-day** outlook without any extra network request.

---

## 🎙️ Voice Search — how it works

Click the microphone icon next to the search bar. The app uses the browser's built-in **Web Speech API** (no external service, no API key):

- Understands natural phrases: *"what's the weather like in Paris"*, *"show me the forecast for Cairo"*, *"temperature in Seoul"* — filler words are stripped automatically, leaving just the city name.
- Shows a **live transcript toast** while you talk and a **pulsing red mic** while listening.
- Falls back gracefully — if a browser doesn't support speech recognition (e.g. Firefox), the mic button hides itself automatically.

**Browser support:** Chrome, Edge, Safari (desktop & iOS). Requires microphone permission.

---

## 📤 Share as Image Card — how it works

Click the share icon in the top bar. The app renders a **1080×1350 canvas card** on the fly — no screenshot needed — including:

- City name, live temperature, condition, and "feels like"
- Humidity, wind, and UV stat tiles
- A 4-day mini forecast strip
- A color gradient that matches the current weather mood (clear/rain/snow/etc.)

On mobile, this opens your device's **native share sheet** (Instagram, WhatsApp, Messages, etc.) via the Web Share API. On desktop, it downloads directly as a PNG.

---

## 🚀 Run Locally

Just open `index.html` in your browser. That's it — no build step, no server.

```bash
# Optional: serve with a local web server (recommended for geolocation & voice search)
npx serve
# or
python -m http.server 8000
```

> Voice search and geolocation both require a secure context (`https://` or `localhost`) in most browsers — opening the file directly (`file://`) may block microphone/location permission prompts.

---

## 🌐 Deploy on GitHub Pages (free, live URL)

1. Create a new repository on GitHub (e.g. `skycast`) — public repos get free Pages hosting.
2. Upload all four files (`index.html`, `style.css`, `app.js`, `README.md`) to the repo root — either drag-and-drop them on the GitHub web UI ("Add file" → "Upload files") or via git:
   ```bash
   git init
   git add index.html style.css app.js README.md
   git commit -m "Skycast weather app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/skycast.git
   git push -u origin main
   ```
3. In the repo, go to **Settings → Pages**.
4. Under "Build and deployment", set **Source** to `Deploy from a branch`, branch `main`, folder `/ (root)`, then **Save**.
5. Wait ~1 minute, then refresh — GitHub shows your live URL at the top, typically:
   ```
   https://<your-username>.github.io/skycast/
   ```
6. ✅ That's your live link — share it anywhere!

> Any time you push a new commit to `main`, GitHub Pages automatically redeploys the update.

### Other zero-config options (no GitHub needed)

If you'd rather skip GitHub entirely, these also work with the same 4 files:

### ✅ Option 1 — **Netlify Drop** (RECOMMENDED, no account, no Git)

1. Open **<https://app.netlify.com/drop>** in your browser
2. Select all 3 files: `index.html`, `style.css`, `app.js` (and optionally `README.md`)
3. **Drag and drop** the folder onto the page
4. Within ~10 seconds, you'll get a live URL like `https://amazing-tesla-123abc.netlify.app`
5. Click "Site settings" → "Change site name" if you want a cleaner URL like `skycast-by-yourname.netlify.app`
6. ✅ **That's your live link** — share it anywhere!

### ✅ Option 2 — **Vercel Drop** (no Git required)
1. Sign up at <https://vercel.com> (free, use email/Google)
2. Click "Add New… → Project" → "Import from local"
3. Drag your folder, click "Deploy"
4. Get a URL like `https://skycast.vercel.app`

### ✅ Option 3 — **Cloudflare Pages Direct Upload**
1. Sign up at <https://pages.cloudflare.com>
2. "Create application" → "Upload assets"
3. Upload the folder, get a `*.pages.dev` URL

---

## 📢 How to Showcase on LinkedIn (high engagement template)

Once you have your live URL, here's a proven LinkedIn post template:

```
🚀 Just upgraded my Real-Time Weather App with voice search & shareable cards!

What started as a static page with hardcoded data is now a fully interactive
app with 15+ features:

✅ Live weather for any city in the world (Open-Meteo API)
✅ Voice search — just say the city name out loud
✅ 7-day & 24-hour forecasts
✅ Dynamic backgrounds that change with the weather
✅ One-tap shareable weather cards for social media
✅ Air Quality Index, UV Index, Sunrise/Sunset
✅ Dark mode & °C/°F toggle
✅ Geolocation, recent searches & a custom temperature chart

🔗 Live demo: <PASTE YOUR NETLIFY URL HERE>

💡 What I learned:
• Using the Web Speech API for hands-free voice search
• Generating shareable branded images with the Canvas API
• Async/await with fetch() and Promise.all() for parallel API calls
• Working with localStorage to persist user preferences
• Drawing custom charts on HTML5 Canvas (no libraries!)
• Building responsive glassmorphism UI with pure CSS

This is just the beginning of my web-dev journey. Open to feedback! 💬

#WebDevelopment #JavaScript #100DaysOfCode #FrontendDev #LearningInPublic
```

**Pro tips for the post:**
- 📸 Record a 30-second screen recording of yourself using voice search — videos get 5× more reach on LinkedIn
- 🏙️ Post one of the generated share cards alongside a screenshot of the live app
- 🏷️ Tag your college / mentor / community — invites comments
- 💬 Reply to every comment in the first 2 hours (boosts LinkedIn algorithm)
- 📌 Pin the post to your profile

---

## 🛠️ Customization Ideas (next steps)

- Multi-day radar loop with a timeline scrubber instead of fixed play/pause
- Push notifications when a smart alert triggers (needs a service worker + backend)
- Convert to a PWA (Progressive Web App) — installable on phones
- Weather-based outfit/activity suggestions using simple rule-based logic
- Historical comparison ("5° warmer than this time last year") via Open-Meteo's archive API
- Accounts + cloud sync so favorites follow you across devices

---

## 📚 APIs Used

- **Open-Meteo Forecast** (incl. moon phase & 16-day forecast) — https://open-meteo.com/en/docs
- **Open-Meteo Geocoding** — https://open-meteo.com/en/docs/geocoding-api
- **Open-Meteo Air Quality** — https://open-meteo.com/en/docs/air-quality-api
- **RainViewer** — free precipitation radar tiles, no key required — https://www.rainviewer.com
- **Leaflet** — open-source map rendering library — https://leafletjs.com
- **Web Speech API** (browser built-in) — voice search, no key required
- **Canvas API** (browser built-in) — temperature chart & shareable image card

All free, no API key required. 🎉

---

Built with ❤️
