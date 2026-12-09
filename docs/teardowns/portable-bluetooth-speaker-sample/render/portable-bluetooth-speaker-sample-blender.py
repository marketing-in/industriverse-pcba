# Teardown Lab export for Blender 3.6+
# Portable Bluetooth speaker (sample)
# Geometry is an approximate reconstruction, not a measured model.
# Run from the Scripting tab. Press Space to play the exploded view.
# Press F12 to render a still, or Ctrl+F12 to render the animation.
#
# Without opening Blender:
#   blender -b -P this_file.py -- --render prototype.png            (assembled)
#   blender -b -P this_file.py -- --render exploded.png --frame 60  (exploded)
#   blender -b -P this_file.py -- --render prototype.png --fast     (Eevee, seconds not minutes)

import json
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

DATA = json.loads("{\"name\":\"Portable Bluetooth speaker (sample)\",\"parts\":[{\"id\":\"grille\",\"name\":\"Front grille\",\"category\":\"enclosure\",\"function\":\"Protects the drivers and lets sound through.\",\"package\":\"\",\"material\":\"Perforated steel, powder coated\",\"confidence\":\"observed\",\"color\":\"#8d9399\",\"explode\":[0,-84,0],\"instances\":[[0,-32,0]],\"prims\":[{\"kind\":\"box\",\"size\":[146,1.2,62],\"center\":[0,0,0]}]},{\"id\":\"baffle\",\"name\":\"Front baffle\",\"category\":\"enclosure\",\"function\":\"Holds both drivers and seals the front of the acoustic chamber.\",\"package\":\"\",\"material\":\"ABS, about 2 mm wall\",\"confidence\":\"inferred\",\"color\":\"#454b50\",\"explode\":[0,-62,0],\"instances\":[[0,-20,0]],\"prims\":[{\"kind\":\"box\",\"size\":[150,2,66],\"center\":[0,-10,0]},{\"kind\":\"box\",\"size\":[2,20,66],\"center\":[-74,1,0]},{\"kind\":\"box\",\"size\":[2,20,66],\"center\":[74,1,0]},{\"kind\":\"box\",\"size\":[146,20,2],\"center\":[0,1,-32]},{\"kind\":\"box\",\"size\":[146,20,2],\"center\":[0,1,32]}]},{\"id\":\"rear\",\"name\":\"Rear housing\",\"category\":\"enclosure\",\"function\":\"Main chamber. Carries the board, the cell, the key board and the port cut-out.\",\"package\":\"\",\"material\":\"ABS, about 2 mm wall\",\"confidence\":\"observed\",\"color\":\"#3b4146\",\"explode\":[0,64,0],\"instances\":[[0,11,0]],\"prims\":[{\"kind\":\"box\",\"size\":[150,2,66],\"center\":[0,19,0]},{\"kind\":\"box\",\"size\":[2,38,66],\"center\":[-74,-1,0]},{\"kind\":\"box\",\"size\":[2,38,66],\"center\":[74,-1,0]},{\"kind\":\"box\",\"size\":[146,38,2],\"center\":[0,-1,-32]},{\"kind\":\"box\",\"size\":[146,38,2],\"center\":[0,-1,32]}]},{\"id\":\"radiator\",\"name\":\"Passive radiator\",\"category\":\"electromech\",\"function\":\"Unpowered diaphragm tuned to extend bass from the small sealed volume.\",\"package\":\"\",\"material\":\"Rubber surround with a steel mass plate\",\"confidence\":\"inferred\",\"color\":\"#5a5f64\",\"explode\":[0,88,0],\"instances\":[[0,30,6]],\"prims\":[{\"kind\":\"box\",\"size\":[64,3,34],\"center\":[0,0,0]}]},{\"id\":\"drv-l\",\"name\":\"SPK1 Driver, left\",\"category\":\"electromech\",\"function\":\"Full-range speaker, 45 mm, 4 Ω, 3 W nominal.\",\"package\":\"\",\"material\":\"Paper cone, ferrite magnet, steel basket\",\"confidence\":\"inferred\",\"color\":\"#2c2f33\",\"explode\":[-10,-34,0],\"instances\":[[-40,-18,0]],\"prims\":[{\"kind\":\"cyl\",\"radius\":23,\"length\":22,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"drv-r\",\"name\":\"SPK2 Driver, right\",\"category\":\"electromech\",\"function\":\"Full-range speaker, 45 mm, 4 Ω, 3 W nominal.\",\"package\":\"\",\"material\":\"Paper cone, ferrite magnet, steel basket\",\"confidence\":\"inferred\",\"color\":\"#2c2f33\",\"explode\":[10,-34,0],\"instances\":[[40,-18,0]],\"prims\":[{\"kind\":\"cyl\",\"radius\":23,\"length\":22,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"pcb\",\"name\":\"PCB1 Main board\",\"category\":\"pcb\",\"function\":\"Carries the radio, amplifier, charger and all connectors.\",\"package\":\"\",\"material\":\"FR-4, 1.6 mm, 2 layers, green solder mask, HASL finish\",\"confidence\":\"inferred\",\"color\":\"#2f6b4f\",\"explode\":[0,6,-62],\"instances\":[[0,11,-27]],\"prims\":[{\"kind\":\"box\",\"size\":[96,34,1.6],\"center\":[0,0,0]}]},{\"id\":\"u1\",\"name\":\"U1 Bluetooth audio SoC module\",\"category\":\"ic\",\"function\":\"Bluetooth radio, audio decode, DAC, key scanning and LED control.\",\"package\":\"Castellated module, about 16 × 12 mm\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#1f2428\",\"explode\":[0,6,-34],\"instances\":[[-32,10,-25]],\"prims\":[{\"kind\":\"box\",\"size\":[16,12,2.4],\"center\":[0,0,0]}]},{\"id\":\"ant1\",\"name\":\"ANT1 PCB trace antenna\",\"category\":\"antenna\",\"function\":\"2.4 GHz meandered inverted-F antenna with a copper keep-out beneath it.\",\"package\":\"\",\"material\":\"Etched copper\",\"confidence\":\"assumed\",\"color\":\"#c58a4a\",\"explode\":[0,6,-40],\"instances\":[[-32,-3.5,-26.1]],\"prims\":[{\"kind\":\"box\",\"size\":[14,3,0.2],\"center\":[0,0,0]}]},{\"id\":\"y1\",\"name\":\"Y1 Crystal, 24 MHz\",\"category\":\"passive\",\"function\":\"Reference clock for the radio.\",\"package\":\"SMD 3225\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#c9ced3\",\"explode\":[0,6,-36],\"instances\":[[-18,14,-25.8]],\"prims\":[{\"kind\":\"box\",\"size\":[3.2,2.5,0.8],\"center\":[0,0,0]}]},{\"id\":\"u5\",\"name\":\"U5 3.3 V regulator\",\"category\":\"power\",\"function\":\"Low-dropout regulator. Drops cell voltage to 3.3 V for the logic.\",\"package\":\"SOT-23-3\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#23282c\",\"explode\":[0,6,-36],\"instances\":[[-12,20,-25.65]],\"prims\":[{\"kind\":\"box\",\"size\":[3,1.6,1.1],\"center\":[0,0,0]}]},{\"id\":\"u2\",\"name\":\"U2 Class-D stereo amplifier\",\"category\":\"ic\",\"function\":\"Filterless bridge-tied-load amplifier, about 3 W per channel into 4 Ω.\",\"package\":\"SOP-16\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#1f2428\",\"explode\":[0,6,-34],\"instances\":[[8,8,-25.4]],\"prims\":[{\"kind\":\"box\",\"size\":[10,4,1.6],\"center\":[0,0,0]}]},{\"id\":\"fb\",\"name\":\"FB1–FB4 Output ferrite beads\",\"category\":\"passive\",\"function\":\"Damp switching edges on the four speaker lines to limit radiated emissions.\",\"package\":\"0805\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#6b6f73\",\"explode\":[0,6,-38],\"instances\":[[8,0.5,-25.7]],\"prims\":[{\"kind\":\"box\",\"size\":[9,2.4,1],\"center\":[0,0,0]}]},{\"id\":\"c1\",\"name\":\"C1 Bulk capacitor, 470 µF\",\"category\":\"passive\",\"function\":\"Holds up the cell rail during bass peaks.\",\"package\":\"Radial electrolytic, 6.3 × 8 mm\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#27456b\",\"explode\":[0,6,-30],\"instances\":[[22,10,-22.2]],\"prims\":[{\"kind\":\"cyl\",\"radius\":3.15,\"length\":8,\"axis\":\"z\",\"center\":[0,0,0]}]},{\"id\":\"u3\",\"name\":\"U3 Li-ion charger\",\"category\":\"power\",\"function\":\"Linear constant-current, constant-voltage charger. 4.2 V, about 1 A set by one resistor.\",\"package\":\"ESOP-8 with thermal pad\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#23282c\",\"explode\":[0,6,-34],\"instances\":[[30,20,-25.45]],\"prims\":[{\"kind\":\"box\",\"size\":[5,4,1.5],\"center\":[0,0,0]}]},{\"id\":\"r1\",\"name\":\"R1, R2 CC pull-down resistors, 5.1 kΩ\",\"category\":\"passive\",\"function\":\"Identify the device as a power sink so a USB-C source enables 5 V.\",\"package\":\"0402\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#b9a37a\",\"explode\":[0,6,-38],\"instances\":[[36,15.5,-25.95]],\"prims\":[{\"kind\":\"box\",\"size\":[3,1.2,0.5],\"center\":[0,0,0]}]},{\"id\":\"j1\",\"name\":\"J1 USB-C receptacle\",\"category\":\"connector\",\"function\":\"Charging input. Power-only variant.\",\"package\":\"6-pin or 16-pin SMT, mid-mount\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#b9bec4\",\"explode\":[6,22,-34],\"instances\":[[40,24.5,-24.6]],\"prims\":[{\"kind\":\"box\",\"size\":[9,7.5,3.2],\"center\":[0,0,0]}]},{\"id\":\"d1\",\"name\":\"D1 Status LED\",\"category\":\"display\",\"function\":\"Shows pairing and charge state through a light pipe.\",\"package\":\"0603, blue\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#dfe8f5\",\"explode\":[0,6,-44],\"instances\":[[-44,-3,-25.9]],\"prims\":[{\"kind\":\"box\",\"size\":[1.6,0.8,0.6],\"center\":[0,0,0]}]},{\"id\":\"mic1\",\"name\":\"MK1 MEMS microphone\",\"category\":\"sensor\",\"function\":\"Hands-free call microphone, bottom-port.\",\"package\":\"LGA, 3.76 × 2.95 mm\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#c2b280\",\"explode\":[0,6,-40],\"instances\":[[44,-2,-25.65]],\"prims\":[{\"kind\":\"box\",\"size\":[3.8,3,1.1],\"center\":[0,0,0]}]},{\"id\":\"j3\",\"name\":\"J3 Key board connector\",\"category\":\"connector\",\"function\":\"Four-pin header for the key harness.\",\"package\":\"1.25 mm pitch wire-to-board\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#e6e2d6\",\"explode\":[0,6,-30],\"instances\":[[-40,24,-24.2]],\"prims\":[{\"kind\":\"box\",\"size\":[7,3.5,4],\"center\":[0,0,0]}]},{\"id\":\"bat\",\"name\":\"BT1 Li-ion cell, 18650\",\"category\":\"battery\",\"function\":\"Energy store. 3.7 V nominal, about 2000 mAh (7.4 Wh).\",\"package\":\"\",\"material\":\"Steel can, PVC sleeve\",\"confidence\":\"inferred\",\"color\":\"#3d77b3\",\"explode\":[0,0,0],\"instances\":[[0,14,-10]],\"prims\":[{\"kind\":\"cyl\",\"radius\":9.2,\"length\":65,\"axis\":\"x\",\"center\":[0,0,0]}]},{\"id\":\"pcm\",\"name\":\"PCM1 Cell protection board\",\"category\":\"power\",\"function\":\"Cuts the cell off on over-charge, over-discharge and short circuit.\",\"package\":\"Small FR-4 strip under the sleeve\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#2f6b4f\",\"explode\":[16,0,0],\"instances\":[[33.3,14,-10]],\"prims\":[{\"kind\":\"box\",\"size\":[1.2,14,8],\"center\":[0,0,0]}]},{\"id\":\"keys\",\"name\":\"PCB2 Key board\",\"category\":\"pcb\",\"function\":\"Carries the three tactile switches under the top keypad.\",\"package\":\"\",\"material\":\"FR-4, 1.2 mm, 1 layer\",\"confidence\":\"inferred\",\"color\":\"#2f6b4f\",\"explode\":[0,0,46],\"instances\":[[0,12,26]],\"prims\":[{\"kind\":\"box\",\"size\":[70,12,1.2],\"center\":[0,0,0]}]},{\"id\":\"sw\",\"name\":\"SW1–SW3 Tactile switch\",\"category\":\"electromech\",\"function\":\"Power and play, volume down, volume up.\",\"package\":\"6 × 6 mm SMT\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#2a2d30\",\"explode\":[0,0,58],\"instances\":[[-22,12,27.9],[0,12,27.9],[22,12,27.9]],\"prims\":[{\"kind\":\"box\",\"size\":[6,6,2.6],\"center\":[0,0,0]}]},{\"id\":\"keypad\",\"name\":\"Silicone keypad\",\"category\":\"enclosure\",\"function\":\"Sealed key caps that press the switches through the top wall.\",\"package\":\"\",\"material\":\"Silicone rubber, printed legends\",\"confidence\":\"observed\",\"color\":\"#d6d1c4\",\"explode\":[0,0,78],\"instances\":[[0,12,32.5]],\"prims\":[{\"kind\":\"box\",\"size\":[72,14,3],\"center\":[0,0,0]}]},{\"id\":\"screws\",\"name\":\"Housing screw\",\"category\":\"fastener\",\"function\":\"Clamp the rear housing to the baffle.\",\"package\":\"\",\"material\":\"Steel, self-tapping, about 2.6 × 10 mm\",\"confidence\":\"observed\",\"color\":\"#a3a8ad\",\"explode\":[0,100,0],\"instances\":[[-68,27,27],[68,27,27],[-68,27,-27],[68,27,-27]],\"prims\":[{\"kind\":\"cyl\",\"radius\":1.7,\"length\":10,\"axis\":\"y\",\"center\":[0,0,0]}]}],\"wires\":[{\"id\":\"c-vbus\",\"from\":\"j1\",\"to\":\"u3\",\"kind\":\"power\",\"label\":\"VBUS\",\"values\":\"5 V · 1 A · 5 W\",\"power\":5},{\"id\":\"c-cc\",\"from\":\"j1\",\"to\":\"r1\",\"kind\":\"signal\",\"label\":\"CC1, CC2\",\"values\":\"\",\"power\":0},{\"id\":\"c-chg\",\"from\":\"u3\",\"to\":\"bat\",\"kind\":\"power\",\"label\":\"Charge\",\"values\":\"4.2 V · 1 A · 4.2 W\",\"power\":4.2},{\"id\":\"c-amp\",\"from\":\"bat\",\"to\":\"u2\",\"kind\":\"power\",\"label\":\"VBAT to amplifier\",\"values\":\"3.7 V · 1.8 A · 6.7 W\",\"power\":6.7},{\"id\":\"c-ldo\",\"from\":\"bat\",\"to\":\"u5\",\"kind\":\"power\",\"label\":\"VBAT to regulator\",\"values\":\"3.7 V · 60 mA · 220 mW\",\"power\":0.22},{\"id\":\"c-3v3\",\"from\":\"u5\",\"to\":\"u1\",\"kind\":\"power\",\"label\":\"3V3\",\"values\":\"3.3 V · 50 mA · 170 mW\",\"power\":0.17},{\"id\":\"c-mic\",\"from\":\"u1\",\"to\":\"mic1\",\"kind\":\"power\",\"label\":\"Mic bias\",\"values\":\"2.8 V · 200 µA · 600 µW\",\"power\":0.0006},{\"id\":\"c-spkl\",\"from\":\"u2\",\"to\":\"drv-l\",\"kind\":\"power\",\"label\":\"Speaker out, left\",\"values\":\"3.5 V · 870 mA · 3 W\",\"power\":3},{\"id\":\"c-spkr\",\"from\":\"u2\",\"to\":\"drv-r\",\"kind\":\"power\",\"label\":\"Speaker out, right\",\"values\":\"3.5 V · 870 mA · 3 W\",\"power\":3},{\"id\":\"c-gnd\",\"from\":\"pcm\",\"to\":\"pcb\",\"kind\":\"ground\",\"label\":\"Cell negative\",\"values\":\"\",\"power\":0},{\"id\":\"c-pcm\",\"from\":\"bat\",\"to\":\"pcm\",\"kind\":\"ground\",\"label\":\"B− through protection FETs\",\"values\":\"\",\"power\":0},{\"id\":\"c-audio\",\"from\":\"u1\",\"to\":\"u2\",\"kind\":\"signal\",\"label\":\"Audio, left and right\",\"values\":\"1 V\",\"power\":0},{\"id\":\"c-xtal\",\"from\":\"y1\",\"to\":\"u1\",\"kind\":\"signal\",\"label\":\"Clock\",\"values\":\"\",\"power\":0},{\"id\":\"c-led\",\"from\":\"u1\",\"to\":\"d1\",\"kind\":\"signal\",\"label\":\"LED drive\",\"values\":\"3.3 V · 5 mA · 16.5 mW\",\"power\":0.0165},{\"id\":\"c-micout\",\"from\":\"mic1\",\"to\":\"u1\",\"kind\":\"signal\",\"label\":\"Mic audio\",\"values\":\"\",\"power\":0},{\"id\":\"c-keys\",\"from\":\"sw\",\"to\":\"j3\",\"kind\":\"signal\",\"label\":\"Key harness\",\"values\":\"\",\"power\":0},{\"id\":\"c-keys2\",\"from\":\"j3\",\"to\":\"u1\",\"kind\":\"signal\",\"label\":\"Key sense\",\"values\":\"\",\"power\":0},{\"id\":\"c-rf\",\"from\":\"u1\",\"to\":\"ant1\",\"kind\":\"rf\",\"label\":\"2.4 GHz\",\"values\":\"\",\"power\":0}]}")

EXPLODE_START = 1
EXPLODE_END = 60
WIRE_COLORS = {
    "power": (0.78, 0.25, 0.10, 1.0),
    "ground": (0.16, 0.17, 0.19, 1.0),
    "signal": (0.13, 0.36, 0.70, 1.0),
    "rf": (0.05, 0.50, 0.47, 1.0),
}


def hex_rgba(value):
    value = value.lstrip("#")
    r, g, b = (int(value[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    # sRGB to linear, so colours match the browser view.
    lin = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), 1.0)


def set_input(bsdf, names, value):
    # Socket names changed between Blender 3.x and 4.x; use whichever exists.
    for name in names:
        socket = bsdf.inputs.get(name)
        if socket is not None:
            socket.default_value = value
            return


# Surface presets, matched against the part's material note and category.
# (keywords, metallic, roughness, extra)
SURFACES = [
    (("glass", "lens", "acrylic", "pmma", "window"), 0.0, 0.05, {"transmission": 0.9, "ior": 1.5}),
    (("gold", "enig"), 1.0, 0.25, {}),
    (("copper", "brass"), 1.0, 0.3, {}),
    (("steel", "stainless", "iron", "nickel", "zinc", "tin", "chrome"), 1.0, 0.35, {}),
    (("alumin",), 1.0, 0.4, {}),
    (("rubber", "silicone", "tpe", "tpu", "foam", "eva"), 0.0, 0.9, {}),
    (("fr-4", "fr4", "solder mask"), 0.0, 0.35, {"coat": 0.6}),
    (("paper", "card", "fabric", "cloth", "felt"), 0.0, 0.95, {}),
    (("gloss", "polished", "piano"), 0.0, 0.12, {"coat": 0.5}),
    (("abs", "pc", "polycarbonate", "nylon", "plastic", "pp", "mould", "mold"), 0.0, 0.45, {}),
]
CATEGORY_SURFACE = {
    "pcb": (0.0, 0.35, {"coat": 0.6}),
    "ic": (0.0, 0.5, {}),
    "fastener": (1.0, 0.35, {}),
    "connector": (1.0, 0.4, {}),
    "thermal": (1.0, 0.4, {}),
    "battery": (0.0, 0.3, {"coat": 0.3}),
    "display": (0.0, 0.08, {"coat": 0.8}),
    "enclosure": (0.0, 0.45, {}),
}


def surface_for(note, category):
    text = (note or "").lower()
    for keys, metallic, roughness, extra in SURFACES:
        if any(k in text for k in keys):
            return metallic, roughness, extra
    return CATEGORY_SURFACE.get(category, (0.0, 0.55, {}))


def material(name, rgba, roughness=0.55, metallic=0.0, extra=None):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.diffuse_color = rgba
        mat.metallic = metallic
        mat.roughness = roughness
        if mat.node_tree is None:  # Blender 4.x and older
            mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf is not None:
            extra = extra or {}
            set_input(bsdf, ["Base Color"], rgba)
            set_input(bsdf, ["Roughness"], roughness)
            set_input(bsdf, ["Metallic"], metallic)
            if "coat" in extra:
                set_input(bsdf, ["Coat Weight", "Clearcoat"], extra["coat"])
                set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.1)
            if "transmission" in extra:
                set_input(bsdf, ["Transmission Weight", "Transmission"], extra["transmission"])
                set_input(bsdf, ["IOR"], extra.get("ior", 1.45))
    return mat


def collection(name, parent):
    col = bpy.data.collections.new(name)
    parent.children.link(col)
    return col


AXIS_ROTATION = {
    "x": Matrix.Rotation(math.radians(90.0), 4, "Y"),
    "y": Matrix.Rotation(math.radians(-90.0), 4, "X"),
    "z": Matrix.Identity(4),
}


def add_prim(bm, prim):
    center = Matrix.Translation(Vector(prim["center"]))
    if prim["kind"] == "box":
        sx, sy, sz = prim["size"]
        matrix = center @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=matrix)
    else:
        matrix = center @ AXIS_ROTATION[prim["axis"]]
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            segments=48,
            radius1=prim["radius"],
            radius2=prim["radius"],
            depth=prim["length"],
            matrix=matrix,
        )


def build_part(part, col):
    mesh = bpy.data.meshes.new(part["name"])
    bm = bmesh.new()
    for prim in part["prims"]:
        add_prim(bm, prim)
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = len(poly.vertices) == 4 and any(p["kind"] == "cyl" for p in part["prims"])
    metallic, roughness, extra = surface_for(part["material"], part["category"])
    mat_name = "TL %s m%.0f r%.2f %s" % (part["color"], metallic, roughness, "".join(sorted(extra)))
    mesh.materials.append(material(mat_name, hex_rgba(part["color"]), roughness, metallic, extra))
    smallest = min(min(p["size"]) if p["kind"] == "box" else min(p["radius"] * 2.0, p["length"]) for p in part["prims"])

    objects = []
    for index, centre in enumerate(part["instances"]):
        name = part["name"] if index == 0 else "%s #%d" % (part["name"], index + 1)
        obj = bpy.data.objects.new(name, mesh)
        col.objects.link(obj)
        obj["teardown_id"] = part["id"]
        obj["category"] = part["category"]
        obj["function"] = part["function"]
        obj["package"] = part["package"]
        obj["material_note"] = part["material"]
        obj["confidence"] = part["confidence"]
        # A small bevel catches the light on every edge, as real parts do.
        bevel = obj.modifiers.new("Edge bevel", "BEVEL")
        bevel.width = max(0.03, min(0.6, smallest * 0.12))
        bevel.segments = 3
        bevel.limit_method = "ANGLE"
        bevel.angle_limit = math.radians(40.0)
        obj.location = Vector(centre)
        obj.keyframe_insert("location", frame=EXPLODE_START)
        obj.location = Vector(centre) + Vector(part["explode"])
        obj.keyframe_insert("location", frame=EXPLODE_END)
        objects.append(obj)
    return objects


def build_wire(wire, a, b, col):
    # A unit-length rod along +Y that follows part A and stretches to part B,
    # so the wire stays attached while the view explodes.
    radius = 0.35 + min(1.0, math.sqrt(max(wire["power"], 0.0)) * 0.3)
    mesh = bpy.data.meshes.new("wire " + wire["id"])
    bm = bmesh.new()
    matrix = Matrix.Translation((0.0, 0.5, 0.0)) @ Matrix.Rotation(math.radians(-90.0), 4, "X")
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=radius, radius2=radius, depth=1.0, matrix=matrix)
    bm.to_mesh(mesh)
    bm.free()
    rgba = WIRE_COLORS.get(wire["kind"], (0.5, 0.5, 0.5, 1.0))
    mesh.materials.append(material("TL wire " + wire["kind"], rgba, 0.4))

    label = wire["label"] + ((" | " + wire["values"]) if wire["values"] else "")
    obj = bpy.data.objects.new(label[:60], mesh)
    col.objects.link(obj)
    obj["kind"] = wire["kind"]
    obj["values"] = wire["values"]
    follow = obj.constraints.new("COPY_LOCATION")
    follow.target = a
    stretch = obj.constraints.new("STRETCH_TO")
    stretch.target = b
    stretch.rest_length = 1.0
    stretch.volume = "NO_VOLUME"
    return obj


def main():
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 0.001
    scene.unit_settings.length_unit = "MILLIMETERS"
    scene.frame_start = EXPLODE_START
    scene.frame_end = EXPLODE_END + 30

    root = collection("Teardown: " + DATA["name"][:40], scene.collection)
    parts_col = collection("Parts", root)
    wires_col = collection("Wiring", root)

    first = {}
    reach = 10.0
    for part in DATA["parts"]:
        objects = build_part(part, parts_col)
        first[part["id"]] = objects[0]
        for centre in part["instances"]:
            reach = max(reach, (Vector(centre) + Vector(part["explode"])).length)

    wires = 0
    for wire in DATA["wires"]:
        a = first.get(wire["from"])
        b = first.get(wire["to"])
        if a is None or b is None or a is b:
            continue
        build_wire(wire, a, b, wires_col)
        wires += 1

    target = bpy.data.objects.new("Teardown target", None)
    root.objects.link(target)

    # Lowest point of the model at any moment of the explosion: the floor sits just under it.
    low = 0.0
    for part in DATA["parts"]:
        half = max(max(p["size"]) if p["kind"] == "box" else max(p["radius"] * 2.0, p["length"]) for p in part["prims"]) / 2.0
        for centre in part["instances"]:
            low = min(low, centre[2] - half, centre[2] + part["explode"][2] - half)

    # Studio backdrop: a floor that curves up into a back wall, so there is no horizon line.
    mesh = bpy.data.meshes.new("Teardown backdrop")
    bm = bmesh.new()
    span = reach * 14.0
    steps = 12
    profile = [(-span, low), (span * 0.25, low)]
    for i in range(1, steps + 1):
        a = (math.pi / 2.0) * i / steps
        profile.append((span * 0.25 + math.sin(a) * span * 0.2, low + (1.0 - math.cos(a)) * span * 0.2))
    profile.append((span * 0.45, low + span))
    rows = [[bm.verts.new((x, y, z)) for x in (-span, span)] for y, z in profile]
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
    bm.to_mesh(mesh)
    bm.free()
    for poly in mesh.polygons:
        poly.use_smooth = True
    mesh.materials.append(material("TL backdrop", (0.80, 0.79, 0.76, 1.0), 0.6))
    backdrop = bpy.data.objects.new("Teardown backdrop", mesh)
    root.objects.link(backdrop)

    cam_data = bpy.data.cameras.new("Teardown camera")
    cam_data.lens = 70.0
    cam_data.clip_start = 1.0
    cam_data.clip_end = reach * 60.0
    cam = bpy.data.objects.new("Teardown camera", cam_data)
    cam.location = (reach * 2.6, -reach * 3.4, reach * 1.9)
    track = cam.constraints.new("TRACK_TO")
    track.target = target
    root.objects.link(cam)
    scene.camera = cam
    cam_data.dof.use_dof = True
    cam_data.dof.focus_object = target
    cam_data.dof.aperture_fstop = 8.0

    # Three soft area lights: key, fill and rim. Power scales with distance squared.
    def area_light(name, location, size, watts, colour):
        data = bpy.data.lights.new(name, "AREA")
        data.shape = "DISK"
        data.size = size
        data.energy = watts
        data.color = colour
        obj = bpy.data.objects.new(name, data)
        obj.location = location
        aim = obj.constraints.new("TRACK_TO")
        aim.target = target
        root.objects.link(obj)

    # Cycles measures distance in scene units (millimetres here), so power grows with reach squared.
    area_light("Teardown key light", (reach * 2.5, -reach * 2.0, reach * 3.5), reach * 2.5, 900.0 * reach * reach, (1.0, 0.97, 0.93))
    area_light("Teardown fill light", (-reach * 3.5, -reach * 1.5, reach * 1.5), reach * 4.0, 300.0 * reach * reach, (0.93, 0.96, 1.0))
    area_light("Teardown rim light", (-reach * 1.0, reach * 3.5, reach * 2.5), reach * 2.0, 600.0 * reach * reach, (1.0, 1.0, 1.0))

    world = scene.world or bpy.data.worlds.new("Teardown world")
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes.get("Background")
    if background is not None:
        background.inputs["Color"].default_value = (0.75, 0.76, 0.78, 1.0)
        background.inputs["Strength"].default_value = 0.35

    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    fast = "--fast" in args
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = "Filmic" if bpy.app.version < (4, 0, 0) else "AgX"
        scene.view_settings.look = "None"
    except (TypeError, AttributeError):
        pass
    if fast:
        engines = [e.identifier for e in type(scene.render).bl_rna.properties["engine"].enum_items]
        scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    else:
        scene.render.engine = "CYCLES"
        scene.cycles.samples = 192
        scene.cycles.use_denoising = True
        scene.cycles.max_bounces = 8

    for area in bpy.context.screen.areas if bpy.context.screen else []:
        if area.type == "VIEW_3D":
            for space in area.spaces:
                if space.type == "VIEW_3D":
                    space.clip_end = reach * 40.0

    frame = int(args[args.index("--frame") + 1]) if "--frame" in args else EXPLODE_START
    scene.frame_set(frame)
    # Wires are a diagram, not part of the product: hide them in a beauty render unless asked.
    wires_col.hide_render = "--wires" not in args
    print("Teardown Lab: built %d parts and %d wires." % (len(DATA["parts"]), wires))
    if "--render" in args:
        scene.render.filepath = args[args.index("--render") + 1]
        bpy.ops.render.render(write_still=True)
        print("Teardown Lab: rendered " + scene.render.filepath)


main()
