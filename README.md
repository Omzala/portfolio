# Om Zala — Portfolio

A portfolio that is one continuous 3D trip: it lifts off from the white salt desert of Kutch at moonrise, shows the work in orbit over the lights of India, and lands back on the salt at sunrise. Built with React, Vite, Three.js and Framer Motion.

## Run locally

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173). Add `?nointro` to skip the opening while developing, and `?quality=high` to see the full picture on a machine without a GPU.

## Build and preview

```sh
npm run build
npm run preview
```

On Vercel, pick Vite, use `npm run build`, and set the output directory to `dist`. Vercel also deploys the Node functions in `api/`. A plain static host serves the portfolio, but needs a separately hosted backend for the contact form, Gemini chat and global leaderboard.

## What's on the page

Scrolling flies the camera, so every section has a place in the journey:

- **The opening**: a thread of light grows along the horizon as the 3D scenes load, then the dark parts above and below it. The five letters of the name rise out of the salt and **Bandit**, a raccoon astronaut, drops in to stand in the word space.
- **Hero**: the name as standing 3D letters, a full moon with its real seas and craters, and a crust of salt polygons that swells under the pointer and carries rings. Bandit watches the pointer, blinks, waves and does a flip when poked. On tall screens the name stacks and Bandit hovers beside it.
- **The climb**: Bandit lifts off, the crust breaks up underneath, and the camera rises through the clouds to the edge of space.
- **About**: a short introduction with Vadodara's local time, a log of experience from the resume, an AI avatar powered by Gemini that answers in Om's voice, and the toolbelt: solid 3D tiles with real physics (matter-js) resting on the Kármán line, with a Zero-G switch. The chat includes follow-up context, suggested questions, retry, reset and a resume download. Its transcript scrolls internally and passes scrolling back to the page at either edge.
- **Work**: a pinned stage in orbit. Each project has its own 3D miniature on a chunk of the desert, built from three props that stand for the project's three features. Pointing at a feature lights up its prop, dragging turns the miniature, and the list of names beside it is an index you can click, filter or walk with the keyboard. On phones the story keeps to the bottom of the screen and the miniature fills the gap above it.
- **Space Scavenger** (arcade): a 3D Three.js game with a procedural nebula sky and particle effects. Anyone can launch straight away, no name needed. Steer Bandit's fighter with the mouse, touch or arrow keys and chain scrap into combos. Every 25 seconds the flight warps into the next sector, and each one changes the rules: the Asteroid Belt, the Ion Nebula (double scrap, homing ion mines), the Wreckage Field (rings to thread, spinning girders) and the Meteor Storm, then round again, faster. Power-ups switch things up mid-flight (Magnet, Overdrive and Chrono), and near misses, cores and cleared sectors all score. Red warning rings show where each hazard will cross your path, and the frame rate is paced to the screen so the flight stays smooth on integrated graphics and high-refresh displays. After a flight, pilots see where it would place and can claim it under a callsign to join the **Top pilots** leaderboard.
- **The mothership**: Bandit's Trash Panda cruises past, with the Earth and the Moon behind it.
- **Contact**: at sunrise. Copy-to-clipboard email, a WhatsApp CTA for +91 63513 94635, links, and a form that sends messages to omzala635@gmail.com through server-side SMTP.
- **Footer**: mostly empty on purpose. The camera comes down to the name and Bandit lands in it.

The **altimeter** in the corner is the progress bar and the way back to the top: it reads your height above the desert at real landmarks, from the clouds to the Moon. Across the page: Lenis smooth scrolling, a custom cursor with contextual labels, magnetic buttons and word-by-word heading reveals.

## Colours and type

The palette is moonrise over the salt (periwinkle, rose, white) with the two old dyes of Kutch: indigo for ink and night, madder red for the accent. Page colours are tokens at the top of `src/styles.css`; the sky and lights for each part of the journey are in `src/three/world/palette.js`. Headings and the 3D letters are Rozha One and text is Hind Vadodara, both by the Indian Type Foundry (SIL Open Font License), bundled through Fontsource.

## Keeping it smooth

- **One canvas** behind the page draws the desert, the Earth, Bandit and the project miniatures. The arcade, the mothership and the toolbelt have their own, and only run while they are on screen.
- **One frame loop** (`src/lib/ticker.js`) drives them. The world rests during a flight in the arcade and draws at half rate in orbit when nothing is moving.
- **Render scale adapts.** The world never draws more than about three million pixels, and if frames keep averaging under 48 fps the scenes step down in resolution. A step that doesn't help is undone. Browsers without hardware acceleration get a version without shadows and reflections. The arcade paces itself separately.
- **Motion lives in shaders.** The crust, clouds, stars and city lights move in the vertex shader; JavaScript only sets a few numbers per frame.
- **Scrolling is smoothed once**, by Lenis. Scroll-linked motion should read the scroll position directly: a spring on top makes it trail behind the page.
- **A phone's address bar changes nothing.** The canvas is as tall as the screen without the bar, and shots are framed for the part that shows with it, so the picture is never resized mid-scroll. For the same reason use `svh` and container queries on phones, not `vh` and `max-height` media queries.
- **Avoid `backdrop-filter` and `mix-blend-mode`** on anything above the world. It moves constantly, so the browser would redo the effect on every frame. Use a near-solid background, and animate only `transform` and `opacity`.

## Contact email and WhatsApp

The contact form posts to `POST /api/contact`. Nodemailer sends the visitor's name, email and message to **omzala635@gmail.com**. The authenticated SMTP account is the sender; the visitor's address is `Reply-To`, so replying to a notification reaches the visitor. The recipient cannot be changed by a submitted request. The WhatsApp button opens `https://wa.me/916351394635`.

1. Enable 2-Step Verification for `omzala635@gmail.com` and create a [Google App Password](https://support.google.com/accounts/answer/185833). Use the App Password, not the normal Google account password.
2. Add these server-only values to `.env.local` (see `.env.example`):

   ```dotenv
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_SECURE=true
   SMTP_USER=omzala635@gmail.com
   SMTP_PASS=your-google-app-password
   ```

3. Restart `npm run dev`. For production, add the same values to the Vercel project's environment variables and redeploy. Never prefix SMTP credentials with `VITE_` or commit them. `SMTP_FROM` is optional and defaults to `SMTP_USER`; other providers may require a verified sender address and port 587 with `SMTP_SECURE=false` (STARTTLS is required).
4. Submit a message and check the receiving inbox (including spam). Automated tests mock SMTP and do not send real email. SMTP acceptance confirms the provider accepted the message; final inbox delivery still depends on the provider.

The form requires a name, reply email and message. It disables repeat submissions while sending, clears fields only after SMTP acceptance, and preserves the message on errors. Missing credentials or SMTP failures show an error with email/WhatsApp alternatives. Validation, a hidden bot-trap field, encrypted SMTP connections and a best-effort limit of three attempts per 10 minutes per IP per server instance are included. The in-memory limit is not shared across serverless instances; stronger public-site protection can be configured at the hosting layer.

## Gemini chat

1. Create a key in [Google AI Studio](https://aistudio.google.com/api-keys).
2. Add `GEMINI_API_KEY=your-key` to `.env.local`, then restart `npm run dev`. Keep this server-only: never use a `VITE_` prefix. See `.env.example`; both `.env` and `.env.local` are ignored by Git.
3. For the deployed site, set `GEMINI_API_KEY` in the Vercel project's environment variables and redeploy. No MongoDB configuration is needed for chat.
4. Optionally set `GEMINI_MODEL` to change the model. The default is `gemini-3.5-flash-lite`, a stable text model listed in [Google's model documentation](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite). Requests use the [Gemini generateContent API](https://ai.google.dev/gemini-api/docs/generate-content/text-generation).

`POST /api/chat` sends the verified resume facts in `api/_lib/om-profile.js`, project/contact data from `src/data.js`, the visitor's question and up to six recent exchanges to Gemini. Instructions require first-person answers grounded in that profile, honest handling of unknown details and disclosure that the avatar is AI. When the PDF changes, update `om-profile.js` too; the PDF is not re-parsed at runtime. Conversations are kept only in the current page's memory and are sent to Google to generate replies.

The API validates message/history sizes and roles, times out upstream requests, hides provider errors and applies a best-effort limit of 12 requests per minute per IP per server instance. This in-memory limit is not shared across serverless instances; use hosting-level rate limits and Google quota controls for a public deployment if needed. Missing keys or provider failures show a retryable error rather than a fabricated AI response.

## The leaderboard

The leaderboard lives in MongoDB and is served by the Vercel functions in `api/`.

### Setup

1. Create a MongoDB database. On Vercel, add the **MongoDB Atlas** integration (Storage / Marketplace), which sets `MONGODB_URI`. Elsewhere, use any MongoDB 5.0+ connection string.
2. Optionally set `PILOT_COOKIE_SECRET` to a long random string, and `MONGODB_DB` to pick the database name (default `arcade`). See `.env.example`.
3. For local development, put the same values in `.env.local`. `npm run dev` serves the `api/` functions itself, so no extra tooling is needed. Restart the dev server after editing a function.

Collections and indexes are created on first use.

### How it works

- **Cookies identify pilots.** The first flight sets `sc_pilot`, a signed, HttpOnly, SameSite=Lax cookie holding a random pilot id. It lasts a year and renews on every flight. There are no accounts and no sign-up. A tampered cookie is ignored.
- **Play first, name later.** `POST /api/runs` starts a flight and the server starts timing it. `PATCH /api/runs` lands it with the score. The flight is stored *unclaimed*, and the response says where it would place. `POST /api/claim` puts a callsign on it and enters it into the boards. Unclaimed flights are deleted after 24 hours.
- **Board rules.**
  - Each pilot appears once per board, with their best claimed flight.
  - Ranking is competition style (1, 1, 3): equal scores share a rank, and the earlier score is listed first.
  - There are three boards: **All time**, **This week** (resets Monday 00:00 UTC) and **Today** (resets 00:00 UTC).
  - Callsigns are unique, ignoring case. Claiming under a new callsign renames the pilot everywhere.
- **Gamification.**
  - Medals for the top three.
  - Score tiers: Rookie, Cadet, Pilot, Ace and Legend, plus how far it is to the next tier.
  - Personal-best detection.
  - A projected rank before claiming, and rank movement after claiming ("Up 4 places").
  - Your own row, even when you're outside the top 10.
  - Points needed to pass the pilot above you, and a top-% percentile once a board has 10+ pilots.
- **Anti-cheat.**
  - The server rejects a score that is impossible for the flight's length.
  - The flight length is measured on the server, not reported by the client.
  - Each pilot can start at most 12 flights a minute.
  - A pilot can only land or claim their own flights.

`GET /api/leaderboard?period=all|week|day` returns the top 10, the total number of pilots, when the board resets, and the visitor's own standing.

Without a database (a plain static host, or no `MONGODB_URI`), the arcade runs the same flow against the visitor's browser storage, and the board is labelled "This device". Set `VITE_API_BASE` to serve the API from a different path.

## Code map

- `src/data.js`: projects, experience, filters, contact details, toolbelt and Bandit's lines.
- `src/main.jsx`: page composition, smooth scrolling and in-page link handling.
- `src/sections/`: `Hero`, `About`, `Work`, `Arcade`, `Mothership` and `Contact` (plus the footer).
- `src/components/`: header, cursor, loader, altimeter, Gemini chat (`Terminal.jsx`), toolbelt physics, the flat drawings of Bandit and shared motion helpers (`ui.jsx`).
- `src/lib/journey.js`: turns the scroll position into a chapter number, 0 to 6. The world, the header and the altimeter are all keyed to it.
- `src/three/World.jsx` mounts the 3D world, and `src/three/world/world.js` runs it: camera path, moods, arrival and Bandit's part. Its cast is in the files beside it: `sky.js` (sky, Moon, Sun, stars), `earth.js`, `salt.js`, `name.js`, `clouds.js`, `bandit.js` and `showcase.js` (the project stage). `live.js` holds what the page tells the world each frame.
- `src/three/world/miniatures/`: the nine project miniatures (`index.js`) and the modelling kit they are built with (`kit.js`).
- `src/three/stage.js`: shared renderer setup and lighting for the scenes with their own canvas.
- `src/three/scavenger.js`: the arcade engine, with no React inside. Its models and sky are in `scavenger-art.js`, its particles in `scavenger-fx.js`, and the sector and power-up rules it shares with the UI in `src/lib/arcade.js`.
- `src/lib/leaderboard.js`: the leaderboard client (API calls, tiers, and the this-device fallback).
- `api/chat.js`, `api/_lib/om-profile.js`: Gemini endpoint and verified resume context.
- `api/contact.js`: SMTP contact endpoint; credentials are read only on the server.
- `api/leaderboard.js`, `api/runs.js`, `api/claim.js`: the leaderboard functions. Shared code is in `api/_lib/`: the MongoDB connection, the pilot cookie, board rules and HTTP helpers.
- `src/styles.css`: theme tokens, layout, animation and responsive rules.

The page works without WebGL, as the same trip painted in CSS. That version also takes over when a graphics driver turns the shaders down, or when the browser takes the graphics card away from the page and doesn't give it back. With `prefers-reduced-motion`, the opening, smooth scrolling, physics and everything that moves by itself are turned off; the picture then changes only with the scroll position.

### Adding a project

Add it to `projects` in `src/data.js` with exactly three `features`, then add a miniature with the same `id` to `src/three/world/miniatures/index.js`: a function that builds parts for features 0, 1 and 2 (and -1 for the setting). Then bake its shading, or it will look flat:

```sh
npm install --no-save three-mesh-bvh
node scripts/bake-shading.mjs
```

Tests check that every project has a miniature, that the shading fits, and that the model stays clear of the filters and the title on phones. Bandit is sculpted by `scripts/bake-bandit.mjs` the same way (it also needs `meshoptimizer`).

### Where the pictures come from

City lights are from [GeoNames](https://www.geonames.org/) (CC BY 4.0, credited in the footer) and coastlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain). The Moon's texture is drawn from the real positions of its seas and main craters. Everything else is modelled in code.

## Browser checks

```sh
npm run test:e2e
npm run test:api
```

The Playwright configuration uses locally installed Google Chrome. To use another Chromium build, set `PW_CHROMIUM_PATH` to its executable. If another app uses port 5173, set `PW_PORT=5180` before running the browser checks.

The suite covers:

- the opening, the 3D world, and poking Bandit;
- the altimeter, and the header's change to daylight;
- chat follow-ups, retries, reset, safe text rendering, mobile layout and scroll handoff (with and without reduced motion);
- Gemini request grounding, validation, secret handling, timeouts and throttling using mocked provider responses;
- the toolbelt physics;
- the project stage: scrolling, picking by name, filters, keyboard use, feature highlights, and its fit at eight desktop and seven phone sizes, upright and sideways;
- that every project has a miniature with matching baked shading;
- a full arcade flight, from nameless launch to claiming a spot on the leaderboard, and a start-up on a busy browser;
- SMTP contact validation, fixed recipients, reply addresses, provider errors and throttling;
- contact submissions, retries, WhatsApp and social links;
- mobile navigation;
- horizontal overflow at six widths, and a phone's address bar coming and going;
- dropped downloads, a lost graphics card and rejected shaders;
- reduced motion and the version without WebGL.

Screenshots are written to `test-results/`.
