# Portable Bluetooth speaker (sample): board reconstruction

Made by Teardown Lab from a description or photos. Two-driver battery speaker in a two-piece ABS housing. One main board carries a Bluetooth audio module, a class-D amplifier and a linear Li-ion charger fed from USB-C. A single 18650 cell supplies the amplifier directly and the logic through a 3.3 V regulator.

## What is here

| File | Use |
| --- | --- |
| `*.kicad_pcb` | Open in KiCad 6 or newer. Outline, one footprint per part, pads, nets, and autorouted traces and vias on two layers. |
| `gerbers/` | Gerber and drill files. See the README inside for the layer list. |
| `1-click-bom.tsv` | Parts list in the Kitspace 1-click BOM format. Fill in the distributor columns to buy the parts in one go. |
| `kitspace.yaml` | Lets kitspace.org show this folder as a project once it is in a public git repository. |

## Before you build anything

- Part positions and the outline are **estimates**. Measure the real board.
- Pads are **typical for each part class**, not the real land patterns. Replace each footprint with the right one from the KiCad library.
- The copper traces are an **autorouted first pass**, not checked for current, impedance or noise, and not the original routing of a photographed product. Review and re-route.
- Part numbers in the BOM are candidates until a marking is read.
