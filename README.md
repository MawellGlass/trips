# Trip Planner v2

A reusable trip planner: a **phone app for each trip** (itinerary, bookings, budget, packing, phrasebook,
games, safety info — works offline) and **Trip Studio**, a web app where you create and edit trips with forms.
No code, no AI needed. The original `Europe-2026-Trip` folder is untouched and still powers the live Europe site.

## Where it lives

- **Live:** https://mawellglass.github.io/trips/ — Trip Studio. Each trip's app is at `https://mawellglass.github.io/trips/<trip>/`.
- **Repo:** https://github.com/MawellGlass/trips — the repo *is* the website (GitHub Pages serves `main` as-is).
  Every Studio save builds the trip app in your browser and commits source + app in one commit; it's live in ~20–60 s.
  No build server, no Actions, nothing to maintain.
- **Separate from Europe 2026:** that planner keeps its own repo (`europe-2026-trip`), URL, phone app, storage and offline cache.

| | On the web (recommended) | On this computer |
|---|---|---|
| Start | open the live URL above | `node trip.js studio` → http://127.0.0.1:8790/ (in a clone of the repo) |
| Saving | Settings → paste a GitHub token once per browser | saves to `trips/`, rebuilds `<trip>/` |
| Publish | automatic on save | `git push` |
## Using Trip Studio

1. **＋ New trip** — name, departure date, who's going (any number of people, optionally in groups/families,
   with diets/allergies), and the route as city + country + nights. 220 countries are recognised; currency,
   language, plug types, tipping, tap-water advice and emergency numbers come from the country.
2. Studio generates the whole trip: day-by-day skeleton, flights/stays/transport to book (rooms per group),
   budget lines in local currencies, packing list (shared items once per group), Help tab, phrasebook, games.
3. Edit any section with forms: Overview (name, colors, passcode, currencies, shift all dates), People & groups,
   Route, Day by day (tag items with who they're for), Flights, Stays, Transport, Dining, Tickets, Shopping,
   Decisions, Budget (who paid / split), Packing, Languages, Games content, Help & safety, Advanced (raw JSON).
4. **👁 Preview** shows the real trip app with your unsaved edits (phone size, any pretend date).
5. **💾 Save & publish** (or Ctrl+S). Unsaved edits are kept as a browser draft if you close the tab.
6. **⧉ Copy as new trip** on any trip card reuses its people and route for next year's trip.

## Groups and multiple travelers

- **People** belong to optional **groups** (e.g. "Rivera family", "Chen family").
- **Packing**: a tick box per person; "shared" items are one for everybody or one per group; a
  "Whose list" filter (everyone / a group / a person).
- **Who-tags** on itinerary items, flights, dining and hotel rooms; a **👤 Viewing as** picker (3+ people)
  dims plans that don't involve you and defaults your packing view.
- **Budget**: "Paid by" + "split between" (everyone equally, by headcount, or one group/person) and a
  **🤝 Who owes whom** panel with the fewest transfers to settle up. On by default with 2+ groups.
- **Games**: pick any two people or teams per match; a 🏆 Leaderboard counts every matchup.

## Languages and currencies

- **16 hand-written phrase packs**: French, Italian, German, Swiss German, Spanish, Portuguese, Dutch, Greek,
  Japanese, Korean, Chinese, Thai, Croatian, Turkish, Czech, Polish (47 phrases + pronunciation, etiquette tips,
  menu decoder, taxi card, panic-attack lines).
- **Any other language**: Studio → Languages → *Add a language* drafts a full pack with machine translation
  (romanized pronunciation for non-Latin scripts). Review it, save it, and every future trip can use it.
  Drafts show a "double-check" note in the app. Example included: Swahili (draft).
- **Diet cards** adapt to the diets you enter (pescatarian, vegetarian, vegan, gluten-free, nut/shellfish
  allergy, no pork/halal/kosher, dairy).
- **Any currency** (all ISO codes): symbols and names come from the browser; live exchange rates with an
  offline fallback; low-value currencies (¥, ₫, ₩) get sensible "quick math".

## Saving from a browser (one-time per browser)

Trip Studio → **Settings** → paste a GitHub **fine-grained token**: GitHub → Settings → Developer settings →
Fine-grained tokens → Generate → Repository access: *only* `trips` → Permissions: **Contents: Read and write**.
It's stored only in that browser. On each phone, open the trip's app and *Add to Home Screen*; the in-app ☁ sync
(ticks, budget, games) uses the same kind of token, and the app can share a setup link with your travel partners.

To publish this engine somewhere else: fork/copy the repo, edit `site.json` (owner/repo/branch), enable
Pages → *Deploy from a branch* → `main` / root.
Privacy: trip files are public in a public repo. A trip **passcode** (Studio → Overview) hides the app
from casual visitors but is not encryption — keep passport/card numbers out of trips. The in-app
🔒 Private info and 🎟 Ticket wallet stay on each phone and are never uploaded.

## Command line (optional)

| Command | What it does |
|---|---|
| `node trip.js studio [port]` | Run Trip Studio locally |
| `node trip.js new [--outline f.json]` | Create a trip from questions or an outline file |
| `node trip.js check <trip>` / `build <trip>` / `preview <trip>` | Validate / build / serve one trip |
| `node trip.js build-all` | Rebuild every trip app in place (after engine changes), then `git push` |
| `node trip.js geocode <trip>` / `rates <trip>` | Refresh weather coordinates / fallback exchange rates |
| `node trip.js list` | List trips |

## Folder layout

```
trip.js                 command line
studio/                 Trip Studio web app (index.html, studio.js, editors.js, languages.js)
engine/
  render.js             the trip app renderer (runs in Node and in the browser for previews)
  config.js games.js scaffold-core.js   shared logic (Node + browser)
  build.js site.js scaffold.js validate.js   Node-only: build one trip, build the site, local server
  countries.json        220 countries: currency, languages, emergency numbers, plugs, volts, driving side, tipping, water
  city-lang.json        cities whose language differs from the country default (Geneva → French…)
  phrase-packs/         _core.json (shared phrase list) + one JSON pack per language
  games-defaults.json   generic game content; games-client.js, calm-client.js, *.css, assets/
trips/<trip>/           trip.config.json, trip-data.json, lang-data.json, games-data.json, gate.json
<trip>/                 the built trip app (index.html, sw.js, manifest) — what GitHub Pages serves
trips.json, site.json   trip list + which repo this site is
```

## Data reference (for the Advanced editor)

`trip.config.json`: `appName`, `people[{id,name,group?,diet?}]`, `groups[{id,name}]`, `homeCurrency`,
`currencies[{code,where}]`, `cityLang{city:packCode}`, `emergency{number,where,note}`, `theme{accent,background}`,
`hideTabs[]`, `splitCosts`, `reservationName`, `aboutUs`, `languageSkill{code:text}`, `bookingLinks[{match,label,url}]`,
`cityNotes{city:text}`, `weatherFallback{city:[lat,lng]}`, `storagePrefix` (unique per trip on one site).

`trip-data.json`: `meta`, `segments`, `days[{date,dow,city,travel,cities,items[{time,text,status,who?,detail?,place?,lat?,lng?}]}]`,
`flights[{…,who?}]`, `hotels[{…,lat,lng,rooms?[{who,type,conf}]}]`, `trains`, `dining[{…,who?}]`, `tickets`, `shopping`,
`decisions`, `budget{baseCurrency,rates,lines[{cat,label,date,cur,est,actual,paid,status,paidBy?,split?,bucket?}],spend[]}`,
`packing{note,bags,sections[{id,icon,title,hint,items[{id,t,who,qty?,why?,bag?}]}]}`, `help{emergency,basics,consulates,passport,state}`,
`suggestions`, `choices`.

`who` values: omit (everyone) · a person id · a group id · a list of ids · for packing also `shared` / `shared:<groupId>`.
Statuses: `booked confirmed to_book book upgrade tentative payday walk_up optional open later action closed dropped`.
