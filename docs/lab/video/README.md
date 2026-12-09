# Teardown tour video (2K, 60 fps, 44 s)

Made with the `studio-tour-video-2k60` skill: footage of the Teardown Lab's 3D canvas only, a soft female narration (Kokoro, 0.7 af_heart + 0.3 af_bella, speed 0.97), a synthesized soft tech bed ducked under the voice, Remotion overlays (title 56 px : description 44 px, bottom-anchored), assembled with ffmpeg (H.264 High@5.1, CRF 17, AAC 256k).

The output, `industriverse-pcba-teardown-tour-2k60.mp4`, is kept in `deliverables/` (videos are not committed).

How it was made, in order (paths relative to a scratch folder; copy these files there):

1. `setup.sh`: clones the skill's four repos, installs ffmpeg-static, Python 3.12 with kokoro-onnx (through uv), the Kokoro model files and Remotion.
2. `record.mjs`: with the site running (`npm run server`, `npm run dev`, a signed-in account), opens the camera teardown and records six shots of the 3D canvas in virtual time with WebCodecs H.264. It turns the camera through `window.__tdStage`, which the Lab exposes in development builds only. The shots: the camera assembled; exploding; the wiring and boards; the main board selected; the sample speaker exploded; the end card push-in.
3. `narration.md` (checked with human-voice's `validate-character-restrictions.js` and the skill's phrase list), then `tts.py` for the six voice lines and `music.py` for the bed.
4. `overlay/`: the Remotion composition (`npx remotion render src/index.ts Overlay out/ov --sequence --image-format=png`).
5. `assemble.sh`: grade, overlay, mix and encode.
