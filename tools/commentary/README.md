# Sound packs

`assets/voix.bin` (commentary) and `assets/foule.bin` (crowd) are built here. The game code that uses them is in `src/commentary.js` and `src/atmosphere.js`.

## Commentary

- All lines are original. They are in `lines.json` and `names.json`; `jobs.py` adds one goal call and one short call per player.
- The voice is invented, not a copy of a real commentator. It was designed with [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) and kept the same across clips with [Qwen3-TTS Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base). Both are Apache 2.0.
- `voice-tension.wav` and `voice-goal.wav` are the two reference clips of that voice. Their texts are in `refs.json`.

To add a line, edit `lines.json`, then:

```sh
pip install qwen-tts librosa soundfile
# download Qwen3-TTS-12Hz-1.7B-Base to ./base and openai/whisper-small to ./whisper
python jobs.py jobs.json
python gen.py jobs.json clips 1        # skips clips that already exist
python check.py jobs.json clips report.json
./voice.sh clips ready
python pack.py ../../assets/voix.bin 48 1 ready/*.wav
```

The clips themselves are not in the repository, so keep `clips/` or record everything again.

## Crowd

`crowd.py` (background crowd, clapping) and `terrace.py` (everything else) use these recordings, taken from Freesound through the [FSD50K](https://huggingface.co/datasets/Fhrozen/FSD50k) dataset. The file names are the Freesound ids. All are CC0 (public domain) except those marked BY, which must stay credited in `NOTICE.txt`.

| Id | Title | Author |
| --- | --- | --- |
| 369419 | Maraca_05 (Maracanã, Flamengo–Botafogo) | _vk |
| 189822 | Foul! (Red Bull Arena, Leipzig) | blaukreuz |
| 426761 | Académica (Coimbra; only the clapping is used) | cgoulao |
| 113698 | goalloop | huubjeroen |
| 397434 | Crowd Cheer | FoolBoyMedia |
| 410866 | crowd_warmup (Adelaide Oval) | djnicke |
| 130568 | RoaringCrowd | benfree |
| 57587 | applause (outdoor football stadium) | cognito perceptu |
| 400589 | Crowd shouting vissza (about 500 people) | misjoc |
| 324890 | Crowd Oooh | Adam_N |
| 124996 | aww | phmiller42 |
| 237675, 237682–237684 | Football Crowd, near misses (Southampton–Hull) | Quistard, BY 3.0 |
| 240760 | Sí se puede (Pontevedra CF) | vinjatovix, BY 3.0 |
| 101309, 101310, 35034 | 20100711.worldcup oh!, 20070516.goal | dobroide, BY 3.0 |
| 250935, 250936 | CrowdShout | edwar64896, BY 3.0 |

Every crowd voice is a real person. No computer voice says a word in the stand, because that always gave it away.

- **Songs** (`chant<n>`, `song0`): the club's own song, by Ivan. `voices.py` keeps its voices, and `terrace.py` takes the lines that a group sings in its three choruses and seats up to 170 singers at different distances. Rougher shouting follows the same words. `song0`, the "oh oh oh", follows a goal.
- **Answers** (`hey<n>`): short shouts of real crowds. After a goal the announcer calls the scorer's full name (`nom<id>`) twice and the stand shouts back.
- **Reactions**: near misses, groans, rising murmurs, cheers and roars.

Voices are only sped up or slowed down like a tape. A pitch shifter or a phase vocoder makes a crowd sound robotic.

```sh
python announcer.py takes              # then keep the best take per player as speaker/<id>.wav
python voices.py song.wav voices.wav
python terrace.py speaker recordings voices.wav crowdout
python crowd.py recordings crowdout
python pack.py ../../assets/foule.bin 48 2 crowdout/*.wav
```
