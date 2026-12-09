#!/bin/sh
# studio-tour-video-2k60 step 5: grade the footage, lay the overlay PNG sequence on top, mix the six
# narration lines (placed at their planned starts) over the music, ducked by sidechain, and encode.
set -eu
cd "$(dirname "$0")"
FF="$(cat bin/ffmpeg.path)"
OUT="${1:-industriverse-pcba-teardown-tour-2k60.mp4}"
PAT="$(ls ov/out/ov | head -1 | sed -E 's/[0-9]+\.png$//')"
DIG="$(ls ov/out/ov | head -1 | sed -E 's/^.*[^0-9]([0-9]+)\.png$/\1/' | wc -c | tr -d ' ')"; DIG=$((DIG-1))
D() { python3 -c "import json;print(int(json.load(open('tts/lines.json'))[$1]['start']*1000))"; }
"$FF" -y -loglevel error -stats \
 -i footage.mp4 \
 -framerate 60 -start_number 0 -i "ov/out/ov/${PAT}%0${DIG}d.png" \
 -i music.wav \
 -i tts/vo1.wav -i tts/vo2.wav -i tts/vo3.wav -i tts/vo4.wav -i tts/vo5.wav -i tts/vo6.wav \
 -filter_complex "\
[0:v]eq=contrast=1.06:saturation=1.08:brightness=-0.01,unsharp=5:5:0.4[v0];\
[1:v]format=rgba[ov];[v0][ov]overlay=0:0:format=auto,format=yuv420p[v];\
[3:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 0)|$(D 0)[a1];\
[4:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 1)|$(D 1)[a2];\
[5:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 2)|$(D 2)[a3];\
[6:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 3)|$(D 3)[a4];\
[7:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 4)|$(D 4)[a5];\
[8:a]aresample=48000,aformat=channel_layouts=stereo,adelay=$(D 5)|$(D 5)[a6];\
[a1][a2][a3][a4][a5][a6]amix=inputs=6:normalize=0:duration=longest,highpass=f=70,acompressor=threshold=-18dB:ratio=2.5:attack=5:release=150,alimiter=limit=0.94,apad=whole_dur=44,asplit=2[vo][key];\
[2:a]aresample=48000,volume=-14dB[mus];[mus][key]sidechaincompress=threshold=0.04:ratio=6:attack=20:release=500[duck];\
[vo][duck]amix=inputs=2:normalize=0:duration=first,afade=t=out:st=41.5:d=2.5[a]" \
 -map "[v]" -map "[a]" -t 44 -r 60 \
 -c:v libx264 -preset slow -crf 17 -profile:v high -level 5.1 -pix_fmt yuv420p -g 120 \
 -c:a aac -b:a 256k -ar 48000 -movflags +faststart "$OUT"
echo "wrote $OUT"
