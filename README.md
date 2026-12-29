# Om Zala — Portfolio

A portfolio that is one continuous 3D trip: it lifts off from the white salt desert of Kutch at moonrise, shows the work in orbit over the lights of India, comes home in one long zoom from the whole Earth down to Vadodara, passes the city as a small island in the clouds, and lands back on the salt at sunrise. Built with React, Vite, Three.js and Framer Motion.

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
- **Hero**: the name as standing 3D letters, a full moon with its real seas and craters, and a crust of salt polygons that swells under the pointer and carries rings. Drag sideways to turn the name, all the way round on a phone, and tap a letter to make it spin. Flamingos cross the Moon, because the Rann is where they nest. Bandit watches the pointer, blinks, waves and does a flip when poked. On tall screens the name stacks at an angle and Bandit hovers beside it.
- **The climb**: Bandit lifts off, the crust breaks up underneath, and the camera rises through the clouds to the edge of space, past the Statue of Unity, the Burj Khalifa, Everest and the highest skydive. Each goes by just as the altimeter reads its height.
- **About**: the heading, taken literally. "From the first schema to the last pixel" is a pinned stage where the four layers of a product (the schema, the APIs, the interface and the AI) drop onto one another in 3D as you scroll, each with its own words. After it come Vadodara's local time, a log of experience from the resume with a mission patch for each entry, an AI avatar powered by Gemini that answers in Om's voice, and the toolbelt: solid 3D tiles with real physics (matter-js) resting on the Kármán line, with a Zero-G switch. On a phone the tiles slide whichever way it is tipped. Bandit looks over the top of the chat card, thinks when it does and waves when it answers. The chat includes follow-up context, suggested questions, retry, reset and a resume download. Its transcript scrolls internally and passes scrolling back to the page at either edge.
- **Work**: all nine projects circle under the heading, to spin or to pick from; under the pointer the ring waits. Then the first one comes forward onto a pinned stage and the rest drop away. Each project has its own 3D miniature on a chunk of the desert, built from three props that stand for the project's three features. Pointing at a feature lights up its prop, dragging turns the miniature, and the list of names beside it is an index you can click, filter or walk with the keyboard. On phones the story keeps to the bottom of the screen, the miniature fills the gap above it, and a row of ticks shows how far along you are.
- **Space Scavenger** (arcade): a 3D Three.js game with a procedural nebula sky and particle effects. Anyone can launch straight away, no name needed. Steer Bandit's fighter with the mouse, touch or arrow keys and chain scrap into combos. Every 25 seconds the flight warps into the next sector, and each one changes the rules: the Asteroid Belt, the Ion Nebula (double scrap, homing ion mines), the Wreckage Field (rings to thread, spinning girders) and the Meteor Storm, then round again, faster. Power-ups switch things up mid-flight (Magnet, Overdrive and Chrono), and near misses, cores and cleared sectors all score. Red warning rings show where each hazard will cross your path, and the frame rate is paced to the screen so the flight stays smooth on integrated graphics and high-refresh displays. After a flight, pilots see where it would place and can claim it under a callsign to join the **Top pilots** leaderboard.
- **The mothership**: Bandit's Trash Panda, built around the same helmet Bandit wears, with Bandit waving from the bridge. It cruises past the Earth and the Moon, and can be turned round by hand.
- **The way home**: the whole Earth fills the screen, then India, then Gujarat inside its border, then Vadodara itself with a pin on it, in one even zoom. The city, its landmarks and the names on the way down stay sharp at every height. It ends in the clouds over the city.
- **The arrival**: out of those clouds comes Vadodara as an island, with Laxmi Vilas Palace, a banyan (the tree the city is named after) and an auto-rickshaw. Every January all of Gujarat flies kites from its roofs, so the sky is full of them from here down to the ground, and Bandit is flying one too.
- **Contact**: at sunrise. A message that has been sent goes up as a kite of its own, and is still there over the name at the end of the page. Copy-to-clipboard email, a WhatsApp CTA for +91 63513 94635, links, and a form that sends messages to omzala635@gmail.com through server-side SMTP.
- **Footer**: mostly empty on purpose. The camera comes down to the name and Bandit lands in it.

The **altimeter** in the corner is the progress bar and the way back to the top: it reads your height above the ground at real landmarks, from the clouds to the Moon and down to Vadodara again. On phones it reads out in the header, where it covers nothing.

On phones the **menu** is a departures board: every stop on a flap of its own, with the height the altimeter will read on getting there. Across the page: even smooth scrolling, a custom cursor with contextual labels, magnetic buttons, and headings that swing up off the ground word by word.

## Solid things

Whatever you can press or read from is a solid block: a face in `--slab` and the side wall in `--wall` that shows below it. A button goes down when it is pressed. The face and the wall are two layers (`.btn::before` and `::after`), so only transforms move.

Pieces of the page can also be given a body with `useSway` (`src/lib/sway.js`): they lean towards the pointer, or with the phone in the hand, and tip a little on their way through the screen. The patches in the log are the clearest case.

A phone says how it is being held through `src/lib/tilt.js`. The 3D scenes lean with it and the toolbelt's tiles slide. Android phones simply report it. An iPhone needs its owner's permission, which has to come from a tap, so there a **Tilt** switch appears beside Zero-G. None of this runs with `prefers-reduced-motion`.

## Colours and type

The palette is moonrise over the salt (periwinkle, rose, white) with the two old dyes of Kutch: indigo for ink and night, madder red for the accent. Page colours are tokens at the top of `src/styles.css`; the sky and lights for each part of the journey are in `src/three/world/palette.js`. Everything is set in Mona Sans (SIL Open Font License, bundled through Fontsource), one variable font used at two widths: wide and heavy for headings, the 3D letters and the solid tiles, regular for text.

## Sharp and smooth

- **Every scene is drawn at the screen's own resolution**, up to 2 dots per CSS pixel (2.25 on phones). Sharpness is not traded for speed as you scroll: behind the opening curtain the world draws its busiest view a few times, and settles then how sharp this device can draw it at 60 frames a second (`src/lib/ticker.js`). A device that still falls behind gives up reflections first, and resolution only after that.
- **Edges and shadows are worked out, not sampled**, where that is possible: the cracks in the salt, the Moon's rim and the border of Gujarat are computed per pixel, so they stay crisp at any size.
- **Baked shading.** How much sky each point of a model can see is worked out once (see "Adding a project") and stored as one byte per point. It is what makes the miniatures, Bandit and the mothership look solid, and costs nothing to draw.
- **One canvas** behind the page draws the desert, the Earth, Bandit and the project miniatures. The arcade, the mothership and the toolbelt have their own, and only run while they are on screen. One frame loop drives them all. The world rests during a flight in the arcade and draws at half rate in orbit when nothing is moving.
- **Browsers without a graphics card** get a rougher picture while something moves and the sharp one as soon as it stops.
- **Motion lives in shaders.** The crust, clouds, stars, flamingos and kites move in the vertex shader; JavaScript only sets a few numbers per frame.
- **The opening is the heaviest view there is**, at about 120 draw calls and 220,000 triangles, and it is the one that gets timed behind the curtain. Keep anything new lighter than that and it will run wherever the opening does. The ring of nine projects, the busiest of the others, is at about 110 and 185,000.
- **The Earth's pictures load in the order the trip needs them**, after the page has opened. One that is missing leaves the coarser one beneath it showing. Phones get smaller copies.
- **A phone's address bar changes nothing.** The canvas is as tall as the screen without the bar, and shots are framed for the part that shows with it, so the picture is never resized mid-scroll. For the same reason use `svh` and container queries on phones, not `vh` and `max-height` media queries.
- **Avoid `backdrop-filter` and `mix-blend-mode`** on anything above the world. It moves constantly, so the browser would redo the effect on every frame. Use a near-solid background, and animate only `transform` and `opacity`.

## How scrolling feels

One set of rules, in `src/lib/scroll.js`, so that the page moves at the same speed everywhere:

- One notch of a mouse wheel goes the same distance in every browser, and the page never gets more than about half a screen ahead of what is on show, however hard the wheel is spun. Phones and trackpads keep their own feel.
- Links and arrows glide at a steady pace. A link to somewhere more than about two screens away fades out and in at the other end instead of racing past everything in between.
- Scenes are spaced by how much there is to see: 0.55 of a screen for each layer in About, 0.8 for each project, and 3.6 screens for the way home, where every step of the scroll brings the ground closer by the same share (`approachAt` in `src/lib/journey.js`).
- Scrolling is smoothed once, by Lenis. Scroll-linked motion should read the scroll position directly: a spring on top makes it trail behind the page.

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

- `src/data.js`: projects, the layers in About, experience, filters, contact details, toolbelt and Bandit's lines.
- `src/main.jsx`: page composition, smooth scrolling and in-page link handling.
- `src/sections/`: `Hero`, `About`, `Work`, `Arcade`, `Mothership`, `Origin` (the way home), `Arrival` (the island) and `Contact` (plus the footer).
- `src/components/`: header and menu, cursor, loader, altimeter, the heights passed on the climb (`Climb.jsx`), mission patches (`Patch.jsx`), Gemini chat (`Terminal.jsx`), toolbelt physics, the flat drawings of Bandit and shared motion helpers (`ui.jsx`).
- `src/lib/journey.js`: turns the scroll position into a chapter number, 0 to 7, and says how high the camera is in each. The world, the header and the altimeter are all keyed to it.
- `src/lib/scroll.js`: the scrolling rules above. `src/lib/ticker.js`: the frame loop and the sharpness of every canvas. `src/lib/sway.js`, `src/lib/tilt.js` and `src/lib/turn.js`: pieces that lean, how the phone is held, and dragging a model round.
- `src/three/World.jsx` mounts the 3D world, and `src/three/world/world.js` runs it: camera path, moods, arrival and Bandit's part. Its cast is in the files beside it: `sky.js` (sky, Moon, Sun, stars), `orbit.js` (the Earth from any height, with `imagery.js` loading its pictures), `salt.js`, `shade.js` (shadows on the salt), `name.js`, `flock.js` (the flamingos), `clouds.js`, `bandit.js`, `showcase.js` (the stack in About, the ring of projects and the project stage) and `arrival.js` (the island and the kites). `live.js` holds what the page tells the world each frame.
- `src/three/world/miniatures/`: the nine project miniatures (`index.js`), the stack and Vadodara (`sets.js`), and the modelling kit they are all built with (`kit.js`).
- `src/three/stage.js`: shared renderer setup and lighting for the scenes with their own canvas.
- `src/three/ship.js` models the mothership and `src/three/mothership.js` flies it. `src/three/toolbelt.js` draws the solid tiles.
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
node scripts/bake-shading.mjs miniatures
```

Add the `id` of a miniature (`node scripts/bake-shading.mjs miniatures anvee`) to do only that one again and keep the rest. The stack in About is `stack` and Vadodara is `home`.

Tests check that every project has a miniature, that the shading fits, and that the model stays clear of the filters and the title on phones. After changing `src/three/ship.js`, run the same script with `ship`. Bandit is sculpted by `scripts/bake-bandit.mjs` (it also needs `meshoptimizer`).

### Where the pictures come from

All of them are credited in the footer, which their licences ask for.

- **Gujarat and Vadodara from above**: Sentinel-2 satellite pictures from [ESA WorldCover](https://esa-worldcover.org/) (CC BY 4.0). © ESA WorldCover project, contains modified Copernicus Sentinel data (2021). Five squares centred on the city, from 32 km to 3,400 km across, cleaned up and brought to one set of colours.
- **The rest of the globe and its clouds**: [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0), recoloured to match.
- **City lights**: VIIRS night-time pictures by the [Earth Observation Group](https://eogdata.mines.edu/), Payne Institute, Colorado School of Mines.
- **The Moon**: the LROC mosaic by NASA/GSFC/Arizona State University.
- **The border of Gujarat and the coastlines**: [Natural Earth](https://www.naturalearthdata.com/) (public domain).

Everything else is modelled in code.

## Browser checks

```sh
npm run test:e2e
npm run test:api
```

The Playwright configuration uses locally installed Google Chrome. To use another Chromium build, set `PW_CHROMIUM_PATH` to its executable. If another app uses port 5173, set `PW_PORT=5180` before running the browser checks.

The suite covers:

- the opening, the 3D world, and poking Bandit;
- the altimeter, and the header's change to daylight;
- turning the name, spinning a letter, and the heights passed on the climb;
- the stack in About: that its layers come together in order, and that it stays clear of its words at six screen sizes;
- Bandit looking over the chat card, on a laptop and on a phone;
- a phone being tipped, with and without having to ask first;
- the ring of nine projects, and tapping each of them;
- the island and its caption at six screen sizes, and a sent message going up as a kite;
- the zoom down to Vadodara: that it is even, and that the pin, the landmarks and the card stay clear of each other at four screen sizes;
- that the picture never jumps where one 3D scene gives way to the next;
- that every scene is drawn at the screen's full resolution, and that a notch of the wheel goes the same distance everywhere;
- chat follow-ups, retries, reset, safe text rendering, mobile layout and scroll handoff (with and without reduced motion);
- Gemini request grounding, validation, secret handling, timeouts and throttling using mocked provider responses;
- the toolbelt physics;
- the project stage: scrolling, picking by name, filters, keyboard use, feature highlights, and its fit at ten desktop and tablet sizes and seven phone sizes, upright and sideways;
- that every project has a miniature, and that the baked shading of the miniatures and the mothership fits;
- a full arcade flight, from nameless launch to claiming a spot on the leaderboard, and a start-up on a busy browser;
- SMTP contact validation, fixed recipients, reply addresses, provider errors and throttling;
- contact submissions, retries, WhatsApp and social links;
- turning the mothership;
- mobile navigation, and that the menu's heights are the ones the altimeter reads;
- horizontal overflow at six widths, and a phone's address bar coming and going;
- dropped downloads, a lost graphics card and rejected shaders;
- reduced motion and the version without WebGL.

Screenshots are written to `test-results/`.
