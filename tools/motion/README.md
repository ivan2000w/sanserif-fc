# Player movements

`src/moves.sfc` holds every body movement except celebrations, for the 17 bones of the
player bodies. `src/acting.js` blends them, holds the feet to the grass and aims
the tackling leg. `src/acts.js` says which movement a player is in.

- `retarget.py` puts a recorded skeleton on our bones.
- `author.py`, `football.py` pose the slide, the standing tackle, the dives and
  the keeper's roll by hand, key by key.
- `build.py` cuts the loops, marks the moment of contact and packs the file.

Rebuild with numpy and scipy: `python3 build.py <folder of .glb> ../../src/moves.sfc`

Recordings come from the CMU motion capture database (free for any use,
including commercial, but not to be resold as data), as skeletons in .glb from
`codepawl/cmu-mocap-glb` on Hugging Face:

| movement | recording | movement | recording |
| --- | --- | --- | --- |
| walk | 08_01 | shot | 11_01 |
| jog | 16_35 | pass | 10_05 |
| run | 09_01 | stumble | 22_12 |
| sprint | 143_01 | trip | 127_24 |
| stand | 143_02 | jump | 16_03 |
| ready | 139_18 | | |

## Recorded steps

`python steps.py <clips> ../../src/steps.sfc` cuts starts, stops, cuts, circles
and side steps out of 45 clips (30 frames a second, path and heading kept apart
from the pose) and bridges moments where a marker was lost. `src/matching.js`
compares the legs and the way ahead of each player with every second frame, left
and right and at three paces, and goes on from the closest. An even run stays
with the loops of moves.sfc. `tests/steps.mjs` checks when recordings are used,
that standing feet hold the ground and that no recorded foot spins.
