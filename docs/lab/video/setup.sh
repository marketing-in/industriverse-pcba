set -u
V="$(cd "$(dirname "$0")" && pwd)"
cd "$V/repos"
for r in zhuyansen/awesome-claude-video-skills zircote/human-voice nextlevelbuilder/ui-ux-pro-max-skill remotion-dev/skills; do
  d=$(basename $r); [ -d "$d" ] || git clone -q --depth 1 https://github.com/$r.git "$d" && echo "cloned $r"
done
cd "$V"
# ffmpeg + ffprobe (static builds, no system install)
[ -d node_modules/ffmpeg-static ] || npm i -s --no-audit --no-fund ffmpeg-static ffprobe-static >/dev/null 2>&1 && echo "ffmpeg-static ok"
# Python 3.12 via uv for Kokoro (the system Python is 3.9)
if [ ! -x "$V/py/bin/python" ]; then
  python3 -m pip install -q --user uv >/dev/null 2>&1
  UV="$(python3 -c 'import site,os;print(os.path.join(site.USER_BASE,"bin","uv"))')"
  "$UV" venv -q --python 3.12 "$V/py" && "$UV" pip install -q --python "$V/py/bin/python" kokoro-onnx soundfile numpy && echo "python + kokoro ok"
fi
# Kokoro model files (model-files-v1.0)
cd "$V/tts"
[ -f kokoro-v1.0.onnx ] || curl -sSL -o kokoro-v1.0.onnx https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.onnx
[ -f voices-v1.0.bin ] || curl -sSL -o voices-v1.0.bin https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin
ls -la "$V/tts" | grep -E "onnx|bin"
# Remotion project for the overlays
cd "$V/ov"
[ -f package.json ] || npm init -y >/dev/null
[ -d node_modules/remotion ] || npm i -s --no-audit --no-fund remotion@4 @remotion/cli@4 react@18 react-dom@18 @fontsource/inter @fontsource/jetbrains-mono >/dev/null 2>&1 && echo "remotion ok"
echo SETUP-DONE
