---
name: industriverse-pcba
description: Start here for any change to Industriverse I to M (this repo, folder industriverse-pcba) — a teardown workspace in three lines (Teardown → Engineering → Supply) with the Lab in src/teardown. Says what the site is now, the 14 steps of the flow, where each thing lives, the owner's standing rules (no push without "push", no tokens spent on tests, the Lab's APP_PASSWORD gate), how to run and verify it, and which of the other skills in .claude/skills applies to what and where its job lives in this repo (the BOM-tool skills were written for another codebase). Use before editing the site, the Lab, the product BOM, Board studio or the docs.
---

# Industriverse I to M: the map for this repo

## What the site is

The site is **Industriverse I to M** ("idea to manufacturing"; renamed from Industriverse PCBA at the owner's word,
10 Dec 2026). The repository, Vercel projects and storage keys keep their old ids. A teardown workspace. A product comes in (described in a sentence, from photos, or a board file to house), is taken
apart into parts, boards and a BOM, designed, and costed. Three lines, always in this order and colour: **Teardown**
(violet), **Engineering** (teal), **Supply** (plum). There is no Production line any more (removed December 2026).

The flow, one step at a time (`FLOW` in `src/Teardown.jsx`, the flow bar on every step):

1. Describe (Teardown) → 2. Model · 3. Design · 4. Operate · 5. Blocks · 6. Power · 7. Params · 8. Fit ·
9. Firmware · 10. Board studio (Engineering) → 11. Making cost · 12. Product BOM · 13. BOM tool · 14. Saved lists
(Supply). Libraries (Teardowns, Board types, Part master, Inventory, Purchases, Vendors) are tabs, not steps.
Opening a saved design lands on Model. A factory-line "Parts line" view was built and then removed at the owner's
word ("don't need the factory line", 9 Dec 2026): do not bring it back.

## Where things live

| What | Where |
| --- | --- |
| Lines, pages, hash routes, old links | `src/brand.jsx` (`LINES`, `LEGACY`, `OLD_SLUG`, `pageFromHash`) |
| Flow bar, Lab host, Teardowns page, Making cost, saved-project grouping | `src/Teardown.jsx` (`FlowBar`, `LabHost`, `LAB_TAB`, `groupProjects`, `makingCost`) |
| Home (teardown first, then Engineering and Supply) | `src/Hub.jsx` |
| The Lab (TypeScript) | `src/teardown/App.tsx`, `components/`, `lib/`; API `server/teardown/`, data `data/teardown/` |
| Product 3D (Board studio's boards inside the product) | `src/teardown/components/Viewer3D.tsx` (`hiddenIds`, `labels`, `controlRef`, `onHover`, `hideViewcube` for the Model view) |
| The Model view in Board studio's design: panel heading, tool column, camera row, assemblies layer panel with eyes, labels per assembly, Components tab (Identify a component + list) | `src/teardown/components/ModelStudio.tsx` (`productLayers`), styles `.ms-*` in `src/teardown/styles.css` (Board studio's values on `--site-*` tokens; never name site classes there, `tests/teardown.test.mjs` checks) |
| A product's boards in Board studio drawn as the product has them: each part's solids, colours, finish and height (`partLooks`, `withLooks`, `HANDOFF_VERSION` 2), a board's top is the face with its parts (`axes.sn`), dark boards keep their colour, KiCad mounting holes cut out | `src/teardown/lib/handoff.ts`, `src/teardown/lib/board.ts` (`topSide`), `src/partModels.js` (`lookBody`), `src/partSurface.js` (shared with Viewer3D), `src/blueprint.js` (`mountingHole`); test `tests/boardLook.test.mjs` |
| The intro (pendulum hero): front door and `#/intro` | `src/components/ui/pendulum-wipe-hero.tsx` (shadcn layout, `@/` = `src/`; no Tailwind on purpose), `src/IntroHero.jsx`, `src/Intro.jsx`, `public/intro/charm-chip.svg` |
| Real-looking forms: rounded bodies (`round`), finishes (`finish`), flex cables (`flex`) | data model `src/teardown/lib/types.ts`; drawn in `Viewer3D.tsx` (`roundedPlate`, `roundedTub`, `ribbon`, `applyFinish`); offered to the agent in `server/teardown/schema.mjs`, kept by `sanitize.mjs` |
| Agent instructions: the level of detail every generation is held to (`DETAIL_STANDARD`), named real products modelled as they are | `server/teardown/prompt.mjs`; the team build with its finisher (cables between sub-assemblies, looks by id) `server/teardown/swarm.mjs`; the Level of detail check `src/teardown/lib/validate.ts` (`detailLevel`); plans cached under `rev` in `server/teardown/index.mjs` |
| Operate's working screen for touchscreen products, with the Claude assistant that can operate the device | `src/teardown/lib/abilities.ts` (`screen`, `deviceFacts`), `src/teardown/components/DeviceScreen.tsx`, `server/teardown/assistant.mjs` (`/api/assistant`, gated) |
| Reference iPhone 15 (hand-laid, no AI): the example of a realistic product | `scripts/teardown-iphone15.mjs` → `data/teardown/projects/p-iphone-15-128gb.json` (`npm run teardown:iphone15`) |
| Product BOM grouped by assembly, BOM checks | `src/teardown/components/BomTable.tsx`; pure grouping and checks `src/teardown/lib/assemblies.ts` |
| Supplier prices for the likely parts | `src/teardown/lib/supplierPrices.ts` (which part numbers to send, best offer via `recommend` in `src/bom.js`), `/api/compare` in `api.mjs`. Only DigiKey and Mouser have working keys locally (Nexar and TME token empty, Master needs `MASTER_SEARCH_URL`) |
| Money in the site's currency (INR/USD switch) | `src/currency.jsx`, `src/money.js`; in the Lab `useLabMoney` in `src/teardown/components/bits.tsx` |
| Board studio, Gerber / KiCad / pick-and-place / GLB readers | `src/Board.jsx`, `src/blueprint.js`, `src/gerber.js`, `src/gerberInfer.js`, `src/gerberRender.js`, `src/glb.js` |
| BOM tool, sourcing, quotes | `src/BomTool.jsx`, `src/bom.js`, `src/bomFile.js`, `src/BomSourcing.jsx`, `src/SupplierCompare.jsx`, `src/rfq.js`, `src/quotePdf.js`, `api.mjs` |
| Teardown packs | `docs/teardowns/<slug>/` (served at `/teardowns/`), index by `npm run teardown:packs` |
| Help and tours | `src/help.js` (every page needs an entry; tours are 7 steps or fewer) |
| Design system | `PRODUCT.md`, `DESIGN.md` (read before UI work; the `impeccable` skill loads them) |

## The other skills here, and where their job lives in this repo

| Skill | Use it for | In this repo |
| --- | --- | --- |
| `teardown-lab` | The owner's brief from the Lab's standalone days: what the Lab must do, its repos, its rules | Its `src/` is `src/teardown/`, its `server/` is `server/teardown/`, its `data/` is `data/teardown/`; the Lab no longer has its own home page, tour or bar |
| `impeccable` | Any UI design, critique or polish | Run `.claude/skills/impeccable/scripts/impeccable context --target <file>` first; `detect` after |
| `bom-verification` | The traps of a verification BoM: quantity vs designators, duplicates, no part number, words for a part number, package conflicts | `bomChecks` in `lib/assemblies.ts` (teardown BOM); `src/bomFile.js`, `src/bom.js` (customer BOMs) |
| `ems-part-analysis` | Part risk, availability order, BoM readiness, cost Pareto | `src/analysis.js`, `src/BomAnalysis.jsx`, `src/supplierScore.js`, `src/partDetails.js` |
| `kicost` | Price breaks, the quantity cell, cart lists, DNP | `src/BomSourcing.jsx`, `src/SupplierCompare.jsx`, `src/rfq.js`, `src/money.js`, the Product BOM's build quantity (`BomTable.tsx`); never invent a price |
| `interactive-html-bom` | One page where a BoM row lights its parts on the board | `src/ibom.js` |
| `visualplace` | Pick-and-place files against the Gerbers, rotations | `src/blueprint.js` (`.pos` reading), `src/Board.jsx` |
| `kicad` | What KiCad's files mean | Reader `src/blueprint.js`; writer `src/teardown/lib/exportPcbProject.ts`, `lib/handoff.ts` |
| `gerber-format`, `gerbonara-crosscheck`, `board-sweep` | Gerber X2/X3 attributes, a second parser's opinion, a corpus sweep | `src/gerber.js`, `src/gerberInfer.js`, `server/teardown/boardImport.mjs`. The Python venv those two expect (`.tools/gerber-venv`) is in the BOM tool project, not here |
| `inventree` | Stock, locations, purchase orders | Inventory in `src/main.jsx`, `src/Purchases.jsx`, `src/ledger.js`, `src/vendors.js` |

## Rules the owner has set (keep them)

- Commit or push only when the owner says "push". Vercel deploys and git hooks are run by the owner.
- Never spend Claude tokens to test: open a stored design (a teardown pack, a saved project) or replay a stored build.
- The live sites are public: the Lab's agent stays behind `APP_PASSWORD` (`HOSTED && !PASSWORD` locks it). Never
  remove the gate; never write a key or the code into the repo.
- The owner put both live sites behind one login (10 Dec 2026, "whole site"): `APP_USER` (a user name) with
  `APP_PASSWORD`, plus `SESSION_SECRET`, all set in Vercel only (`siteLogin.mjs`, `fixedLogin` in `api.mjs`,
  `loginGate` in the Lab's server). Never write the user name's password or the secret into the repo.
- Real data only: a price, part number or stock figure appears only when a file, a supplier or the teardown gave it.
  Estimates say they are estimates. The Product BOM marks what is missing instead of filling it.
- The owner wants the reference iPhone's level of detail in EVERY generation ("i need this much details in every generation"): never lower `DETAIL_STANDARD`, and test prompt or swarm changes offline with a stand-in client (`tests/teardownForms.test.mjs`), not with tokens.
- When the owner names a real product ("make the iphone"), they want it to look and be built like the real one: curves, glass, lenses, the inside with its flex cables. A hobby substitute from development boards is the wrong answer.
- The Model view is designed like Board studio, and Board studio's boards look like the product (10 Dec 2026, "the
  model design the same i said that change it"): keep ModelStudio in Board studio's design; a product's boards carry
  each part's look through the hand-off, never bodies guessed from footprint names, with the populated face as top.
- The owner writes tersely ("make it like the board studio", "factory line type of graphical interface"): read for
  intent, show screenshots, keep the flow one step at a time with the data carried.

## Run and verify

- `npm run server` (API, port 5174) and `npm run dev` (5173). Local sign-in reads `data/auth.json` (or `AUTH_FILE`).
- `npm test` (all unit tests), `npm run typecheck` (the Lab), `npm run build`.
- `npm run test:ui` walks the Teardown flow in Chrome on a stored pack (needs both servers; `TEST_ADMIN_EMAIL` /
  `TEST_ADMIN_PASSWORD` when sign-in is on).
- Look at the result in a real browser before calling a view done; headless Chrome redraws three.js only on a
  screenshot. `window.__tdStage` (product 3D) exposes the scene to scripts.
