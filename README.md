# Industriverse I to M

Idea to manufacturing ("I to M"): a workspace for a small or mid-size PCB assembly shop. It takes a product from a description and its pictures, or one customer board from files, to what it costs to make, in three lines: **Teardown**, **Engineering** and **Supply**. Built with React 19, Vite, three.js, lucide-react and jsPDF; a small Node server (or one Vercel Function) holds sign-in, caches and every supplier key.

- Product scope, users and copy rules: [`PRODUCT.md`](PRODUCT.md)
- Design system ("Benchlight": tokens, shell, components): [`DESIGN.md`](DESIGN.md)

## The three lines

| Line | Pages (tabs, in order) | What happens there |
|---|---|---|
| Home | Hub | The three lines and the flow between them, with real counts from the workspace. |
| Teardown | Describe · Teardowns | The first step. Describe a product in a sentence and add its pictures (or upload a board file to house): the agent asks a few questions, plans it, names every part and builds its design, which then opens in Engineering. Teardowns is the library: the packs in `docs/teardowns` (report PDF, pictures, BOM, STEP, Blender, KiCad and Gerber per board, data) and the saved projects. |
| Engineering | Model · Design · Operate · Blocks · Power · Params · Fit · Firmware · Board studio · Board types | The full design of the open product (the Lab, `src/teardown`): the exploded 3D model, the design editor, the simulator, block diagrams, the power tree, parameters, fit and mould, firmware. Then the board work: Board studio (the product's own boards, or a Gerber, `.kicad_pcb`, `.pos`, `ibom.html`, GLB; 2D and 3D; part models) and the board types library. The old Bare board view is part of Board studio now; its address opens Board studio. |
| Supply | Making cost · Product BOM · BOM tool · Saved lists · Part master · Inventory · Purchases · Vendors | What it costs to make. Making cost works it out from the design's data (each part's estimate × quantity, grouped, per unit and for a run, in INR or USD) above the checks and the files to make it; Product BOM lists every part. The BOM tool prices the boards and their components with suppliers into a quotation; saved lists, the part master, stock, purchase orders and vendors sit behind it. |

The Production line (jobs, the 3D SMT line, machines, dispatch) has been removed; its old addresses open Home.

**The workflow, one step at a time.** Every step page carries a flow bar under its title: "Step N of 14", the open product's data (parts, boards, cost per unit, saved state), Back / Next, and a stepper of the 14 steps on one grid, each line's name over its own steps and each step a bar in its line's ink with its number and name (numbers only where the names do not fit; the name is the tooltip). The steps: Describe, Model, Design, Operate, Blocks, Power, Params, Fit, Firmware, Board studio, Making cost, Product BOM, BOM tool, Saved lists (`FLOW` in `src/Teardown.jsx`). Next carries the data where a line hands over: Board studio shows the product's boards (sent once, then selected; also when it is opened from its tab or Search and jump), into the BOM tool it prices the product's BOM as a saved list (or reopens it). Without a product open, the design and cost steps are skipped, so a customer's own board runs Board studio, BOM tool, Saved lists; on Describe, Start writes the plan (questions with ready answers, requirements, blocks, risks), then Next reads "Next: Build the design" and builds it; Model opens when it is done (a failed build shows why and offers Build it again). If the agent is off (no Claude key, or no access code on a hosted copy), the reason sits under Start with Open the sample. Teardowns, Board types, Part master, Inventory, Purchases and Vendors are libraries in the tabs, not steps.

**Real-looking products in 3D.** A part can have rounded corners (`round`: a phone body, its glass, a battery, a camera plateau, a pill-shaped cut-out), a finish (`finish`: glass, polished metal, satin aluminium, gloss or matte plastic, flex film) on the part or on any of its solids (a glass lens in a steel ring), and be a flex cable (`flex`: a ribbon through a path of points, bending and stepping as a real flex does). `src/teardown/components/Viewer3D.tsx` draws them (rounded plates and tubs, ribbons, the finishes), `server/teardown/schema.mjs` offers them to the agent and `sanitize.mjs` keeps them; the old plain box is what the other exports still write. A circuit board whose data says it is dark is drawn with a black solder mask, and a flat flex connector on a board is a low body with no pins through it. The product opens solid, as the real thing looks; See-through housing and the Explode slider show the inside. The agent's instructions (`server/teardown/prompt.mjs`) now say that a named real product ("an iPhone 15") is modelled as it really is, from its published size and what public teardowns show, with 80 to 140 parts and its flex cables, instead of a hobby build from development boards; plans are stored under a new revision so a retyped idea is planned afresh (a plan costs cents). A dense product costs more to build than a simple one.

**The level of detail of every generation.** `DETAIL_STANDARD` in `server/teardown/prompt.mjs` is part of every instruction the agent gets (the single designer, the architect, each builder, the finisher, the integrator): the true outline with rounded corners and finishes, everything a user sees (each button, lens, window, port, opening), every board, module and bracket with a real form, every flex cable and wire as its own routed part, the fasteners, and a part count for the size of product (25 to 45 simple, 45 to 80 medium, 80 to 140 dense), with a short worked example. A team build (`server/teardown/swarm.mjs`) has a fourth role, the **finisher**: the builders each work inside their own box, so after them one agent adds what runs between the sub-assemblies (flex cables, wires, joining screws and brackets, as `link-…` parts) and gives existing parts their look by id (rounded corners, finish, colour, solids), never moving or resizing them; if it fails the build is kept. The checks (`validate.ts`) have **Level of detail**: it passes a model like the reference iPhone and, for a plain one, says what is missing (no cables, square housing, no finishes, mostly plain boxes, too few parts) with the sentence to give the agent. The 3D view also gives a floor to any design, old ones included: housing parts the data left square get eased corners, and a finish is read from the material note (glass, anodised, polished) or the kind of part (a display is glass, a flex is flex film). None of this was run against Claude here (no tokens spent): the team build is tested offline with a stand-in. Expect a detailed build to cost more and take longer than before.

**Operate: the product's own working environment.** The simulator gives each product what it does: a rover drives, a fan spins, a camera sees, a speaker sounds. A product that is used through a touchscreen (a phone, tablet, watch or handheld: `screen` in `src/teardown/lib/abilities.ts`) gets its **working screen** (`src/teardown/components/DeviceScreen.tsx`) on the glass of the 3D model itself, not in a panel beside it: `Viewer3D` pins the screen's element to the display's outward face (`screenFace`, a CSS 3D layer that follows the camera, hidden from behind), so it turns with the model and is tapped there. It has a lock screen, a home screen and apps that work on the simulated hardware (Assistant, Camera, Calculator, Notes, Clock, Torch, Sound, Device, Battery). Nothing runs by itself: switching a product on no longer starts its sound or its camera unless that is what the product is for. A speaker or sound machine plays when on and a camera product shows its view; any other product with a speaker is silent until Play a sound (or the Sound app, or the assistant) starts it, and a product with a screen shows its camera only in its Camera app. The power button on the model wakes and sleeps it, the volume is the simulator's level, the torch lights the flash LED on the model, Device and Battery read the teardown's data, and the phone is shown solid. It is a generic environment drawn for this tool, not a copy of any vendor's system. **The Assistant app is Claude**: `POST /teardown/api/assistant` (`server/teardown/assistant.mjs`, behind the same access code as the other paid endpoints) answers in a sentence or two on the device's screen, knows the device's hardware from the teardown (sent as data), and operates the device through one tool, `device_action` (open an app, torch, volume, save a note, lock); the page carries the actions out. Model `ASSISTANT_MODEL` (default `claude-opus-5-5`, low effort, tool choice auto, the server-side refusal fallback on, with a plain retry where it is not accepted). Each message spends a little Claude credit; nothing is stored. Tested offline with a stand-in (`tests/deviceAssistant.test.mjs`) and in the browser with a stubbed reply, not against Claude.

**The reference iPhone 15.** `npm run teardown:iphone15` (`scripts/teardown-iphone15.mjs`) writes "iPhone 15 (128 GB)" into the saved projects without AI or tokens: laid out by hand from Apple's published dimensions (147.6 x 71.6 x 7.80 mm) and from what public teardown reports show. 62 part lines, 102 pieces: the rounded aluminium frame and matte back glass, the display with the Dynamic Island, the camera plateau with both lens rings, flash and microphone, the two rear camera modules, the TrueDepth strip, battery, the black logic board with its chips (A16 Bionic, Snapdragon X70 and the others as reported or typical), Taptic Engine, speaker, USB-C port, MagSafe coil, buttons, SIM tray, screws, and ten flex cables. It is also **the site's built-in sample** (Open the sample, the Describe preview, Search): the script writes it to `src/teardown/lib/sampleIphone.ts` as well, and `sample.ts` exports it as `SAMPLE`; the earlier Bluetooth speaker sample stays as `SPEAKER_SAMPLE` and opens from its teardown pack (`#sample-speaker`). It says what it is in Details (a reference model, not measured): inside positions are approximate, reported chips are marked inferred, typical ones assumed, costs are rough public estimates.

**The intro.** The front door opens on a pendulum hero (`src/components/ui/pendulum-wipe-hero.tsx`, from 21st.dev, set up in `src/IntroHero.jsx`): a processor charm on a cord swings over the page and wipes it between the question ("Got an idea?") and the answer ("Ready to make."); drag, fling or tap the charm, or use the arrow keys. Under it are the sign-in and the three lines. Inside the workspace the same intro is at `#/intro` (Search and jump: Intro), and it shows once on a browser's first visit to the bare address. The component lives where shadcn puts components (`src/components/ui`, imported as `@/components/ui/…`; `@/` is `src/` in `vite.config.js` and `tsconfig.teardown.json`). It needs React and TypeScript only: it brings its own CSS, so the site has no Tailwind (Tailwind's reset would restyle every page). Its type is the site's Anek Latin, heavy and condensed, instead of the two fonts the original embeds.

**The Model view is laid out like Board studio** (`src/teardown/components/ModelStudio.tsx`). The 3D sits in a panel headed by the product's name, its tag and its facts, with a picker for the whole product or one assembly and Assembled / Exploded. Board studio's tool column is on the stage: full screen, zoom, reset, see-through housing and separate the assemblies. Its camera row (Angled, Top, Front, Side) and hint are along the bottom. Pulled apart, the product shows Board studio's layer panel for its assemblies (`productLayers`: the housing, each circuit board with its parts, and the loose modules by kind), with an eye on each, a Spread slider and Boards only / Housing only / All parts, and a label beside each assembly in 3D. The right panel's Components tab is Board studio's "Identify a component" over the product's component list; Agent and Details are beside it.

**Board studio draws a product's boards as the product has them.** Each component arrives with its look (`partLooks` in `src/teardown/lib/handoff.ts`): its solids, colours, finishes and height, drawn the way the product 3D draws them (`lookBody` in `src/partModels.js`, surfaces from `src/partSurface.js`: eased edges, physical materials, faint edge lines) instead of a body guessed from the footprint name. A board's top is the face that carries its parts, so a motherboard standing in a tower with its parts towards the glass has them on top, not underneath. A dark board (a black motherboard, a phone's logic board) keeps its colour. Mounting holes in a KiCad file are cut through the board instead of drawn as parts. Boards sent before this are drawn again in place (same board, same BOM) when their product is open.

**Board studio shows the open product's boards only.** With a product open, the board lists (Board studio's picker and the Board picker of the Engineering and Supply pages) hold only that product's boards, named by the board alone; other products' boards and the sample return when no product is open.

**Product BOM** is arranged the way the product comes apart (`src/teardown/lib/assemblies.ts`): the housing and its fixings, the loose modules, then each circuit board with the board first and its components in designator order, a group each with its subtotal, the part number and its alternatives on every row, unit and line cost, the gaps marked (a small square: amber for no part number, red for no price), and the checks to read before buying above it (quantity against designators, a designator on two lines, no part number, a description where a part number belongs). **Get supplier prices** asks the distributors the site has keys for (through `/api/compare`, keys on the server) about each line's likely part numbers in turn (`src/teardown/lib/supplierPrices.ts`): only exact part numbers are sent (no family names such as "RV11xx family", no packages or memory standards), and each line shows the best offer for the build quantity the way the BOM tool picks it (the cheapest authorised distributor with enough stock, at the price break), with its seller, stock and time, and the total beside the estimate for the same lines. Answers are kept in the browser for 12 hours; Refresh prices asks again. Locally only DigiKey and Mouser answer today: the Nexar keys and the TME token are empty, and Master Electronics also needs `MASTER_SEARCH_URL`. Money everywhere in the Lab (Details, Product BOM, Making cost, the 3D hover card, the agent's summary) follows the INR / USD switch in the top bar; the files it writes keep US dollars and say so. **Teardowns** lists saved projects one row per product (the newest built design, its earlier versions folded under it), plans that were never built in their own group. **Home** leads with the teardown: the open product with its data, its 14 steps and the next things to do (its 3D model, every part of it, what it costs), the packs with their exploded pictures and the recent products; Engineering and Supply follow.

**One interface.** The Lab draws no bar of its own inside the site: its Export menu sits in the page heading of the product's views and the flow bar carries its product, saved state and New. Its 3D model is a 3D studio of the whole product, staged like Board studio's 3D board: bright ambient, key, rim and under lights with no filmic tone mapping, a contact shadow on an invisible floor, the stage's 24 px grid, fine outlines on every part, the camera kept above the floor. Every circuit board in it (Model, Operate, the start preview) is Board studio's own board: the Lab writes the board as KiCad, Board studio's reader and builder (`parseBlueprint`, `buildBoard` in `src/Board.jsx`) draw it with its package models, pads, tracks and silkscreen, and it is set on the product's board in the board's own axes, so every component sits where the product has it. Selecting a component tints Board studio's body violet; in Operate a running one glows. Hovering a part shows a card beside the cursor (ref and name, part number or package, kind, cost, the board it is on), as Board studio identifies a component; Details with nothing selected is the product's Board studio panel: the facts (size, part lines, pieces, boards, connections, parts cost, each board with its size and component count, the costliest parts) and every component, grouped by board, searchable by ref, part or package; a selected part adds its part number and alternatives, where it sits on its board (side, X/Y in mm, footprint, pads), its place in the product, its share of the cost and its connections by kind. The wiring overlay (tubes, current dots, volt labels) is off; the power figures are in Power and Blocks.

Sign-in sits in front of all of it when the server asks for it; the account menu holds Team (admins) and Sign out.

**Help and tours.** The ? button in the top bar (or the ? key) opens Help: the page you are on first, then four tours, every page of every line with what it is for and how to use it (searchable), the keyboard shortcuts and the sample data switch. The tours are *From a product to its making cost* (seven steps across the three lines) and one per line (Teardown, Engineering, Supply). Each step opens its page and lights the real control; the page stays usable, Esc or Skip tour ends it, the arrow keys move. Home offers the first tour once per account; finished and closed tours are remembered per account in `semicobot-tours-v1:<account>`. Search and jump (Ctrl K) also lists Help and every tour. The content lives in `src/help.js`, the panel and the tour in `src/Help.jsx`.

**One selected board for Engineering and Supply.** The board you add (a Gerber in Board studio or in BOM step 1) or pick (in Board studio, or in the "Board" picker in the heading of the board and supply pages) is the selected board everywhere: Board studio shows it and the BOM tool opens its BOM. The BOM tool keeps one BOM per board: switching boards puts the open BOM aside as that board's draft (`semicobot-bom-drafts-v1`) and shows the new board's draft, else its newest saved list, else a new BOM built from the board. Selecting the first board again brings its work back. Opening a saved list selects the board it was made from.

**BOM tool steps:** Bare PCB (required), Components (required), Analysis (optional), Quotation. The quotation covers the bare PCB and its components; it is printed as a PDF in INR or USD and kept as a saved list with revisions.

**Prices** are checked in a fixed order: own stock, authorised distributors (DigiKey, Mouser, Nexar, TME, Master Electronics), registered vendors, open market. Every price carries its source and its age. A part number, value, price or stock figure is shown only when a file, a supplier or the user supplied it; otherwise the app says "Not available".

**Records** (boards, saved lists, inventory, purchases, vendors, jobs) live in the browser, with optional shared storage in Supabase. Browser storage keys keep their original `semicobot-*` prefix so existing workspaces carry over; older saved records that still hold fields the product no longer uses are cleaned when they load.

## Run locally

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev         # both: the API on http://127.0.0.1:5174 (reads .env; also the Lab's API at /teardown/api/*)
                    # and the UI on http://127.0.0.1:5173, which proxies /api and /teardown/api to it
```

Open http://127.0.0.1:5173. Both servers bind to `127.0.0.1` only. `npm run dev` (`scripts/dev.mjs`) uses an API that is already running instead of starting a second one; `npm run server` and `npm run dev:web` start each part alone. Without the API the Lab's agent is off: Describe says so above Start, checks again every few seconds, and Start asks again when pressed.

Ports (all optional, plain environment variables, never `VITE_`):

- `PORT` (or `API_PORT`): where `npm run server` listens. Default 5174.
- `API_PORT`: where the Vite dev proxy sends `/api`. Default 5174. Set it in the shell for both commands when you move the API.
- `DEV_PORT`: the Vite dev server port. Default 5173. Vite stops with an error if the port is taken instead of silently moving onto the API port.

```sh
API_PORT=6174 npm run server
API_PORT=6174 DEV_PORT=6173 npm run dev
```

On a first run there are no accounts: the sign-in screen creates the first (admin) account. Local accounts are kept in `data/auth.json` (or the file named by `AUTH_FILE`), and part details looked up online in `data/part-info.json`. Both are git-ignored.

## Configuration

Copy `.env.example` to `.env` in the project root and fill in what you have. `.env` is git-ignored and is read only by server code (`server.mjs`, `api.mjs`, `hosted.mjs`, the scripts). Nothing in `src/` reads the environment, and no variable is ever prefixed with `VITE_`, so no key can reach the browser. `/api/status` reports only whether each source is configured (as true or false, never a value); the app uses it to say when prices cannot be fetched.

Variable names:

| Purpose | Variables |
|---|---|
| Authorised distributors | `DIGIKEY_CLIENT_ID`, `DIGIKEY_CLIENT_SECRET`, `MOUSER_API_KEY`, `NEXAR_CLIENT_ID`, `NEXAR_CLIENT_SECRET`, `TME_TOKEN`, `TME_APP_SECRET` (optional `TME_COUNTRY`, `TME_CURRENCY`), `MASTER_SEARCH_API_KEY`, `MASTER_SEARCH_URL` |
| Open market and part details | `SERPAPI_KEY`, `SERPAPI_KEYS` (extra keys, comma-separated, used in turn), optional `SERPAPI_GL` |
| AI helpers (machine and part lookups, board pictures) | `GEMINI_API_KEYS` (or `GEMINI_API_KEY`), optional `GEMINI_MODEL`; `ANTHROPIC_API_KEY`, optional `ANTHROPIC_MODEL` |
| Exchange rates | optional `FX_LIVE`, `FX_RATES` |
| Sign-in | `ADMIN_EMAIL` (the only address that can create the first account), `SIGNUP_ALLOW` (addresses, `@domains`, `*` or `none`), `REQUIRE_SIGNIN`, optional `SESSION_SECRET`, `AUTH_FILE`; online without a database, `APP_USER` with `APP_PASSWORD` is one login for the whole site |
| Hosted storage | `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`), `SUPABASE_PUBLISHABLE_KEY` (checks only); or Upstash `KV_REST_API_URL`, `KV_REST_API_TOKEN`; optional `KV_PREFIX` |
| Local ports | `PORT`, `API_PORT`, `DEV_PORT` |

Restart `npm run server` after changing `.env`. A source counts as configured when its keys are present; the first successful search is the real check. Automated tests use fixtures and never call a supplier.

## Tests

```sh
npm test                                   # every unit test: node --test tests/*.test.mjs
node --test tests/api.test.mjs             # one file
npm run build                              # production build into dist/
npm run test:ui                            # the Teardown flow in a real browser (needs both servers running)
```

`npm run test:ui` (`tests/ui-teardown.mjs`) opens a teardown pack that is already designed (no tokens spent) and walks it: saved projects one row per product, the pack's design opening on Model as step 2 of 14, the 3D hover card and Details in rupees, the Product BOM grouped by assembly with every part line once and its checks (in rupees, then dollars after the switch), supplier prices for the likely parts from stubbed supplier answers, and Home leading with the open product. It uses the dev server on `DEV_PORT` (default 5173); when the server has sign-in, set `TEST_ADMIN_EMAIL` and `TEST_ADMIN_PASSWORD`; `SHOTS=1` saves screenshots to `WORK_DIR`. `tests/supplierPrices.test.mjs` checks which part numbers are sent, the offer kept for a build quantity and the totals, on made-up supplier answers; the browser walk stubs `/api/compare` too, so no supplier quota is spent. `tests/teardownForms.test.mjs` checks the forms from the agent's schema through the sanitiser to the 3D solids, the agent's instructions for named products, and the reference iPhone 15 (inside the published size, chips on the board without overlaps, ten bending flex cables, nothing marked observed). `tests/assemblies.test.mjs` checks the grouped BOM on both packs and the Lab's sample (every part in exactly one group, boards with their own parts, totals equal to Making cost) and the BOM checks.

`tests/browser.mjs` is the older full walk of the app from before the three-line restructure (it expects the intro page and the old Home); it needs updating before it passes again.

`tests/browser.mjs` drives the running app with Playwright and the system Chrome (`CHROME_PATH` overrides the macOS default path; screenshots go to `WORK_DIR`). It expects the dev server on 5173 and the API on 5174.

## The Teardown line

The Lab ("Industriverse I to M") is part of this app, not a separate one:

- `src/teardown/` holds its views (TypeScript: the exploded model, design editor, simulator, block diagram, fit and mould, power tree, parameters, BOM, firmware, make, and the agent panel). `src/Teardown.jsx` loads it on first use and keeps it mounted, hidden on other pages, so the open product survives a trip to Board studio and back. Its views are pages of the three lines: Describe (its start and plan) in Teardown, Model to Firmware in Engineering, Making cost and Product BOM in Supply. A page sets the Lab's view; a view the Lab opens itself (the agent, the stages Describe, Design and Making cost) moves the page, so a finished design, or a saved one opened from Teardowns or Home, opens Model by itself. A design or cost page with no product open says so and points to Describe.
- Its stylesheet (`src/teardown/styles.css`) is scoped to `.td-app` at build time by `scripts/scopeCss.mjs` (selectors, `:root` variables, keyframes, and `rem` against 16 px); the site's element rules give way inside it. Lab class names the site also uses are prefixed `td-`. Its colour, type and radius tokens read the site's own (published as `--site-*` in `src/style.css`), so it follows the light and dark themes, selection is the Teardown violet, and the 3D stage is the site's viewport ground.
- `server/teardown/` is its API (Express): `server.mjs` hands it `/teardown/api/*` locally, `api/teardown.mjs` on Vercel. Its data (Claude results kept so nothing is generated twice, and saved projects) is in `data/teardown/` and committed; `npm run teardown:push` commits new ones and pushes.
- Its Claude key is `LAB_ANTHROPIC_API_KEY` in `.env` (falling back to `ANTHROPIC_API_KEY`), so the rest of the site keeps Claude off unless you set that too. `APP_PASSWORD` is the access code the Lab asks visitors for online; without it the agent stays off there. Add `APP_USER` and the whole hosted site sits behind one login instead: that user name with `APP_PASSWORD`, asked on the front door (`siteLogin.mjs`); every API but the status checks needs the session, and a signed-in visitor uses the agent without the code. Set `SESSION_SECRET` with it.
- `docs/teardowns/<slug>/` holds the teardown packs, the "Everything" export of the Lab unzipped (the XbotGo AI sports camera and the Bluetooth speaker sample). The site serves the folder at `/teardowns/`. After adding a pack, run `npm run teardown:packs` to rebuild `docs/teardowns/index.json` (the build does it too).
- The hand-offs, from the open product (Next in the flow bar, or reaching Board studio) or from a pack on Teardowns: its boards go to Board studio as a `.kicad_pcb` per circuit board (`src/teardown/lib/handoff.ts`, the Lab's own KiCad writer, drawn as seen from the board's top side whichever way the board lies in the product, so it is never a mirror image) and open in Engineering, named after the product and the board; its BOM (Next into the BOM tool) turns its electronic parts into a draft saved list (first candidate part number as the MPN, linked to the teardown and its first board) and opens it in the BOM tool, where Get prices asks the suppliers with the site's keys and step 1 takes the bare PCB from the board. Boards and lists keep the teardown they came from, so the Route chip on every line runs Teardown, board, list, and its Teardown node reopens the teardown in the Lab.
- `docs/lab/` keeps the Lab's own README, PRODUCT and DESIGN notes and its overview scripts (written for its standalone days; the PDF they made is `docs/teardowns/industriverse-i-to-m-overview.pdf`). `npm run typecheck` checks the Lab's TypeScript; `npm run setup:rea` installs rea for its firmware tab.

## Skills

`.claude/skills/` holds the Claude Code skills this project uses, copied from the Downloads folder: `industriverse-pcba` (start here: what the site is now, the 14 steps, where things live, the rules, and which of the others applies to what), `teardown-lab` (the owner's brief from the Lab's standalone days), `impeccable` (interface design; reads `PRODUCT.md` and `DESIGN.md`), and from the BOM tool project `bom-verification`, `ems-part-analysis`, `kicost`, `interactive-html-bom`, `visualplace`, `kicad`, `gerber-format`, `gerbonara-crosscheck`, `board-sweep` and `inventree`. Those last ten were written for the BOM tool's own code (Next.js, `src/lib/bom/…`); `industriverse-pcba` says where the same job lives here.

## Scripts

All run from the project root.

| Script | What it does |
|---|---|
| `scripts/teardown-packs.mjs` (`npm run teardown:packs`) | Indexes the packs in `docs/teardowns` into `docs/teardowns/index.json`, with the Lab project each one came from. |
| `scripts/scopeCss.mjs` | Scopes the Lab's stylesheet to `.td-app` (run by `vite.config.js`). |
| `scripts/teardown-push.sh` (`npm run teardown:push`) | Checks `data/teardown` for anything like a key, commits new Lab generations and projects, and pushes. |
| `npm run typecheck`, `npm run setup:rea` | Type-check the Lab's TypeScript; install rea (and a Node it supports) in `tools/rea` for the Lab's firmware tab. |
| `scripts/sync-env.mjs` (`npm run env:sync`) | Sends new or changed `.env` keys to the Vercel project (production, preview, development). Never prints values. |
| `scripts/make-templates.mjs` | Writes the placement CSV and picture blueprint PDF templates in `public/samples/`. |
| `scripts/make-gerber-sample.mjs`, `scripts/make-gerber-100.mjs` | Write the sample Gerber packages in `public/samples/`. |
| `scripts/make-glb-samples.mjs` | Writes the sample GLB part and board models. |
| `scripts/make-board-types.mjs` | Builds `public/data/board-types.json`. |
| `scripts/make-part-master.mjs` | Builds the bundled part master catalogue in `public/data/`. |
| `scripts/check-supabase.mjs` | Checks hosted storage: writes, reads, counts and deletes one throwaway row, and confirms the publishable key can do none of that. Run with `node --env-file=.env`. |
| `scripts/push-accounts.mjs` | Copies local accounts to hosted storage (`--replace` to overwrite). Prints counts only. |
| `scripts/push-part-master.mjs` | Loads the part master catalogue into Supabase (updates by part number, never doubles rows). |

## Deploy on Vercel

`api/index.js` is the site's function (`vercel.json` rewrites `/api/*` to it) and `api/teardown.mjs` the Teardown Lab's (`/teardown/api/*`, with `data/teardown` included); the site is the static `dist/` build, with the packs in `dist/teardowns/`. `.vercelignore` keeps `.env`, the local account and part-cache files in `data/` and `node_modules` out of the upload; `data/teardown` goes up with the Lab's function.

1. In Supabase, run `supabase/schema.sql` once in the SQL editor (safe to repeat). It creates the key-value table and counter used for accounts, sign-in lockouts and the part cache, and the shared inventory and part master tables, all with row level security and no rights for the public roles. Table and function names keep their original `semicobot_` prefix; do not rename them.
2. Put `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env`, then run `node --env-file=.env scripts/check-supabase.mjs`.
3. Optional: `node --env-file=.env scripts/push-accounts.mjs` and `node --env-file=.env scripts/push-part-master.mjs`.
4. Add the variables in the Vercel project settings (mark keys as sensitive), with `REQUIRE_SIGNIN=1` and `ADMIN_EMAIL`, and for the Teardown Lab `LAB_ANTHROPIC_API_KEY` and `APP_PASSWORD`, then deploy:

```sh
npx vercel link
npx vercel --prod
```

Notes:

- After the admin, nobody can sign up online until `SIGNUP_ALLOW` lists addresses or `@domains`. Sign in soon after the first deploy so nobody else claims the admin address.
- Wrong passwords are counted per account (5 per 15 minutes, shared by every function instance).
- With Supabase connected, everyone who signs in works on one shared stock: parts, purchase orders, the stock-move log and boards used by jobs. Changes travel as deltas through `/api/inventory`, applied server-side in one transaction; the browser never holds a Supabase key.
- Limits: request bodies up to 4.5 MB online (8 MB locally), 300 s per API call. Free Supabase projects pause after 7 quiet days; the app then says so until the project is restored.

## Limits of this version

- Part data and prices are real or absent: sample boards and data under `public/samples` and `public/data` are always labelled "Sample data".
- Board files are read and shown, not edited. No routing, electrical simulation or design-rule checking.
- It compares offers and writes quote-request mails; it never places an order. It is not an ERP or MES: no invoices, payroll, GST filing or machine telemetry.
# industriverse-pcba
