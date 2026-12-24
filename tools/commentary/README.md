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

The clips themselves are not in the repository, so keep `clips/` or record everything again. `crowdvoice.py` needs the VoiceDesign model in `./design`.

## Crowd

`crowd.py` mixes these recordings, all CC0 (public domain), taken from Freesound through the [FSD50K](https://huggingface.co/datasets/Fhrozen/FSD50k) dataset. The file names are the Freesound ids.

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
| 264377 | small crowd cheering | HowardV |
| 264376 | small crowd gasp shock surprise | HowardV |

The club chant is original. `crowdvoice.py` records six invented voices, and `crowd.py` layers them into a choir with drums and claps.

After a Sanserif goal the speaker calls the scorer's first name and the stand answers with the surname, three times. `surnames.json` spells each surname the way it should be shouted.

The stand is a real crowd that says the name. `supporters.py` records 24 invented voices per name. `stand.py` lines up their syllables, seats 170 of them at different distances, and lets the result shape the tone and loudness of three of the real crowds above, inside a stadium echo. Voices are only sped up or slowed down like a tape; a pitch shifter or a phase vocoder makes the crowd sound robotic. `nom<id>` and `nomb<id>` are two mixes of one call and answer, and the game alternates them. To add or redo a player:

```sh
python namevoice.py names              # the speaker, skips names that already exist
python supporters.py takes 10          # player ids, or none for everybody
python check.py names.json names report.json   # names.json: [["Sacha5","Sacha !","-"], ...]
python check.py takes.json takes report.json   # takes.json: [["10/00","Goldschmidt !","-"], ...]
python stand.py takes names recordings crowdout report.json 10
```
