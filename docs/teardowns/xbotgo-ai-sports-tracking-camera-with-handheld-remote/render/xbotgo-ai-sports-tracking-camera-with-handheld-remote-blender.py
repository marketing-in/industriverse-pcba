# Teardown Lab export for Blender 3.6+
# XbotGo AI sports tracking camera with handheld remote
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

DATA = json.loads("{\"name\":\"XbotGo AI sports tracking camera with handheld remote\",\"parts\":[{\"id\":\"front-shell\",\"name\":\"Front housing half (green soft-touch)\",\"category\":\"enclosure\",\"function\":\"Carries the lens bezel, front button, mic port and LED light pipes.\",\"package\":\"\",\"material\":\"PC+ABS with silicone/TPE skin\",\"confidence\":\"observed\",\"color\":\"#b5d334\",\"explode\":[0,-90,0],\"instances\":[[0,-15.5,-10]],\"prims\":[{\"kind\":\"box\",\"size\":[90,2,88],\"center\":[0,-14.5,0]},{\"kind\":\"box\",\"size\":[2,29,88],\"center\":[-44,1,0]},{\"kind\":\"box\",\"size\":[2,29,88],\"center\":[44,1,0]},{\"kind\":\"box\",\"size\":[86,29,2],\"center\":[0,1,-43]},{\"kind\":\"box\",\"size\":[86,29,2],\"center\":[0,1,43]}]},{\"id\":\"rear-shell\",\"name\":\"Rear housing half\",\"category\":\"enclosure\",\"function\":\"Closes the body and holds the battery pack and charging port.\",\"package\":\"\",\"material\":\"PC+ABS with silicone/TPE skin\",\"confidence\":\"inferred\",\"color\":\"#b5d334\",\"explode\":[0,110,0],\"instances\":[[0,15.5,-10]],\"prims\":[{\"kind\":\"box\",\"size\":[90,2,88],\"center\":[0,14.5,0]},{\"kind\":\"box\",\"size\":[2,29,88],\"center\":[-44,-1,0]},{\"kind\":\"box\",\"size\":[2,29,88],\"center\":[44,-1,0]},{\"kind\":\"box\",\"size\":[86,29,2],\"center\":[0,-1,-43]},{\"kind\":\"box\",\"size\":[86,29,2],\"center\":[0,-1,43]}]},{\"id\":\"side-cap\",\"name\":\"Dark grey side cap with XbotGo logo\",\"category\":\"enclosure\",\"function\":\"Cosmetic end caps that hide housing screws and act as RF windows.\",\"package\":\"\",\"material\":\"PC+ABS\",\"confidence\":\"observed\",\"color\":\"#3b3e41\",\"explode\":[70,0,0],\"instances\":[[46.5,0,-10],[-46.5,0,-10]],\"prims\":[{\"kind\":\"box\",\"size\":[3,56,80],\"center\":[0,0,0]}]},{\"id\":\"lens-bezel\",\"name\":\"Lens bezel and cover glass\",\"category\":\"enclosure\",\"function\":\"Protects the lens and trims the camera opening.\",\"package\":\"\",\"material\":\"Painted PC with glass window\",\"confidence\":\"observed\",\"color\":\"#6f7377\",\"explode\":[0,-115,0],\"instances\":[[0,-32.5,10]],\"prims\":[{\"kind\":\"box\",\"size\":[40,1.5,44],\"center\":[0,0.75,0],\"color\":\"#6f7377\"},{\"kind\":\"cyl\",\"radius\":15,\"length\":3,\"axis\":\"y\",\"center\":[0,0,0],\"color\":\"#2a2c2e\"},{\"kind\":\"cyl\",\"radius\":8,\"length\":3,\"axis\":\"y\",\"center\":[0,-0.01,0],\"color\":\"#101418\"}]},{\"id\":\"camera-module\",\"name\":\"Wide-angle camera module\",\"category\":\"sensor\",\"function\":\"Captures the video used for recording and AI tracking.\",\"package\":\"M12-style lens on sensor board\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#1c1c1e\",\"explode\":[0,-25,0],\"instances\":[[0,-18,10]],\"prims\":[{\"kind\":\"cyl\",\"radius\":12,\"length\":20,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"main-pcb\",\"name\":\"Main processor board\",\"category\":\"pcb\",\"function\":\"Hosts the vision processor, memory, radio, power management and motor drive.\",\"package\":\"\",\"material\":\"FR-4, likely 6 to 8 layers, ENIG\",\"confidence\":\"assumed\",\"color\":\"#1f6b3a\",\"explode\":[0,0,0],\"instances\":[[0,-6.2,0]],\"prims\":[{\"kind\":\"box\",\"size\":[70,1.6,60],\"center\":[0,0,0]}]},{\"id\":\"soc\",\"name\":\"U1 AI vision processor\",\"category\":\"ic\",\"function\":\"Runs video encoding and the tracking neural network, and commands the pan motor.\",\"package\":\"BGA\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[-12,-4.8,10]],\"prims\":[{\"kind\":\"box\",\"size\":[14,1.2,14],\"center\":[0,0,0]}]},{\"id\":\"ram\",\"name\":\"U2 LPDDR memory\",\"category\":\"ic\",\"function\":\"Working memory for the processor.\",\"package\":\"FBGA\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[8,-4.9,14]],\"prims\":[{\"kind\":\"box\",\"size\":[10,1,12],\"center\":[0,0,0]}]},{\"id\":\"emmc\",\"name\":\"U3 eMMC flash storage\",\"category\":\"ic\",\"function\":\"Stores firmware and recorded video.\",\"package\":\"BGA-153\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[8,-4.9,-2]],\"prims\":[{\"kind\":\"box\",\"size\":[11.5,1,13],\"center\":[0,0,0]}]},{\"id\":\"pmic\",\"name\":\"U4 Power management IC\",\"category\":\"power\",\"function\":\"Generates the 3.3 V, 1.8 V and core rails from the battery and handles the power key.\",\"package\":\"QFN\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[-12,-4.95,-10]],\"prims\":[{\"kind\":\"box\",\"size\":[5,0.9,5],\"center\":[0,0,0]}]},{\"id\":\"wifi-bt\",\"name\":\"U5 Wi-Fi / Bluetooth module\",\"category\":\"ic\",\"function\":\"Links to the phone app over Wi-Fi and to the remote over Bluetooth LE.\",\"package\":\"Castellated module with shield can\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#b8bcc0\",\"explode\":[0,20,0],\"instances\":[[24,-4.6,-18]],\"prims\":[{\"kind\":\"box\",\"size\":[12,1.6,12],\"center\":[0,0,0]}]},{\"id\":\"antenna\",\"name\":\"2.4/5 GHz FPC antenna\",\"category\":\"antenna\",\"function\":\"Radiates Wi-Fi and Bluetooth through the plastic side cap.\",\"package\":\"Adhesive FPC with U.FL pigtail\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#c9952c\",\"explode\":[45,0,0],\"instances\":[[42.3,-14,10]],\"prims\":[{\"kind\":\"box\",\"size\":[0.3,24,8],\"center\":[0,0,0]}]},{\"id\":\"motor-driver\",\"name\":\"U6 Three-phase gimbal motor driver\",\"category\":\"ic\",\"function\":\"Drives the pan motor windings from battery voltage.\",\"package\":\"QFN\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[-2,-4.95,-22]],\"prims\":[{\"kind\":\"box\",\"size\":[4,0.9,4],\"center\":[0,0,0]}]},{\"id\":\"imu\",\"name\":\"U7 6-axis IMU\",\"category\":\"sensor\",\"function\":\"Senses body motion for stabilisation and position feedback.\",\"package\":\"LGA-14\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,20,0],\"instances\":[[-25,-4.95,-20]],\"prims\":[{\"kind\":\"box\",\"size\":[3,0.9,3],\"center\":[0,0,0]}]},{\"id\":\"passives\",\"name\":\"Decoupling capacitors and passives\",\"category\":\"passive\",\"function\":\"Rail decoupling, pull-ups and filtering around the ICs.\",\"package\":\"0402 / 0603\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#b08d57\",\"explode\":[0,20,0],\"instances\":[[-25,-5.15,0]],\"prims\":[{\"kind\":\"box\",\"size\":[1,0.5,0.5],\"center\":[0,0,0]}]},{\"id\":\"ui-pcb\",\"name\":\"Front UI daughterboard\",\"category\":\"pcb\",\"function\":\"Carries the front button switch, four battery LEDs and the microphone.\",\"package\":\"\",\"material\":\"FR-4, 2 layers\",\"confidence\":\"inferred\",\"color\":\"#1f6b3a\",\"explode\":[0,-50,0],\"instances\":[[0,-26,-27]],\"prims\":[{\"kind\":\"box\",\"size\":[40,1,38],\"center\":[0,0,0]}]},{\"id\":\"front-button\",\"name\":\"Front button cap\",\"category\":\"electromech\",\"function\":\"User power / function key.\",\"package\":\"\",\"material\":\"PC, painted\",\"confidence\":\"observed\",\"color\":\"#8a8e92\",\"explode\":[0,-125,0],\"instances\":[[0,-32,-22]],\"prims\":[{\"kind\":\"box\",\"size\":[6,2,10],\"center\":[0,0,0]}]},{\"id\":\"front-tact\",\"name\":\"SW1 Tact switch (front button)\",\"category\":\"electromech\",\"function\":\"Converts the button press to a signal for the power controller.\",\"package\":\"SMD tact switch\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#c0c0c0\",\"explode\":[0,-68,0],\"instances\":[[0,-27.5,-22]],\"prims\":[{\"kind\":\"box\",\"size\":[4,2,4],\"center\":[0,0,0]}]},{\"id\":\"battery-leds\",\"name\":\"D1-D4 Green battery level LEDs\",\"category\":\"display\",\"function\":\"Show the charge level and status.\",\"package\":\"0603 LED\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#39d353\",\"explode\":[0,-68,0],\"instances\":[[-4.5,-27,-42],[-1.5,-27,-42],[1.5,-27,-42],[4.5,-27,-42]],\"prims\":[{\"kind\":\"box\",\"size\":[1.6,1,0.8],\"center\":[0,0,0]}]},{\"id\":\"mic\",\"name\":\"MK1 MEMS microphone\",\"category\":\"sensor\",\"function\":\"Records audio with the video.\",\"package\":\"Bottom-port MEMS\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#c9a94a\",\"explode\":[0,-68,0],\"instances\":[[0,-27,-12]],\"prims\":[{\"kind\":\"box\",\"size\":[3.5,1,2.7],\"center\":[0,0,0]}]},{\"id\":\"battery-pack\",\"name\":\"Li-ion cells (18650, pack of two)\",\"category\":\"battery\",\"function\":\"Powers the camera and motor for a multi-hour game.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#2f6fb5\",\"explode\":[0,40,0],\"instances\":[[30,14,-12.5],[-30,14,-12.5]],\"prims\":[{\"kind\":\"cyl\",\"radius\":9,\"length\":65,\"axis\":\"z\",\"center\":[0,0,0]}]},{\"id\":\"power-pcb\",\"name\":\"Charging / power board\",\"category\":\"pcb\",\"function\":\"Holds the USB-C port, charger and battery protection.\",\"package\":\"\",\"material\":\"FR-4, 2 to 4 layers\",\"confidence\":\"assumed\",\"color\":\"#1f6b3a\",\"explode\":[0,75,0],\"instances\":[[0,20.6,-25]],\"prims\":[{\"kind\":\"box\",\"size\":[36,1.2,30],\"center\":[0,0,0]}]},{\"id\":\"usb-c\",\"name\":\"J1 USB-C charging port\",\"category\":\"connector\",\"function\":\"Charging input and possibly data.\",\"package\":\"USB-C 16-pin receptacle\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#b8bcc0\",\"explode\":[0,95,0],\"instances\":[[0,25,-30]],\"prims\":[{\"kind\":\"box\",\"size\":[9,7.5,3.3],\"center\":[0,0,0]}]},{\"id\":\"charger-ic\",\"name\":\"U8 Battery charger IC\",\"category\":\"power\",\"function\":\"Charges the pack from 5 V USB (boost charger if the pack is 2S).\",\"package\":\"QFN\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,95,0],\"instances\":[[-10,21.7,-18]],\"prims\":[{\"kind\":\"box\",\"size\":[4,1,4],\"center\":[0,0,0]}]},{\"id\":\"charger-inductor\",\"name\":\"L1 Charger power inductor\",\"category\":\"passive\",\"function\":\"Energy storage for the switching charger.\",\"package\":\"Shielded SMD 5x5 mm\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#4a4a4a\",\"explode\":[0,95,0],\"instances\":[[10,22.7,-18]],\"prims\":[{\"kind\":\"box\",\"size\":[5,3,5],\"center\":[0,0,0]}]},{\"id\":\"pan-motor\",\"name\":\"Brushless pan motor with encoder\",\"category\":\"electromech\",\"function\":\"Rotates the body on the base to follow the action.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#8c8f93\",\"explode\":[0,0,-45],\"instances\":[[0,0,-46]],\"prims\":[{\"kind\":\"cyl\",\"radius\":16,\"length\":9,\"axis\":\"z\",\"center\":[0,0,1.5],\"color\":\"#8c8f93\"},{\"kind\":\"cyl\",\"radius\":5,\"length\":12,\"axis\":\"z\",\"center\":[0,0,0],\"color\":\"#c9b26a\"}]},{\"id\":\"base\",\"name\":\"Rotating base / mount foot\",\"category\":\"enclosure\",\"function\":\"Stationary foot that the body pans on; probably has a tripod thread or magnet underneath.\",\"package\":\"\",\"material\":\"Die-cast or machined aluminium ring with plastic cover\",\"confidence\":\"observed\",\"color\":\"#4a4d50\",\"explode\":[0,0,-90],\"instances\":[[0,0,-65]],\"prims\":[{\"kind\":\"cyl\",\"radius\":32,\"length\":7,\"axis\":\"z\",\"center\":[0,0,-6.5],\"color\":\"#77797c\"},{\"kind\":\"cyl\",\"radius\":27,\"length\":13,\"axis\":\"z\",\"center\":[0,0,3.5],\"color\":\"#4a4d50\"}]},{\"id\":\"neck\",\"name\":\"Top swivel neck\",\"category\":\"enclosure\",\"function\":\"Joins the top holder to the body and lets it turn.\",\"package\":\"\",\"material\":\"Aluminium or painted plastic\",\"confidence\":\"observed\",\"color\":\"#6f7377\",\"explode\":[0,0,50],\"instances\":[[0,0,41.5]],\"prims\":[{\"kind\":\"cyl\",\"radius\":15,\"length\":5,\"axis\":\"z\",\"center\":[0,0,-4],\"color\":\"#6f7377\"},{\"kind\":\"cyl\",\"radius\":10,\"length\":8,\"axis\":\"z\",\"center\":[0,0,2.5],\"color\":\"#5a5d60\"}]},{\"id\":\"top-clamp\",\"name\":\"Top holder / clamp arm\",\"category\":\"electromech\",\"function\":\"Appears to be a folding holder on top, most likely a spring clamp for a phone or accessory.\",\"package\":\"\",\"material\":\"PC+ABS with silicone pad, steel spring\",\"confidence\":\"observed\",\"color\":\"#7d8185\",\"explode\":[0,0,90],\"instances\":[[10,5,60]],\"prims\":[{\"kind\":\"box\",\"size\":[78,14,22],\"center\":[-3,-8,0],\"color\":\"#7d8185\"},{\"kind\":\"cyl\",\"radius\":11,\"length\":14,\"axis\":\"y\",\"center\":[-31,-8,0],\"color\":\"#7d8185\"},{\"kind\":\"box\",\"size\":[60,12,20],\"center\":[10,8,1],\"color\":\"#b5d334\"}]},{\"id\":\"body-screws\",\"name\":\"Housing screws\",\"category\":\"fastener\",\"function\":\"Hold the front and rear halves together.\",\"package\":\"M2 self-tapping\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#9a9a9a\",\"explode\":[0,150,0],\"instances\":[[40,26,28],[-40,26,28],[40,26,-49],[-40,26,-49]],\"prims\":[{\"kind\":\"cyl\",\"radius\":1.5,\"length\":8,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"remote-front\",\"name\":\"Remote top shell\",\"category\":\"enclosure\",\"function\":\"Key-side housing of the remote.\",\"package\":\"\",\"material\":\"ABS\",\"confidence\":\"observed\",\"color\":\"#6a6d71\",\"explode\":[0,-40,0],\"instances\":[[-80,-3,-30]],\"prims\":[{\"kind\":\"box\",\"size\":[40,1.5,86],\"center\":[0,-2.25,0]},{\"kind\":\"box\",\"size\":[1.5,4.5,86],\"center\":[-19.25,0.75,0]},{\"kind\":\"box\",\"size\":[1.5,4.5,86],\"center\":[19.25,0.75,0]},{\"kind\":\"box\",\"size\":[37,4.5,1.5],\"center\":[0,0.75,-42.25]},{\"kind\":\"box\",\"size\":[37,4.5,1.5],\"center\":[0,0.75,42.25]}]},{\"id\":\"remote-rear\",\"name\":\"Remote bottom shell with battery door\",\"category\":\"enclosure\",\"function\":\"Closes the remote and holds the coin cell.\",\"package\":\"\",\"material\":\"ABS\",\"confidence\":\"inferred\",\"color\":\"#5f6266\",\"explode\":[0,45,0],\"instances\":[[-80,3,-30]],\"prims\":[{\"kind\":\"box\",\"size\":[40,1.5,86],\"center\":[0,2.25,0]},{\"kind\":\"box\",\"size\":[1.5,4.5,86],\"center\":[-19.25,-0.75,0]},{\"kind\":\"box\",\"size\":[1.5,4.5,86],\"center\":[19.25,-0.75,0]},{\"kind\":\"box\",\"size\":[37,4.5,1.5],\"center\":[0,-0.75,-42.25]},{\"kind\":\"box\",\"size\":[37,4.5,1.5],\"center\":[0,-0.75,42.25]}]},{\"id\":\"remote-pcb\",\"name\":\"Remote PCB\",\"category\":\"pcb\",\"function\":\"Carries the key contacts, the radio chip and a printed antenna.\",\"package\":\"\",\"material\":\"FR-4, 2 layers\",\"confidence\":\"inferred\",\"color\":\"#1f6b3a\",\"explode\":[0,-15,0],\"instances\":[[-80,-0.5,-30]],\"prims\":[{\"kind\":\"box\",\"size\":[34,1,78],\"center\":[0,0,0]}]},{\"id\":\"remote-dir-key\",\"name\":\"Remote direction keys\",\"category\":\"electromech\",\"function\":\"Manually steer the camera up, down, left and right.\",\"package\":\"\",\"material\":\"Silicone or ABS keycap\",\"confidence\":\"observed\",\"color\":\"#7b7e82\",\"explode\":[0,-60,0],\"instances\":[[-80,-6.8,-3],[-80,-6.8,-21],[-89,-6.8,-12],[-71,-6.8,-12]],\"prims\":[{\"kind\":\"box\",\"size\":[6,1.5,6],\"center\":[0,0,0]}]},{\"id\":\"remote-center-key\",\"name\":\"Remote centre key\",\"category\":\"electromech\",\"function\":\"Centre key with a circular-arrow icon, likely re-centre or auto-tracking.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#565a5e\",\"explode\":[0,-60,0],\"instances\":[[-80,-6.8,-12]],\"prims\":[{\"kind\":\"cyl\",\"radius\":5,\"length\":1.5,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"remote-power-key\",\"name\":\"Remote power key\",\"category\":\"electromech\",\"function\":\"Power key with the standby symbol.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#565a5e\",\"explode\":[0,-60,0],\"instances\":[[-87,-6.8,-52]],\"prims\":[{\"kind\":\"cyl\",\"radius\":4.5,\"length\":1.5,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"remote-rec-key\",\"name\":\"Remote record key\",\"category\":\"electromech\",\"function\":\"Starts and stops recording.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"observed\",\"color\":\"#565a5e\",\"explode\":[0,-60,0],\"instances\":[[-73,-6.8,-52]],\"prims\":[{\"kind\":\"cyl\",\"radius\":4.5,\"length\":1.5,\"axis\":\"y\",\"center\":[0,0,0],\"color\":\"#565a5e\"},{\"kind\":\"cyl\",\"radius\":2,\"length\":1.5,\"axis\":\"y\",\"center\":[0,-0.01,0],\"color\":\"#c62828\"}]},{\"id\":\"remote-domes\",\"name\":\"Remote dome switches\",\"category\":\"electromech\",\"function\":\"Contact closures under each remote key.\",\"package\":\"Metal dome or carbon pill contact\",\"material\":\"\",\"confidence\":\"inferred\",\"color\":\"#c8c8c8\",\"explode\":[0,-28,0],\"instances\":[[-80,-1.3,-3],[-80,-1.3,-21],[-89,-1.3,-12],[-71,-1.3,-12],[-80,-1.3,-12],[-87,-1.3,-52],[-73,-1.3,-52]],\"prims\":[{\"kind\":\"cyl\",\"radius\":2.5,\"length\":0.6,\"axis\":\"y\",\"center\":[0,0,0]}]},{\"id\":\"remote-soc\",\"name\":\"U1 Remote 2.4 GHz radio SoC\",\"category\":\"ic\",\"function\":\"Scans the keys and sends commands to the camera.\",\"package\":\"QFN-32\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#222222\",\"explode\":[0,-15,20],\"instances\":[[-80,0.45,-5]],\"prims\":[{\"kind\":\"box\",\"size\":[4,0.9,4],\"center\":[0,0,0]}]},{\"id\":\"remote-cell\",\"name\":\"Remote coin cell\",\"category\":\"battery\",\"function\":\"Powers the remote.\",\"package\":\"\",\"material\":\"\",\"confidence\":\"assumed\",\"color\":\"#c4c7ca\",\"explode\":[0,20,0],\"instances\":[[-80,2.2,-45]],\"prims\":[{\"kind\":\"cyl\",\"radius\":10,\"length\":3.2,\"axis\":\"y\",\"center\":[0,0,0]}]}],\"wires\":[{\"id\":\"c1\",\"from\":\"usb-c\",\"to\":\"charger-ic\",\"kind\":\"power\",\"label\":\"VBUS\",\"values\":\"5 V · 2 A · 10 W\",\"power\":10},{\"id\":\"c2\",\"from\":\"charger-ic\",\"to\":\"battery-pack\",\"kind\":\"power\",\"label\":\"Charge current\",\"values\":\"8.4 V · 1.05 A · 8.8 W\",\"power\":8.8},{\"id\":\"c3\",\"from\":\"charger-inductor\",\"to\":\"charger-ic\",\"kind\":\"power\",\"label\":\"Switch node\",\"values\":\"\",\"power\":0},{\"id\":\"c4\",\"from\":\"battery-pack\",\"to\":\"pmic\",\"kind\":\"power\",\"label\":\"VBAT\",\"values\":\"7.4 V · 950 mA · 7 W\",\"power\":7},{\"id\":\"c5\",\"from\":\"battery-pack\",\"to\":\"motor-driver\",\"kind\":\"power\",\"label\":\"VBAT motor\",\"values\":\"7.4 V · 500 mA · 3.7 W\",\"power\":3.7},{\"id\":\"c6\",\"from\":\"motor-driver\",\"to\":\"pan-motor\",\"kind\":\"power\",\"label\":\"Motor phases U/V/W\",\"values\":\"7.4 V · 470 mA · 3.5 W\",\"power\":3.5},{\"id\":\"c7\",\"from\":\"pmic\",\"to\":\"soc\",\"kind\":\"power\",\"label\":\"3V3 / 1V8 / core rails\",\"values\":\"3.3 V · 1 A · 3.3 W\",\"power\":3.3},{\"id\":\"c8\",\"from\":\"pmic\",\"to\":\"ram\",\"kind\":\"power\",\"label\":\"VDDQ\",\"values\":\"1.1 V · 450 mA · 500 mW\",\"power\":0.5},{\"id\":\"c9\",\"from\":\"pmic\",\"to\":\"emmc\",\"kind\":\"power\",\"label\":\"3V3\",\"values\":\"3.3 V · 100 mA · 330 mW\",\"power\":0.33},{\"id\":\"c10\",\"from\":\"pmic\",\"to\":\"wifi-bt\",\"kind\":\"power\",\"label\":\"3V3\",\"values\":\"3.3 V · 300 mA · 1 W\",\"power\":1},{\"id\":\"c11\",\"from\":\"pmic\",\"to\":\"camera-module\",\"kind\":\"power\",\"label\":\"Sensor rails\",\"values\":\"3.3 V · 250 mA · 800 mW\",\"power\":0.8},{\"id\":\"c12\",\"from\":\"pmic\",\"to\":\"ui-pcb\",\"kind\":\"power\",\"label\":\"3V3\",\"values\":\"3.3 V · 30 mA · 100 mW\",\"power\":0.1},{\"id\":\"c13\",\"from\":\"camera-module\",\"to\":\"soc\",\"kind\":\"signal\",\"label\":\"Video\",\"values\":\"\",\"power\":0},{\"id\":\"c14\",\"from\":\"soc\",\"to\":\"emmc\",\"kind\":\"signal\",\"label\":\"Storage bus\",\"values\":\"\",\"power\":0},{\"id\":\"c15\",\"from\":\"soc\",\"to\":\"ram\",\"kind\":\"signal\",\"label\":\"Memory bus\",\"values\":\"\",\"power\":0},{\"id\":\"c16\",\"from\":\"soc\",\"to\":\"wifi-bt\",\"kind\":\"signal\",\"label\":\"Radio host interface\",\"values\":\"\",\"power\":0},{\"id\":\"c17\",\"from\":\"wifi-bt\",\"to\":\"antenna\",\"kind\":\"rf\",\"label\":\"2.4/5 GHz\",\"values\":\"\",\"power\":0},{\"id\":\"c18\",\"from\":\"remote-soc\",\"to\":\"antenna\",\"kind\":\"rf\",\"label\":\"Remote link over the air\",\"values\":\"\",\"power\":0},{\"id\":\"c19\",\"from\":\"soc\",\"to\":\"motor-driver\",\"kind\":\"signal\",\"label\":\"Pan drive\",\"values\":\"\",\"power\":0},{\"id\":\"c20\",\"from\":\"pan-motor\",\"to\":\"soc\",\"kind\":\"signal\",\"label\":\"Rotor position\",\"values\":\"\",\"power\":0},{\"id\":\"c21\",\"from\":\"imu\",\"to\":\"soc\",\"kind\":\"signal\",\"label\":\"Motion data\",\"values\":\"\",\"power\":0},{\"id\":\"c22\",\"from\":\"front-tact\",\"to\":\"pmic\",\"kind\":\"signal\",\"label\":\"Power key\",\"values\":\"\",\"power\":0},{\"id\":\"c23\",\"from\":\"soc\",\"to\":\"battery-leds\",\"kind\":\"signal\",\"label\":\"LED drive\",\"values\":\"\",\"power\":0},{\"id\":\"c24\",\"from\":\"mic\",\"to\":\"soc\",\"kind\":\"signal\",\"label\":\"Audio\",\"values\":\"\",\"power\":0},{\"id\":\"c25\",\"from\":\"charger-ic\",\"to\":\"soc\",\"kind\":\"signal\",\"label\":\"Charge status / gauge\",\"values\":\"\",\"power\":0},{\"id\":\"c26\",\"from\":\"remote-cell\",\"to\":\"remote-soc\",\"kind\":\"power\",\"label\":\"3V coin cell\",\"values\":\"3 V · 10 mA · 30 mW\",\"power\":0.03},{\"id\":\"c27\",\"from\":\"remote-domes\",\"to\":\"remote-soc\",\"kind\":\"signal\",\"label\":\"Key inputs\",\"values\":\"\",\"power\":0},{\"id\":\"c31\",\"from\":\"power-pcb\",\"to\":\"main-pcb\",\"kind\":\"ground\",\"label\":\"GND return\",\"values\":\"\",\"power\":0}]}")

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
