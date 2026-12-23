#!/bin/sh
# Trims, evens out and lightly compresses each clip, like a broadcast booth.
# usage: voice.sh clips out
mkdir -p "$2"
ls "$1"/*.wav | xargs -P 4 -I{} sh -c 'ffmpeg -v error -y -i "$1" -af "silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.12,areverse,highpass=f=95,equalizer=f=3000:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3.5:attack=4:release=90:makeup=3,loudnorm=I=-15:TP=-1.5:LRA=7,aresample=24000" "$2/$(basename "$1")"' _ {} "$2"
