# Narration: Kokoro ONNX, voice 0.7 af_heart + 0.3 af_bella, speed 0.97, en-us; one WAV per line,
# silence trimmed; lines.json with durations and planned starts (studio-tour-video-2k60 step 2).
import json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro('tts/kokoro-v1.0.onnx', 'tts/voices-v1.0.bin')
voice = 0.7 * k.get_voice_style('af_heart') + 0.3 * k.get_voice_style('af_bella')
lines = [l.strip() for l in open('script/script.md') if l.strip()]
starts = [0.8, 8.0, 16.4, 25.3, 33.8, 39.3]
out = []
for i, line in enumerate(lines):
    s, sr = k.create(line, voice=voice, speed=0.97, lang='en-us')
    s = np.asarray(s, dtype=np.float32)
    nz = np.where(np.abs(s) > 0.008)[0]
    s = s[max(0, nz[0] - int(0.03 * sr)): min(len(s), nz[-1] + int(0.12 * sr))]
    f = f'tts/vo{i+1}.wav'; sf.write(f, s, sr)
    out.append({'file': f, 'text': line, 'start': starts[i], 'dur': round(len(s) / sr, 3), 'sr': sr})
    print(f'{i+1}: {len(s)/sr:5.2f} s (slot {(starts[i+1] if i+1 < len(starts) else 44) - starts[i]:.1f} s)  {line}')
json.dump(out, open('tts/lines.json', 'w'), indent=1)
