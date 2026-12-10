# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React 19, Vite, three.js, lucide-react, jsPDF. One global stylesheet, `src/style.css`, driven by custom properties on `:root` and `:root[data-theme="dark"]`, plus the Lab's own stylesheet (`src/teardown/styles.css`, scoped to `.td-app`, reading the site's tokens as `--site-*`). No CSS framework. A local Node server (`server.mjs`, `api.mjs`) or the hosted worker (`hosted.mjs`) holds sign-in, caches and every supplier key. Secrets are read server-side from `.env` only and never reach client code.

## Users

One small or mid-size Indian electronics manufacturer (EMS / PCB assembly shop, 10 to 200 people). Three roles, often the same person wearing two hats.

- **Teardown or cost engineer** (Teardown). At a desk or a bench in daylight, the product next to the keyboard and often a meter in hand. Describes or photographs a product, reads what each part is and how sure the Lab is, measures what it says to measure, and hands the boards on to Engineering.
- **Design or process engineer** (Engineering). At a desk with a large monitor and a mouse. Works through the open product's design (model, power, fit, firmware), opens a customer's Gerber package, checks the board in 2D and 3D, attaches part models. Long sessions, sometimes in the evening with the dark theme.
- **Buyer or estimator** (Supply), often the owner. At a desk under office tube light with a spreadsheet, vendor quotes and a phone beside the keyboard. Reads what a product costs to make, turns its boards into a priced bill of materials and a quotation, chases prices, keeps stock, purchases and vendors current. Thinks in ₹, quotes some customers in $.
- **Admin** (any of the above). Signs people in, manages the team, reads the home hub.

Use scenes:

1. 10:40, engineer's desk. A customer mails a Gerber ZIP. She drops it on Board studio, flips to 3D, checks the bottom side, reads "47 components, 39 with part numbers", and sends the board to the BOM tool.
2. 14:15, buyer's desk. He opens the BOM tool at Components, gets prices, moves two lines to own stock, asks one authorised distributor for a quote, sets the margin, prints the quotation in ₹ and switches to $ for an export customer.
3. 16:30, buyer's desk. A product taken apart this morning is open; he goes to Supply, reads its making cost per unit and for 500 units, sees which groups still have no estimate, and sends its electronic parts to the BOM tool for supplier prices.

## Product Purpose

Industriverse I to M takes a product from a description and its pictures, or one customer board from files, to what it costs to make, inside one site with three lines:

1. **Teardown**: the first step. Describe a product in a sentence and add its pictures (or upload a board file to house); the agent plans it, names every part and builds its design. Teardowns is the library: the packs in `docs/teardowns` with every document they produced, and the saved projects.
2. **Engineering**: the design. The open product's views (the Lab, Industriverse I to M, in `src/teardown`): exploded 3D model of the whole product with its boards drawn by Board studio, design editor, simulator, block diagrams, power tree, parameters, fit and mould, firmware. Then the boards: Board studio (the product's own boards or a customer's; 2D and 3D board, Gerber reading and rendering, part 3D models as GLB) and the board types library.
3. **Supply**: the cost of making it. Making cost from the design's data (per unit and for a run, by group) and the product BOM; the BOM tool for the bare PCB and its components (Bare PCB, Components, Analysis, Quotation) priced with suppliers; saved lists with revisions, part master, inventory and purchases, vendors.

The Production line (jobs, the SMT line, machines, dispatch) was removed.

One board is selected at a time, and it is the same board in Engineering and Supply. One product is open at a time, and it is the same product in every line.

Success: a product described in Teardown becomes a design in Engineering and a making cost in Supply, and its boards a priced list, without anything being typed twice; a buyer can answer "what does this product cost to make, from whom, and how sure are we".

## Positioning

The thin, exact layer between the EDA tool and the ERP for a small manufacturer: what the files say, what it costs today, and what the product costs to make. Part data and prices are real or absent. A part number, value, price or stock figure is shown only when a file, a supplier or the user supplied it; everything else reads "Not available". Every price carries its source and its age. Prices are checked in a fixed order: own stock, authorised distributors, registered vendors, open market.

## Operating Context

- Files in: Gerber ZIP (X2/X3 attributes), `.kicad_pcb`, pick-and-place `.pos`, `ibom.html`, BOM as Excel or CSV, GLB part and board models.
- Documents out: quotation PDF (`src/quotePdf.js`), request-for-quotation mail (`src/rfq.js`), Excel exports.
- Prices are looked up in this order: own stock, authorised distributors, registered vendors, open market. Distributor keys are set on the server only; no page lists or configures them.
- Money in INR or USD, switchable at any time from the band (`CurrencyProvider` in `src/currency.jsx`); INR uses Indian digit grouping (`en-IN`).
- Records live in the browser (localStorage keys use the `semicobot-*` prefix) with optional cloud sync; the server holds keys, sign-in and caches.
- Floor conditions: 5000 K LED light, glare on the glass, viewing distance up to three metres, gloved or hurried touches, shared machines, unreliable Wi-Fi.
- Light and dark themes both ship. Light is the default.
- Shop vocabulary that stays as it is: BOM, MPN, DNP, Gerber, bare PCB, SMT, THT, AOI, SPI, reflow, stencil, kitting, MOQ, RoHS, date code.

## Capabilities and Constraints

The only pages that exist:

| Line | Pages (tabs, in order) |
|---|---|
| Home | the three-line hub |
| Teardown | Describe · Teardowns |
| Engineering | Model · Design · Operate · Blocks · Power · Params · Fit · Firmware · Board studio · Board types |
| Supply | Making cost · Product BOM · BOM tool · Saved lists · Part master · Inventory · Purchases · Vendors |
| (no line) | Sign-in; the account menu (Team for admins, Sign out); Help (side sheet) and the tours |

- The BOM tool has four steps: Bare PCB (required), Components (required), Analysis (optional), Quotation.
- Part models are attached in the Board studio inspector.
- Vendor kinds: Semiconductor, Distributor, Passive, PCB, Test lab, Logistics.
- Removed from Supply: the enclosure ("the box") and the mould. Not priced, not fetched, no enclosure or mould vendor kinds, no enclosure line in a quotation or a saved list. A housing designed in the Lab (Fit and mould) is part of the teardown's design data and stays in the Teardown line.
- Parts below minimum are a count on the Inventory tab, a filter inside Inventory and a sentence on the hub; there is no separate alerts page and no dashboard.
- Help is a side sheet, not a page: the page you are on first, the tours, every page with what it is for and how to use it, keyboard shortcuts, sample data. Opened with the ? button, the ? key or Search and jump.
- Tours (following the impeccable onboarding rules): *From a product to its making cost* and one per line, three to seven steps each. A step opens its page and lights the real control; the page stays usable; Skip tour and Esc always work; Home offers the first tour once per account; every tour can be taken again from Help.
- Layouts work at 1440, 1024, 768 and 375 px.

## Brand Commitments

- Name: "Industriverse I to M", read as "idea to manufacturing" (the owner's name for the site, December 2026; it was "Industriverse PCBA", and before that "semi-cobot"). Neither old name appears anywhere a user can read. The repository, the Vercel projects and storage keys keep their old ids so saved work survives.
- Line names are fixed and always in this order: Teardown, Engineering, Supply. Each has one ink (violet, teal, plum) and one glyph (open package, layers, reel); the three never change places.
- Real data only; unknown is written "Not available".
- All secrets stay server-side.
- No logo asset exists. The mark is the Route (three joined squares) and the name is set in type.

## Evidence on Hand

- Real workspace counts: boards, saved lists by status, parts and parts below minimum, vendors, the open product.
- Sample boards and data under `public/samples` and `public/data`, always shown with the "Sample data" label (`.demo-label`).
- Real distributor responses when keys are set in `.env`.
- No customer names, logos, testimonials or performance claims exist; none may be invented.

## Product Principles

1. The line you are in is never in doubt.
2. State is readable from three metres; detail from sixty centimetres.
3. Real data or "Not available". Say where a number came from, and when.
4. Position, not percentage. A product is "in Engineering" or "costed in Supply", never "62 %".
5. A record crosses lines by one explicit hand-off, and both sides show it.
6. Ink acts, line colour locates, lamp colour reports. The three never swap jobs.
7. Dense where people read, large where people touch.
8. Nothing on screen that is not one of the three lines.

## Accessibility & Inclusion

WCAG 2.2 AA in both themes. Body and placeholder text at least 4.5:1; control boundaries and focus rings at least 3:1. Line identity is never colour alone (position, glyph and name always accompany the ink). State is never colour alone (every lamp and badge carries its word and a shape). Visible keyboard focus everywhere; native `<dialog>` focus trapping; `prefers-reduced-motion` removes the one authored motion. Pointer targets at least 44 px on coarse pointers and 56 px in Production on coarse pointers. Minimum text size 12 px. Identifiers are set in a face with a dotted zero so `0` and `O` cannot be confused.

## Voice and copy rules

- Plain workshop English, sentence case everywhere (headings, buttons, table headers). No uppercase labels, no exclamation marks, no marketing adjectives, no "Welcome", no emoji.
- A control names its action and its object: "Get prices", "Save list", "Ask quote", "Price its BOM", "Send its boards to Board studio", "Add part model". Never "Submit", "OK", "Go", "Proceed".
- Status is always a word beside its colour: Queued, Running, Hold, Rework, Stopped, Done; In stock, Low, Short; Draft, Quoted, Ordered, Archived.
- Price provenance words are fixed: "Own stock", "Authorised", "Registered vendor", "Open market · unverified". The age of a price reads "fetched 2 h ago".
- Unknown data: "Not available", never a dash alone, never zero. Missing input says what is missing and where to add it: "No part number in the files. Add the BOM or the .kicad_pcb in Board studio."
- Errors name the problem and the recovery: "Mouser did not answer. Prices from the other sources are shown. Retry".
- Numbers: INR as `₹1,24,500.00` (Indian grouping), USD as `$1,245.00`, two decimals for totals and up to four for unit prices below ₹10. Never two currencies in one column; the column header carries the currency. A no-break space (U+00A0) between a value and its unit: `100 nF`, `1.6 mm`, `245 °C`, `14 days`. Dates as `12 Nov 2026`.
- Identifiers are never reworded or truncated in the middle: part numbers, designators, serials, quotation numbers and file names are shown whole in the identifier face.
- No arrow characters in interface text (the UI face has no arrow glyph). A hand-off is written "Engineering to Supply" or drawn with an icon.
- One name per thing: "Bare PCB" (not blank board, not fab), "Saved list" (not project), "Making cost" (not price, not quote), "Line" for the three sections.
- Words that never appear in the interface: enclosure, box, mould, dashboard, overview, alerts, semi-cobot.

## What the product is not

- Not an enclosure, mould or mechanical-BOM tool.
- Not an ERP, MES or accounting system: no invoices, payroll, GST filing or machine telemetry.
- Not an EDA editor: it reads and shows boards, it does not route or edit copper.
- Not a marketplace or checkout: it compares offers and writes quote-request mails; it never places an order.
- Not a guesser: no invented part numbers, prices, lead times or stock.
- Not a marketing site and not a wall of KPIs: no intro page, no feature grid, no bento. The hub is three lines and the flow between them. Tours teach the real product; there is no separate demo mode.
