// Writes the reference teardown "iPhone 15 (128 GB)" into data/teardown/projects, so it opens from Teardowns
// like any saved project. No AI and no tokens: the model is laid out here by hand from Apple's published
// dimensions (147.6 x 71.6 x 7.80 mm) and from what public teardown reports show of the inside. It is a
// reference model, not a measurement: positions and sizes inside are approximate, chip identities are as
// reported (marked inferred) or typical for the generation (marked assumed), and costs are rough public
// estimates. It uses the forms the 3D view draws for a real product: rounded bodies (round), glass, satin
// and polished finishes (finish), lenses built from rings and glass, and flex cables as bent ribbons (flex).
//
//   node scripts/teardown-iphone15.mjs        writes data/teardown/projects/p-iphone-15-128gb.json
//
// Axes: X width seen from the front, Z up, the screen faces -Y (front), the back glass +Y. Millimetres.
import { mkdirSync, writeFileSync } from 'node:fs';
import { sanitizeTeardown } from '../server/teardown/sanitize.mjs';

const ID = 'p-iphone-15-128gb';
const OUT = new URL(`../data/teardown/projects/${ID}.json`, import.meta.url);

const PUB = 'Reported in public teardowns of the iPhone 15; not read from a unit here.';
const SPEC = 'Apple technical specifications for the iPhone 15.';
const CLASS = 'Typical for this iPhone generation; not confirmed for this model.';
const LAYOUT = 'Position and size are approximate, laid out from teardown photos.';

// Colours: the blue iPhone 15 (pale blue glass, matching anodised aluminium).
const ALU = '#b7c6d0', GLASS_BACK = '#bfd0db', PLATEAU = '#b1c5d2', BLACK_GLASS = '#08090b', AMBER = '#b9781f', DARK_FLEX = '#2a2118';
const STEEL = '#9aa0a6', CAN = '#b9bdc2', CHIP = '#17181a', BOARD = '#15171b';

const parts = [];
const P = (id, name, category, size, position, o = {}) => {
  const part = { id, name, category, qty: 1, shape: 'box', size, position, explode: [0, 0, 0], color: '#888888', confidence: 'inferred', evidence: PUB, function: '', ...o };
  parts.push(part);
  return part;
};
const cyl = (d, len, axis = 'y') => (axis === 'y' ? [d, len, d] : axis === 'z' ? [d, d, len] : [len, d, d]);

// ------------------------------------------------------------------ housing
P('frame', 'Aluminium frame (enclosure band and back plate)', 'enclosure', [71.6, 7.0, 147.6], [0, -0.4, 0], {
  shape: 'shell', open: '-y', wall: 1.2, round: 10.2, color: ALU, finish: 'satin',
  function: 'The structure of the phone: the outer band everything is fixed into, with the antenna segments in it.',
  material: 'Aluminium, colour-anodised, with insert-moulded plastic antenna breaks', process: 'Extruded, CNC machined, bead-blasted and anodised',
  estCostUsd: 32, evidence: SPEC + ' Outer size 147.6 x 71.6 x 7.80 mm; corner radius estimated.', unknowns: 'Wall and plate thickness are estimates: measure with calipers once open.',
});
P('antenna-breaks-ends', 'Antenna breaks in the frame, top and bottom', 'antenna', [1.3, 7.02, 1.24], [-21, -0.4, 73.2], {
  qty: 4, copies: [[21, -0.4, 73.2], [-21, -0.4, -73.2], [21, -0.4, -73.2]], color: '#e7edf1', finish: 'matte',
  function: 'Plastic strips that split the metal band into antenna segments for cellular, Wi-Fi and GPS.', material: 'Glass-filled polymer, insert-moulded', estCostUsd: 0,
  evidence: 'Visible on the outside of every iPhone 15; exact positions estimated.',
});
P('antenna-breaks-sides', 'Antenna breaks in the frame, sides', 'antenna', [1.24, 7.02, 1.3], [-35.2, -0.4, 56], {
  qty: 4, copies: [[35.2, -0.4, 56], [-35.2, -0.4, -56], [35.2, -0.4, -56]], color: '#e7edf1', finish: 'matte',
  function: 'Plastic strips that isolate the corner antenna segments of the band.', material: 'Glass-filled polymer, insert-moulded', estCostUsd: 0,
  evidence: 'Visible on the outside of every iPhone 15; exact positions estimated.',
});
P('back-glass', 'Back glass, colour-infused with matte finish', 'enclosure', [70.6, 0.8, 146.6], [0, 3.5, 0], {
  round: 9.7, color: GLASS_BACK, finish: 'matte', explode: [0, 30, 0],
  function: 'The back of the phone; wireless charging and MagSafe work through it.', material: 'Colour-infused glass, textured matte', process: 'Chemically strengthened glass, bonded and clipped to the frame',
  estCostUsd: 9, evidence: SPEC + ' ' + PUB,
});
P('camera-plateau', 'Camera plateau (raised glass)', 'enclosure', [33, 1.3, 34], [16, 4.55, 53.3], {
  round: 9.5, color: PLATEAU, finish: 'gloss', explode: [0, 38, 0],
  function: 'The raised square of the back glass that carries the two lens rings, the flash and the rear microphone.', material: 'Glass, part of the back glass', estCostUsd: 0,
  evidence: 'Visible on every iPhone 15; size estimated from photos.',
});
P('lens-trims', 'Rear lens rings with sapphire covers', 'other', [15.8, 2.3, 15.8], [23.3, 6.35, 61.3], {
  qty: 2, copies: [[8.7, 6.35, 45.3]], color: ALU, explode: [0, 46, 0],
  shapes: [
    { shape: 'cylinder', axis: 'y', size: cyl(15.8, 2.1), offset: [0, -0.1, 0], color: '#b9c5ce', finish: 'metal' },
    { shape: 'cylinder', axis: 'y', size: cyl(13.4, 2.2), offset: [0, -0.05, 0], color: '#0e0f12', finish: 'gloss' },
    { shape: 'cylinder', axis: 'y', size: cyl(11.4, 2.26), offset: [0, -0.02, 0], color: '#050608', finish: 'glass' },
    { shape: 'cylinder', axis: 'y', size: cyl(6.0, 2.3), offset: [0, 0, 0], color: '#141c33', finish: 'glass' },
    { shape: 'cylinder', axis: 'y', size: cyl(2.6, 2.34), offset: [0, 0.02, 0], color: '#02030a', finish: 'glass' },
  ],
  function: 'The metal ring and sapphire cover over each rear camera.', material: 'Aluminium ring, sapphire crystal cover', estCostUsd: 1.5, evidence: SPEC + ' Sapphire lens covers.',
});
P('flash', 'True Tone flash', 'display', cyl(6.6, 0.5), [8.2, 5.4, 62], {
  shape: 'cylinder', axis: 'y', color: '#f1ead2', explode: [0, 46, 0],
  shapes: [
    { shape: 'cylinder', axis: 'y', size: cyl(6.6, 0.4), offset: [0, -0.05, 0], color: '#dfe5e9', finish: 'metal' },
    { shape: 'cylinder', axis: 'y', size: cyl(5.4, 0.5), offset: [0, 0, 0], color: '#f3ecd0', finish: 'gloss' },
  ],
  function: 'LED flash for the rear cameras; also the torch.', estCostUsd: 0.8, evidence: SPEC + ' True Tone flash.',
});
P('rear-mic', 'Rear microphone', 'sensor', cyl(1.5, 0.3), [23.8, 5.3, 45], {
  shape: 'cylinder', axis: 'y', color: '#07080a', explode: [0, 46, 0], package: 'MEMS microphone behind a port in the plateau',
  function: 'Records sound for video and helps noise cancelling.', estCostUsd: 0.5, candidates: [], unknowns: 'Maker not reported: read the marking.',
});

// ------------------------------------------------------------------ display
P('display', 'Super Retina XDR OLED display with Ceramic Shield glass, 6.1 inch', 'display', [68.2, 1.5, 144.2], [0, -3.15, 0], {
  round: 8.6, color: BLACK_GLASS, finish: 'glass', explode: [0, -46, 0],
  shapes: [
    { shape: 'box', size: [68.2, 1.5, 144.2], offset: [0, 0, 0], round: 8.6, color: BLACK_GLASS, finish: 'glass' },
    { shape: 'box', size: [65.4, 0.04, 141.4], offset: [0, -0.752, 0], round: 7.4, color: '#0c1016', finish: 'glass' },
    { shape: 'box', size: [20.6, 0.06, 6.0], offset: [0, -0.766, 62.6], round: 2.95, color: '#000000', finish: 'glass' },
    { shape: 'cylinder', axis: 'y', size: cyl(3.4, 0.08), offset: [6.4, -0.78, 62.6], color: '#131a30', finish: 'glass' },
    { shape: 'box', size: [9.5, 0.06, 0.7], offset: [0, -0.766, 71.3], round: 0.34, color: '#1b1c1f', finish: 'matte' },
  ],
  function: 'The screen and touch surface: 2556 x 1179 OLED, up to 2000 nits, with the Dynamic Island cut-out for the front camera and Face ID.',
  material: 'Ceramic Shield cover glass over a flexible OLED panel', package: '6.1 inch OLED, 2556 x 1179, 460 ppi', estCostUsd: 70,
  evidence: SPEC + ' Panel maker is reported as Samsung Display or LG Display depending on the unit.', candidates: [], unknowns: 'Panel maker differs between units: read the label on the display flex.',
});

// ------------------------------------------------------------------ buttons, tray, outside screws and openings
P('btn-side', 'Side button', 'electromech', [1.6, 3.0, 14], [35.5, -0.4, 27], {
  round: 1.4, color: ALU, finish: 'satin', explode: [12, 0, 0], function: 'Wakes and sleeps the phone; held, it calls Siri or powers off with a volume button.',
  material: 'Aluminium cap over a dome switch on a flex', estCostUsd: 0.5, evidence: 'On the right edge of every iPhone 15.',
});
P('btn-vol-up', 'Volume up button', 'electromech', [1.6, 3.0, 9.5], [-35.5, -0.4, 33], {
  round: 1.4, color: ALU, finish: 'satin', explode: [-12, 0, 0], function: 'Raises the volume; also a camera shutter.', material: 'Aluminium cap over a dome switch on a flex', estCostUsd: 0.5, evidence: 'On the left edge of every iPhone 15.',
});
P('btn-vol-down', 'Volume down button', 'electromech', [1.6, 3.0, 9.5], [-35.5, -0.4, 21.5], {
  round: 1.4, color: ALU, finish: 'satin', explode: [-12, 0, 0], function: 'Lowers the volume.', material: 'Aluminium cap over a dome switch on a flex', estCostUsd: 0.5, evidence: 'On the left edge of every iPhone 15.',
});
P('switch-ring', 'Ring / Silent switch', 'electromech', [1.6, 3.0, 5.4], [-35.5, -0.4, 45.5], {
  round: 1.0, color: ALU, finish: 'satin', explode: [-12, 0, 0], function: 'Slides between ring and silent.', material: 'Aluminium slider on a detent switch', estCostUsd: 0.6, evidence: 'On the left edge of the iPhone 15 (the Pro models have the Action button instead).',
});
P('sim-tray', 'nano-SIM tray', 'connector', [14.25, 2.4, 14.6], [-28.7, -0.4, 4], {
  color: ALU, explode: [-24, 0, 0],
  shapes: [
    { shape: 'box', size: [0.6, 2.4, 14.6], offset: [-6.83, 0, 0], round: 1.1, color: ALU, finish: 'satin' },
    { shape: 'box', size: [13.6, 0.6, 12.6], offset: [0.32, -0.1, 0], round: 1.0, color: '#a9b1b8', finish: 'satin' },
  ],
  function: 'Carries the nano-SIM into its reader on the logic board (models sold in the United States have eSIM only and no tray).',
  material: 'Aluminium with a rubber seal', estCostUsd: 0.6, evidence: 'On the left edge of the iPhone 15 outside the United States.',
});
P('screw-pentalobe', 'Pentalobe bottom screws', 'fastener', cyl(1.9, 3.4, 'z'), [-7.6, 0, -72.1], {
  shape: 'cylinder', axis: 'z', qty: 2, copies: [[7.6, 0, -72.1]], color: '#b9c1c7', finish: 'metal', explode: [0, 0, -18],
  function: 'Hold the display assembly to the frame beside the charge port.', material: 'Stainless steel, pentalobe P2', estCostUsd: 0.03, evidence: 'Either side of the port on every iPhone 15.',
});
P('port-opening', 'USB-C port opening', 'other', [8.4, 2.6, 0.2], [0, -0.3, -73.75], {
  round: 1.28, color: '#050505', finish: 'matte', function: 'Opening in the frame for the charge port (a feature of the frame, not a bought part).', estCostUsd: 0, evidence: 'On the bottom edge of every iPhone 15.',
});
P('grille-holes', 'Speaker and microphone openings', 'other', cyl(1.25, 0.2, 'z'), [12, -0.3, -73.75], {
  shape: 'cylinder', axis: 'z', qty: 7, copies: [[15, -0.3, -73.75], [18, -0.3, -73.75], [21, -0.3, -73.75], [24, -0.3, -73.75], [-14, -0.3, -73.75], [-18, -0.3, -73.75]],
  color: '#050505', finish: 'matte', function: 'Holes in the bottom edge: five for the loudspeaker, two for the microphones (features of the frame, not bought parts).', estCostUsd: 0, evidence: 'On the bottom edge of the iPhone 15; count estimated from photos.',
});

// ------------------------------------------------------------------ battery
P('battery', 'Li-ion battery, 3349 mAh, 3.87 V (12.98 Wh)', 'battery', [39, 3.4, 86], [13.5, -0.5, -4], {
  round: 3.2, color: '#1d1e21', finish: 'matte', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [36.6, 3.4, 86], offset: [1.2, 0, 0], round: 3.2, color: '#1d1e21', finish: 'matte' },
    { shape: 'box', size: [31, 0.05, 62], offset: [1.2, -1.71, -4], round: 1.5, color: '#2b2d31', finish: 'matte' },
    { shape: 'box', size: [2.4, 2.8, 30], offset: [-18.3, 0, 18], color: AMBER, finish: 'flex' },
  ],
  function: 'Powers the phone; charged through USB-C or the wireless coil.', material: 'Lithium-ion pouch cell in a black wrap, with its protection circuit on the edge', package: 'Single-cell pouch, about 39 x 86 x 3.4 mm',
  estCostUsd: 9, evidence: PUB + ' Capacity 3349 mAh is widely reported; size estimated.', unknowns: 'Read capacity, voltage and maker from the label.',
});
P('battery-adhesive', 'Stretch-release battery adhesive strips', 'other', [8, 0.15, 80], [1, 1.28, -4], {
  qty: 4, copies: [[9.5, 1.28, -4], [18, 1.28, -4], [26.5, 1.28, -4]], color: '#f2f2ee', explode: [0, -4, 0],
  function: 'Hold the battery to the back plate; pulled by their tabs to free it.', material: 'Stretch-release adhesive', estCostUsd: 0.2, evidence: PUB,
});

// ------------------------------------------------------------------ logic board and what is on it
const BY = 0.7; // board centre in Y: it spans 0.2 to 1.2, components sit on its front (-Y) face
P('logic-board', 'Logic board', 'pcb', [22.5, 1.0, 78], [-20.75, BY, -1], {
  color: BOARD, explode: [0, -12, 0], function: 'Carries the processor, storage, the cellular and wireless radios and power management; every flex in the phone plugs into it.',
  material: 'High-density interconnect board, black solder mask, reported as a stacked (sandwich) board', process: 'HDI, SMT reflow both sides, underfilled BGAs',
  estCostUsd: 12, evidence: PUB + ' ' + LAYOUT, unknowns: 'Outline, layer count and which side each chip is on: check against the board itself.',
});
const on = (id, ref, name, category, w, h, t, x, z, o = {}) => P(id, name, category, [w, t, h], [x, 0.2 - t / 2, z], { refDes: ref, parentId: 'logic-board', color: CHIP, explode: [0, -22, 0], ...o });
on('soc', 'U1', 'Apple A16 Bionic processor with 6 GB memory stacked on it', 'ic', 12, 12.5, 1.2, -21.5, 24.5, {
  package: 'Package-on-package BGA', candidates: ['APL1W10'], estCostUsd: 100, function: 'The application processor: six CPU cores, five GPU cores and the neural engine, with 6 GB of LPDDR5 memory stacked on top.',
  evidence: PUB + ' A16 Bionic (APL1W10) with 6 GB memory.',
});
on('nand', 'U2', '128 GB NAND flash storage', 'ic', 10.5, 13, 1.0, -15.25, 9.5, {
  package: 'BGA', candidates: ['Kioxia 128 GB NAND flash', 'SanDisk 128 GB NAND flash'], estCostUsd: 9, function: 'The 128 GB of storage (NVMe).', evidence: PUB + ' Supplier differs between units.', unknowns: 'Read the marking for the maker and part number.',
});
on('pmic-main', 'U3', 'Main power management IC (Apple design)', 'power', 9, 5, 0.8, -20.5, 34.5, {
  package: 'WLCSP / BGA', candidates: ['Apple APL10xx family'], estCostUsd: 5, confidence: 'assumed', evidence: CLASS, function: 'Makes the supply rails for the processor, memory and storage from the battery.', unknowns: 'Exact part number: read the marking.',
});
on('display-pmic', 'U4', 'Display power IC', 'power', 3.2, 3.2, 0.7, -12.5, 26, { package: 'WLCSP', candidates: [], estCostUsd: 1, confidence: 'assumed', evidence: CLASS, function: 'Makes the positive and negative supplies of the OLED panel.', unknowns: 'Maker and part number: read the marking.' });
on('audio-codec', 'U5', 'Audio codec', 'ic', 4.2, 4.2, 0.7, -12.6, 21.3, { package: 'WLCSP', candidates: ['Cirrus Logic 338S-series codec'], estCostUsd: 2, confidence: 'assumed', evidence: CLASS, function: 'Converts audio for the speakers and microphones.' });
on('audio-amp', 'U6', 'Speaker and haptic amplifiers', 'ic', 3, 3.5, 0.6, -19, -0.2, { qty: 2, copies: [[-15, 0.2 - 0.3, -0.2]], package: 'WLCSP', candidates: ['Cirrus Logic 338S-series amplifier'], estCostUsd: 1, confidence: 'assumed', evidence: CLASS, function: 'Drive the loudspeaker, the earpiece and the Taptic Engine.' });
on('usb-ctrl', 'U7', 'USB-C port controller (USB 2.0, Power Delivery)', 'ic', 3.5, 3.5, 0.7, -29.3, 14, { package: 'QFN / WLCSP', candidates: [], estCostUsd: 1, confidence: 'assumed', evidence: CLASS, function: 'Negotiates charging power and handles USB 2.0 data on the port.', unknowns: 'Maker and part number: read the marking.' });
on('sim-reader', 'J1', 'nano-SIM card reader', 'connector', 10.4, 13, 1.3, -26.6, 4, { color: CAN, finish: 'satin', package: 'Push-in reader, 6 contacts', estCostUsd: 0.5, function: 'Contacts for the nano-SIM tray (absent on eSIM-only models).', evidence: PUB });
on('modem', 'U8', 'Qualcomm Snapdragon X70 5G modem', 'ic', 9.5, 10, 0.9, -21.5, -9.5, { package: 'BGA', candidates: ['SDX70M'], estCostUsd: 22, function: 'The 5G / LTE cellular modem.', evidence: PUB + ' Snapdragon X70 (SDX70M).' });
on('charger-ic', 'U9', 'Battery charger and power path IC', 'power', 4, 4, 0.7, -28.8, -8, { package: 'WLCSP', candidates: ['Texas Instruments SN2012-series charger'], estCostUsd: 2, confidence: 'assumed', evidence: CLASS, function: 'Charges the battery from USB-C or the wireless receiver and feeds the system.', unknowns: 'Exact part number: read the marking.' });
on('wireless-rx', 'U10', 'Wireless charging receiver (Qi, MagSafe)', 'power', 4.5, 4.5, 0.7, -14.4, -9.5, { package: 'WLCSP', candidates: ['Broadcom BCM5936x family'], estCostUsd: 2.5, confidence: 'assumed', evidence: CLASS, function: 'Rectifies the power picked up by the charging coil, up to 15 W.' });
on('rf-transceiver', 'U11', 'Qualcomm 5G RF transceiver', 'ic', 6.2, 6.2, 0.8, -26.5, -19, { package: 'BGA', candidates: ['SDR735'], estCostUsd: 6, function: 'Converts between the modem and the radio front end.', evidence: PUB + ' SDR735.' });
on('rf-frontend', 'U12', '5G / LTE RF front-end modules', 'ic', 4.6, 5.5, 0.8, -20, -19, { qty: 3, copies: [[-22.3, -0.2, -28.5], [-22.3, -0.2, -35.5]], color: '#22242a', package: 'LGA module', candidates: ['Skyworks SKY58-series', 'Qorvo QM7-series', 'Broadcom AFEM-8 series'], estCostUsd: 3.5, confidence: 'assumed', evidence: CLASS, function: 'Power amplifiers, filters and switches between the transceiver and the antennas.', unknowns: 'Which makers and how many: read the markings.' });
on('pmic-modem', 'U13', 'Qualcomm modem power management IC', 'power', 4.5, 4.5, 0.8, -14.6, -19, { package: 'WLCSP', candidates: ['PMX65'], estCostUsd: 3, function: 'Supplies the modem and transceiver.', evidence: PUB + ' PMX65.' });
on('wifi-bt', 'U14', 'Wi-Fi 6 and Bluetooth 5.3 module', 'ic', 8.5, 9.5, 1.1, -15, -30.5, { color: CAN, finish: 'satin', package: 'Shielded module', candidates: ['Apple / USI 339S-series module'], estCostUsd: 6, confidence: 'assumed', evidence: CLASS, function: 'Wi-Fi 6 and Bluetooth 5.3 radio.', unknowns: 'Exact module: read the marking.' });
on('uwb', 'U15', 'Ultra Wideband chip (second generation)', 'ic', 4.5, 4.5, 0.8, -27.5, -28.5, { package: 'WLCSP', candidates: ['Apple U2'], estCostUsd: 3, function: 'Precision finding and ranging.', evidence: SPEC + ' Second-generation Ultra Wideband chip.' });
on('nfc', 'U16', 'NFC controller with secure element', 'ic', 4, 4, 0.7, -27.5, -35.5, { package: 'WLCSP', candidates: ['NXP SN2xx family'], estCostUsd: 2, confidence: 'assumed', evidence: CLASS, function: 'Apple Pay and NFC tag reading.', unknowns: 'Exact part number: read the marking.' });
on('b2b-long', 'J2', 'Board-to-board flex connectors (display, battery, front sensors, coil)', 'connector', 2.6, 7, 0.9, -11.2, 31.5, {
  qty: 4, copies: [[-11.2, -0.25, -2.5], [-30.5, -0.25, 22], [-10.9, -0.25, -15.8]], color: '#d9d2bd', package: 'Fine-pitch board-to-board receptacle', estCostUsd: 0.15, function: 'Where the display, battery, front sensor and charging-coil flexes press onto the board.', evidence: PUB + ' ' + LAYOUT,
});
on('b2b-wide', 'J3', 'Board-to-board flex connectors (rear cameras, charge port)', 'connector', 5, 2.2, 0.9, -12.5, 36.6, {
  qty: 3, copies: [[-27.5, -0.25, 36.6], [-14, -0.25, -38.3]], color: '#d9d2bd', package: 'Fine-pitch board-to-board receptacle', estCostUsd: 0.15, function: 'Where the two rear camera flexes and the charge-port flex press onto the board.', evidence: PUB + ' ' + LAYOUT,
});
P('connector-cowlings', 'Connector cowlings (steel brackets)', 'other', [9, 0.3, 12], [-13, -1.25, 32], {
  qty: 2, copies: [[-13, -1.25, -8]], round: 1.2, color: STEEL, finish: 'satin', explode: [0, -30, 0],
  function: 'Screwed-down plates that keep the flex connectors pressed onto the board.', material: 'Stainless steel, stamped', estCostUsd: 0.4, evidence: PUB,
});

// ------------------------------------------------------------------ cameras and front sensors
P('cam-main', 'Main camera, 48 MP with sensor-shift stabilisation', 'sensor', [14.5, 8.4, 14.5], [23.3, 2.3, 61.3], {
  color: '#8f949a', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [14.5, 5.4, 14.5], offset: [0, -1.5, 0], round: 1.6, color: '#8f949a', finish: 'satin' },
    { shape: 'cylinder', axis: 'y', size: cyl(9.6, 2.9), offset: [0, 2.65, 0], color: '#121316', finish: 'matte' },
    { shape: 'cylinder', axis: 'y', size: cyl(6.2, 0.15), offset: [0, 4.12, 0], color: '#1a2440', finish: 'glass' },
  ],
  function: 'The main rear camera: 48 MP, 26 mm, f/1.6, with second-generation sensor-shift stabilisation.', package: 'Camera module on a flex', candidates: ['Sony 48 MP stacked CMOS sensor'],
  estCostUsd: 22, evidence: SPEC + ' ' + PUB + ' Sensor reported as Sony.', unknowns: 'Sensor part number: not printed on the module.',
});
P('cam-ultrawide', 'Ultra Wide camera, 12 MP', 'sensor', [12.5, 8.4, 12.5], [8.7, 2.3, 45.3], {
  color: '#8f949a', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [12.5, 5.4, 12.5], offset: [0, -1.5, 0], round: 1.4, color: '#8f949a', finish: 'satin' },
    { shape: 'cylinder', axis: 'y', size: cyl(8.6, 2.9), offset: [0, 2.65, 0], color: '#121316', finish: 'matte' },
    { shape: 'cylinder', axis: 'y', size: cyl(5.2, 0.15), offset: [0, 4.12, 0], color: '#1a2440', finish: 'glass' },
  ],
  function: 'The second rear camera: 12 MP, 13 mm, f/2.4, 120 degree field of view.', package: 'Camera module on a flex', candidates: ['Sony 12 MP CMOS sensor'], estCostUsd: 9, evidence: SPEC + ' ' + PUB,
});
P('camera-bracket', 'Rear camera bracket', 'other', [30, 0.3, 31], [16, -2.05, 53.3], {
  round: 2, color: STEEL, finish: 'satin', explode: [0, -26, 0], function: 'Holds both rear cameras in line and shields them.', material: 'Stainless steel, stamped', estCostUsd: 0.6, evidence: PUB + ' ' + LAYOUT,
});
P('truedepth', 'TrueDepth system: front camera, infrared camera, dot projector, flood illuminator', 'sensor', [20, 3.4, 6.4], [0, -0.6, 62.6], {
  color: '#6f7479', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [20, 1.0, 6.4], offset: [0, 1.2, 0], round: 1, color: '#6f7479', finish: 'satin' },
    { shape: 'box', size: [5.5, 3.2, 5.5], offset: [6.4, -0.1, 0], color: '#1b1c1f' },
    { shape: 'cylinder', axis: 'y', size: cyl(3.0, 0.2), offset: [6.4, -1.6, 0], color: '#141c33', finish: 'glass' },
    { shape: 'box', size: [4.6, 3.0, 4.6], offset: [-1.2, 0, 0], color: '#1b1c1f' },
    { shape: 'cylinder', axis: 'y', size: cyl(2.4, 0.2), offset: [-1.2, -1.5, 0], color: '#2a1030', finish: 'glass' },
    { shape: 'box', size: [4.2, 3.0, 5.0], offset: [-6.8, 0, 0], color: '#2b2d31' },
    { shape: 'cylinder', axis: 'y', size: cyl(2.2, 0.2), offset: [-6.8, -1.5, 0], color: '#3a0f14', finish: 'glass' },
  ],
  function: 'Behind the Dynamic Island: the 12 MP front camera and the Face ID parts (infrared camera, dot projector and flood illuminator).', package: 'Bracketed module on a flex',
  estCostUsd: 16, evidence: SPEC + ' ' + PUB, unknowns: 'The order of the parts along the bracket is estimated.',
});
P('earpiece', 'Earpiece speaker', 'electromech', [14, 3.0, 5.5], [-20, -0.6, 67.5], {
  round: 1.2, color: '#2c2e31', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [14, 3.0, 5.5], offset: [0, 0, 0], round: 1.2, color: '#2c2e31' },
    { shape: 'box', size: [9, 0.1, 3.2], offset: [0, -1.52, 0], round: 1.2, color: '#8a8f95', finish: 'metal' },
  ],
  function: 'The speaker for calls at the top edge; with the bottom speaker it plays stereo.', estCostUsd: 1.5, evidence: PUB + ' ' + LAYOUT,
});
P('prox-als', 'Proximity and ambient light sensors', 'sensor', [4, 1.0, 3], [12.6, -1.7, 68.6], {
  color: '#1b1c1f', explode: [0, -12, 0], function: 'Turn the screen off at the ear and set its brightness.', package: 'On the front sensor flex', estCostUsd: 1.2, confidence: 'assumed', evidence: CLASS, unknowns: 'Exact position: behind the display near the Dynamic Island.',
});

// ------------------------------------------------------------------ bottom: haptics, speaker, port, microphones
P('taptic', 'Taptic Engine', 'electromech', [23, 3.6, 17.5], [-20.5, -0.5, -59.5], {
  round: 2, color: '#7d8288', finish: 'satin', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [23, 3.6, 17.5], offset: [0, 0, 0], round: 2, color: '#7d8288', finish: 'satin' },
    { shape: 'box', size: [17, 0.06, 5], offset: [0, -1.82, 2.5], round: 0.6, color: '#5d6166', finish: 'matte' },
  ],
  function: 'The linear motor that makes taps and vibrations.', material: 'Steel can with a moving mass on springs', package: 'Linear resonant actuator', estCostUsd: 4, evidence: PUB + ' ' + LAYOUT,
});
P('speaker', 'Loudspeaker module', 'electromech', [25, 3.6, 19], [19.5, -0.5, -60], {
  round: 2, color: '#1f2023', explode: [0, -12, 0],
  shapes: [
    { shape: 'box', size: [25, 3.6, 19], offset: [0, 0, 0], round: 2, color: '#1f2023' },
    { shape: 'box', size: [12, 0.08, 8.5], offset: [-3, -1.83, 1], round: 1.5, color: '#a2a7ad', finish: 'metal' },
  ],
  function: 'The main speaker, firing through the holes in the bottom edge.', material: 'Plastic acoustic chamber with a micro-speaker', estCostUsd: 3, evidence: PUB + ' ' + LAYOUT,
});
P('usbc', 'USB-C port on its flex', 'connector', [8.9, 3.2, 7.3], [0, -0.3, -68.3], {
  color: '#b9bec3', finish: 'metal', explode: [0, -12, 0], function: 'Charging and USB 2.0 data (the iPhone 15 does not have USB 3).', package: 'USB Type-C receptacle, flex-mounted', estCostUsd: 2.5, evidence: SPEC + ' USB-C with USB 2.0.',
});
P('mic-bottom', 'Bottom microphones', 'sensor', [3.5, 1.0, 2.7], [-10.5, -1.2, -70.6], {
  qty: 2, copies: [[-23, -1.2, -70.6]], color: '#c9ccd0', finish: 'satin', explode: [0, -12, 0], package: 'MEMS microphone', candidates: [], estCostUsd: 0.5, function: 'Pick up the voice on calls.', evidence: PUB + ' ' + LAYOUT, unknowns: 'Maker: read the marking.',
});
P('magsafe-coil', 'Wireless charging coil with MagSafe magnet ring', 'power', cyl(56, 0.55), [0, 1.575, -4], {
  shape: 'cylinder', axis: 'y', color: '#3a3d42', explode: [0, 14, 0],
  shapes: [
    { shape: 'cylinder', axis: 'y', size: cyl(56, 0.5), offset: [0, 0, 0], color: '#3a3d42', finish: 'satin' },
    { shape: 'cylinder', axis: 'y', size: cyl(47, 0.52), offset: [0, 0, 0], color: '#b87333', finish: 'metal' },
    { shape: 'cylinder', axis: 'y', size: cyl(20, 0.54), offset: [0, 0, 0], color: '#2a2c30', finish: 'matte' },
  ],
  function: 'Receives wireless charging power; the ring of magnets around it aligns MagSafe chargers and accessories.', material: 'Copper coil on a ferrite sheet, ring of magnets, NFC antenna', estCostUsd: 5, evidence: SPEC + ' ' + PUB,
});
P('screws-internal', 'Internal screws', 'fastener', cyl(1.6, 1.4), [-31, -1.3, 37], {
  shape: 'cylinder', axis: 'y', qty: 14, color: '#8a8d91', finish: 'metal', explode: [0, -36, 0],
  copies: [[-10.5, -1.3, 37], [-31, -1.3, -39], [-10.5, -1.3, -39], [-17, -1.3, 37.6], [-9, -1.3, 27], [-9, -1.3, -13], [2, -1.9, 67.5], [30, -1.9, 39.5], [2, -1.9, 39.5], [-31, -2.0, -52], [-10, -2.0, -67], [8.5, -2.0, -52], [31, -2.0, -68]],
  function: 'Hold the board, the cowlings, the camera bracket, the Taptic Engine and the speaker.', material: 'Steel, tri-point and Phillips heads', estCostUsd: 0.02, evidence: PUB + ' Count and positions estimated.',
});

// ------------------------------------------------------------------ flex cables
const flex = (id, name, pts, width, o = {}) => {
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
  const c = lo.map((v, i) => (v + hi[i]) / 2);
  const fa = o.faceAxis ?? 'y', fi = 'xyz'.indexOf(fa);
  const size = lo.map((v, i) => Math.max(hi[i] - v + (i === fi ? 0.3 : width), 0.3));
  const { faceAxis, ...rest } = o;
  return P(id, name, 'connector', size, c, {
    color: AMBER, finish: 'flex', explode: [0, -24, 0], material: 'Polyimide flex circuit', process: 'Flexible printed circuit with a pressed-on board connector',
    flex: { points: pts.map((p) => p.map((v, i) => +(v - c[i]).toFixed(3))), width, thickness: 0.16, faceAxis: fa },
    estCostUsd: 1, evidence: PUB + ' The route is drawn approximately.', ...rest,
  });
};
flex('flex-display', 'Display flex', [[4, -2.3, 31.5], [-5, -2.3, 31.5], [-8.6, -2.0, 31.5], [-10.2, -1.5, 31.5], [-11.2, -1.0, 31.5]], 7, { explode: [0, -38, 0], color: DARK_FLEX, function: 'Carries the picture (MIPI DSI), touch and power between the logic board and the display.', estCostUsd: 2 });
flex('flex-battery', 'Battery flex', [[-5.4, -0.9, 14], [-7.6, -1.5, 13.5], [-8.3, -1.7, 5], [-9, -1.7, -1.5], [-11.2, -1.1, -2.5]], 4.5, { function: 'Connects the battery and its gauge to the logic board.', estCostUsd: 0.8 });
flex('flex-cam-main', 'Main camera flex', [[16.2, -1.75, 58], [2, -1.75, 56.5], [-16, -1.75, 50.5], [-27, -1.75, 43.5], [-27.5, -1.6, 39], [-27.5, -1.0, 36.6]], 5, { color: DARK_FLEX, function: 'Carries the image data (MIPI CSI-2), control and power of the main camera.', estCostUsd: 1.5 });
flex('flex-cam-ultrawide', 'Ultra Wide camera flex', [[2.6, -1.75, 45], [-3.5, -1.75, 44.2], [-9.5, -1.75, 41.5], [-12.3, -1.6, 39], [-12.5, -1.0, 36.6]], 4.5, { color: DARK_FLEX, function: 'Carries the image data, control and power of the Ultra Wide camera.', estCostUsd: 1.2 });
flex('flex-truedepth', 'Front camera and Face ID flex', [[-10, -1.75, 62.6], [-16, -1.75, 59], [-27, -1.75, 52.5], [-32.2, -1.75, 44], [-32.2, -1.75, 28], [-31.6, -1.5, 24], [-30.6, -1.0, 22]], 3.2, { function: 'Connects the TrueDepth parts, the earpiece and the front sensors to the logic board.', estCostUsd: 1.5 });
flex('flex-dock', 'Charge port flex', [[0, -1.9, -64.6], [-2.5, -1.9, -58], [-4.5, -1.9, -51], [-8.6, -1.9, -45.5], [-12.6, -1.7, -41.5], [-14, -1.0, -38.3]], 4.2, { function: 'Carries charging power and USB 2.0 from the port, and the bottom microphones, to the logic board.', estCostUsd: 2 });
flex('flex-upper', 'Flash, rear microphone and side button flex', [[33.6, -1.75, 41], [32.6, -1.75, 47], [32.6, -1.75, 66], [30.4, -1.75, 70.6], [14, -1.75, 70.6], [9.2, -1.75, 67.6], [8.2, -1.6, 63.6]], 2.4, { function: 'Links the side button, the flash and the rear microphone; it joins the front sensor flex on its way to the board.', estCostUsd: 1 });
flex('flex-buttons-left', 'Volume and ring switch flex', [[-34.2, -0.4, 47.5], [-34.2, -0.4, 34], [-34.2, -0.4, 17.5]], 2.6, { faceAxis: 'x', function: 'Runs along the left wall behind the ring switch and the volume buttons.', estCostUsd: 0.8 });
flex('flex-side-button', 'Side button flex', [[34.2, -0.4, 20.5], [34.2, -0.4, 30], [34.2, -0.9, 40]], 2.6, { faceAxis: 'x', function: 'Runs along the right wall behind the side button.', estCostUsd: 0.6 });
flex('flex-coil', 'Wireless charging coil flex', [[-7.8, 1.5, -15.2], [-7.8, 0.2, -16.0], [-8.1, -1.3, -16.4], [-9.4, -1.6, -16.1], [-10.9, -1.0, -15.8]], 3.2, { faceAxis: 'x', explode: [0, -18, 0], function: 'Brings the charging coil and the NFC antenna round the edge of the logic board to its connector.', estCostUsd: 0.8 });

// ------------------------------------------------------------------ connections
let cn = 0;
const C = (from, to, kind, label, o = {}) => ({ id: `c${++cn}`, from, to, kind, label, confidence: 'inferred', evidence: 'Follows from the published architecture of the iPhone 15; values are estimates.', ...o });
const connections = [
  C('usbc', 'usb-ctrl', 'signal', 'USB 2.0 data and Power Delivery', { protocol: 'USB 2.0, USB PD (CC)', medium: 'Charge port flex' }),
  C('usbc', 'charger-ic', 'power', 'Charging power from the port', { voltageV: 9, currentA: 2.2, powerW: 20, medium: 'Charge port flex', evidence: 'Apple: fast charge with a 20 W adapter. Peak value.' }),
  C('magsafe-coil', 'wireless-rx', 'power', 'Wireless charging power', { voltageV: 9, currentA: 1.7, powerW: 15, medium: 'Coil flex', evidence: 'Apple: MagSafe up to 15 W. Peak value.' }),
  C('wireless-rx', 'charger-ic', 'power', 'Rectified wireless power', { voltageV: 9, currentA: 1.5, powerW: 13.5 }),
  C('charger-ic', 'battery', 'power', 'Battery charge and discharge', { voltageV: 3.87, currentA: 4.4, powerW: 17, medium: 'Battery flex', evidence: 'Battery 3.87 V nominal; charge current estimated from the 20 W input.' }),
  C('battery', 'pmic-main', 'power', 'Battery to main power management', { voltageV: 3.87, currentA: 2.6, powerW: 10, evidence: 'Peak system load estimated.' }),
  C('pmic-main', 'soc', 'power', 'Processor core and memory rails', { voltageV: 0.8, currentA: 6.5, powerW: 5.2, confidence: 'assumed' }),
  C('pmic-main', 'nand', 'power', 'Storage rails', { voltageV: 1.8, currentA: 0.25, powerW: 0.45, confidence: 'assumed' }),
  C('pmic-main', 'display-pmic', 'power', 'Display supply', { voltageV: 3.87, currentA: 0.7, powerW: 2.7, confidence: 'assumed' }),
  C('display-pmic', 'display', 'power', 'OLED panel supplies', { voltageV: 4.6, currentA: 0.5, powerW: 2.3, medium: 'Display flex', confidence: 'assumed' }),
  C('pmic-main', 'cam-main', 'power', 'Main camera supply', { voltageV: 2.8, currentA: 0.25, powerW: 0.7, medium: 'Main camera flex', confidence: 'assumed' }),
  C('pmic-main', 'cam-ultrawide', 'power', 'Ultra Wide camera supply', { voltageV: 2.8, currentA: 0.15, powerW: 0.42, medium: 'Ultra Wide camera flex', confidence: 'assumed' }),
  C('pmic-main', 'truedepth', 'power', 'Front camera and Face ID supply', { voltageV: 2.8, currentA: 0.2, powerW: 0.56, medium: 'Front camera and Face ID flex', confidence: 'assumed' }),
  C('battery', 'pmic-modem', 'power', 'Battery to modem power management', { voltageV: 3.87, currentA: 0.7, powerW: 2.7, confidence: 'assumed' }),
  C('pmic-modem', 'modem', 'power', 'Modem rails', { voltageV: 0.9, currentA: 1.6, powerW: 1.4, confidence: 'assumed' }),
  C('pmic-modem', 'rf-transceiver', 'power', 'Transceiver rails', { voltageV: 1.8, currentA: 0.3, powerW: 0.54, confidence: 'assumed' }),
  C('battery', 'rf-frontend', 'power', 'Power amplifier supply', { voltageV: 3.87, currentA: 0.5, powerW: 1.9, confidence: 'assumed' }),
  C('pmic-main', 'wifi-bt', 'power', 'Wi-Fi and Bluetooth supply', { voltageV: 1.8, currentA: 0.3, powerW: 0.54, confidence: 'assumed' }),
  C('battery', 'audio-amp', 'power', 'Amplifier supply', { voltageV: 3.87, currentA: 0.6, powerW: 2.3, confidence: 'assumed' }),
  C('soc', 'display', 'signal', 'Picture to the display', { protocol: 'MIPI DSI', medium: 'Display flex' }),
  C('display', 'soc', 'signal', 'Touch', { protocol: 'SPI / I2C', medium: 'Display flex', confidence: 'assumed' }),
  C('cam-main', 'soc', 'signal', 'Main camera image data', { protocol: 'MIPI CSI-2', medium: 'Main camera flex' }),
  C('cam-ultrawide', 'soc', 'signal', 'Ultra Wide camera image data', { protocol: 'MIPI CSI-2', medium: 'Ultra Wide camera flex' }),
  C('truedepth', 'soc', 'signal', 'Front camera and Face ID data', { protocol: 'MIPI CSI-2, I2C', medium: 'Front camera and Face ID flex' }),
  C('soc', 'nand', 'signal', 'Storage', { protocol: 'NVMe over PCIe' }),
  C('soc', 'modem', 'signal', 'Cellular data link', { protocol: 'PCIe / USB', confidence: 'assumed' }),
  C('modem', 'rf-transceiver', 'signal', 'Baseband to transceiver', { protocol: 'Digital IQ', confidence: 'assumed' }),
  C('rf-transceiver', 'rf-frontend', 'rf', 'Cellular transmit and receive'),
  C('rf-frontend', 'antenna-breaks-ends', 'rf', 'Cellular antennas in the frame', { medium: 'Antenna feeds to the frame segments' }),
  C('wifi-bt', 'antenna-breaks-sides', 'rf', 'Wi-Fi and Bluetooth antennas in the frame', { medium: 'Antenna feeds to the frame segments', confidence: 'assumed' }),
  C('nfc', 'magsafe-coil', 'rf', 'NFC antenna around the charging coil', { medium: 'Coil flex', confidence: 'assumed' }),
  C('soc', 'wifi-bt', 'signal', 'Wi-Fi and Bluetooth data', { protocol: 'PCIe, UART', confidence: 'assumed' }),
  C('soc', 'uwb', 'signal', 'Ultra Wideband', { protocol: 'SPI', confidence: 'assumed' }),
  C('soc', 'usb-ctrl', 'signal', 'USB data', { protocol: 'USB 2.0' }),
  C('soc', 'audio-codec', 'signal', 'Audio', { protocol: 'I2S', confidence: 'assumed' }),
  C('audio-codec', 'audio-amp', 'signal', 'Audio to the amplifiers', { protocol: 'I2S', confidence: 'assumed' }),
  C('audio-amp', 'speaker', 'signal', 'Loudspeaker drive', { protocol: 'Class-D audio', medium: 'Charge port flex', confidence: 'assumed' }),
  C('audio-amp', 'earpiece', 'signal', 'Earpiece drive', { protocol: 'Class-D audio', medium: 'Front camera and Face ID flex', confidence: 'assumed' }),
  C('audio-amp', 'taptic', 'signal', 'Haptic drive', { protocol: 'Class-D drive', medium: 'Charge port flex', confidence: 'assumed' }),
  C('mic-bottom', 'audio-codec', 'signal', 'Bottom microphones', { protocol: 'PDM', medium: 'Charge port flex', confidence: 'assumed' }),
  C('rear-mic', 'audio-codec', 'signal', 'Rear microphone', { protocol: 'PDM', medium: 'Flash, rear microphone and side button flex', confidence: 'assumed' }),
  C('soc', 'flash', 'signal', 'Flash drive', { protocol: 'LED driver', medium: 'Flash, rear microphone and side button flex', confidence: 'assumed' }),
  C('btn-side', 'pmic-main', 'signal', 'Side button', { protocol: 'GPIO', medium: 'Side button flex' }),
  C('btn-vol-up', 'soc', 'signal', 'Volume up', { protocol: 'GPIO', medium: 'Volume and ring switch flex' }),
  C('btn-vol-down', 'soc', 'signal', 'Volume down', { protocol: 'GPIO', medium: 'Volume and ring switch flex' }),
  C('switch-ring', 'soc', 'signal', 'Ring / Silent', { protocol: 'GPIO', medium: 'Volume and ring switch flex' }),
  C('sim-tray', 'sim-reader', 'mechanical', 'SIM tray slides into its reader'),
  C('sim-reader', 'modem', 'signal', 'SIM', { protocol: 'ISO 7816' }),
  C('screw-pentalobe', 'frame', 'mechanical', 'Bottom screws hold the display assembly', { medium: 'Pentalobe P2' }),
  C('display', 'frame', 'mechanical', 'Display bonded and clipped into the frame', { medium: 'Perimeter adhesive and clips' }),
  C('back-glass', 'frame', 'mechanical', 'Back glass bonded and clipped to the frame', { medium: 'Adhesive and clips' }),
  C('screws-internal', 'logic-board', 'mechanical', 'Board and brackets screwed to the frame'),
  C('battery-adhesive', 'battery', 'mechanical', 'Battery held by stretch-release strips'),
];

const controls = [
  { partId: 'btn-side', label: 'Side button', effect: 'power', action: 'A press wakes the screen or puts the phone to sleep.', affects: ['display'] },
  { partId: 'btn-vol-up', label: 'Volume up', effect: 'level-up', action: 'Raises the volume of the speakers.', affects: ['speaker', 'earpiece'] },
  { partId: 'btn-vol-down', label: 'Volume down', effect: 'level-down', action: 'Lowers the volume of the speakers.', affects: ['speaker', 'earpiece'] },
  { partId: 'switch-ring', label: 'Ring / Silent', effect: 'toggle', action: 'Switches between ringing aloud and silent with a tap from the Taptic Engine.', affects: ['speaker', 'taptic'] },
];

const raw = {
  product: {
    name: 'iPhone 15 (128 GB)',
    category: 'Smartphone',
    summary: 'A reference model of the Apple iPhone 15 with 128 GB of storage, laid out by hand from Apple\'s published dimensions (147.6 x 71.6 x 7.80 mm, 171 g) and from what public teardown reports show: aluminium frame with matte colour-infused back glass, 6.1 inch OLED with the Dynamic Island, 48 MP main and 12 MP Ultra Wide cameras, A16 Bionic, Snapdragon X70 modem, 3349 mAh battery, MagSafe coil, Taptic Engine and USB-C. Nothing here was measured on a unit: inside positions and sizes are approximate, chips are as reported or typical, and costs are rough public estimates. The scale comes from the published outer dimensions.',
    dimensionsMm: [71.6, 7.8, 147.6],
    powerInput: 'USB-C (USB 2.0), about 20 W wired; MagSafe and Qi wireless up to 15 W; 3349 mAh Li-ion battery',
  },
  parts,
  connections,
  controls,
  unknowns: [
    'Which side of the phone the logic board and the battery are on, and the exact outline of the board: drawn from teardown photos, to be checked on a unit.',
    'Exact part numbers of the power, audio, NFC, Wi-Fi and RF front-end chips: read the markings.',
    'Suppliers of the display, storage and battery differ between units.',
    'Flex cable routes are drawn approximately; the real ones fold and overlap more.',
    'Costs are rough public estimates of the bill of materials, not quotes.',
  ],
  verifySteps: [
    'Weigh the phone (171 g) and measure the outside (147.6 x 71.6 x 7.80 mm) to confirm the model.',
    'Open it from the display side after warming the edge, and photograph the inside before touching anything: compare the layout with this model.',
    'Read the markings of every chip on the logic board and replace the likely part numbers here.',
    'Read the battery label for capacity, voltage and maker.',
    'Measure the board outline and the position of each connector.',
  ],
  safety: [
    'The lithium-ion battery can catch fire if bent or punctured: do not pry under it; pull the adhesive strips.',
    'The display and back are glass: wear eye protection and tape cracked glass before opening.',
    'Disconnect the battery flex first, before any other connector.',
    'The Face ID parts are paired to the logic board: damaging their flex disables Face ID.',
  ],
};

const teardown = sanitizeTeardown(raw, 'hand-modelled');
teardown.meta = { source: 'reference', model: 'Laid out by hand from Apple\'s published dimensions and public teardown reports', createdAt: '2026-12-09T11:30:00.000Z' };
if (teardown.parts.length !== parts.length) throw new Error(`parts lost: ${teardown.parts.length} of ${parts.length}`);
if (teardown.connections.length !== connections.length) throw new Error(`connections lost: ${teardown.connections.length} of ${connections.length}`);

const now = '2026-12-09T11:30:00.000Z';
const doc = {
  id: ID,
  title: 'iPhone 15 (128 GB)',
  createdAt: now,
  updatedAt: now,
  project: { id: ID, mode: 'teardown', prompt: 'iPhone 15 with 128 GB storage, as it really is', phase: 'ready', answers: {}, since: Date.parse(now), error: '', turns: [], fromStore: true, note: 'A reference model laid out by hand from Apple\'s published dimensions and public teardown reports. No AI and no tokens were used. Inside positions are approximate.' },
  teardown,
  original: teardown,
};
mkdirSync(new URL('./', OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(doc, null, 1));
// The same model is the site's built-in sample (Open the sample, the start preview): written as a module the Lab imports.
writeFileSync(new URL('../src/teardown/lib/sampleIphone.ts', import.meta.url), `// Generated by scripts/teardown-iphone15.mjs (npm run teardown:iphone15). Do not edit: change the script and run it again.\nimport type { Teardown } from './types';\n\nexport const IPHONE_15 = ${JSON.stringify(teardown)} as unknown as Teardown;\n`);
const cost = teardown.parts.reduce((s, p) => s + (p.estCostUsd ?? 0) * p.qty, 0);
console.log(`${ID}: ${teardown.parts.length} parts (${teardown.parts.reduce((s, p) => s + p.qty, 0)} pieces), ${teardown.connections.length} connections, ${teardown.parts.filter((p) => p.flex).length} flex cables, about $${cost.toFixed(0)} in parts`);
