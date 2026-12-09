# XbotGo AI sports tracking camera with handheld remote: board reconstruction

Made by Teardown Lab from a description or photos. Lime-green soft-touch body with a built-in wide-angle camera, dark grey end caps printed 'XbotGo', a rotating round base and a clamp-style holder on top, plus a separate grey key remote marked 'Xbot'. Only the exterior is shown, so every internal part (boards, cells, motor, chips) is inferred or assumed from the product class. Scale is estimated by assuming the lens bezel is about 40 mm wide; the main unit is taken as roughly 96 x 68 x 147 mm and the remote as 40 x 12 x 86 mm.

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
