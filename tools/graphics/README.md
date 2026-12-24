# Grass, jersey cloth and skies

`make.py` writes the pictures in `assets/decor/`. The game does not need it to
run or build. All sources are ambientCG and ShareTextures scans, CC0, taken from Hugging Face:

| File in the sources folder | Where it comes from |
|---|---|
| `Grass005_Color.jpg`, `Grass005_NormalGL.jpg` | `datasets/nyuuzyou/ambientcg` (tar files) |
| `EveningSkyHDRI022B.jpg`, `EveningSkyHDRI028B.jpg` | `datasets/nyuuzyou/ambientcg`, the 1K tonemapped pictures |
| `Fabric070_Height.png` | `datasets/gvecchio/MatSynth`, material `acg_fabric_070`, height at 2048 pixels, 8 bits |
| `DaySkyHDRI037B.exr` | `datasets/gvecchio/MatSynth`, `scripts/hdri/DaySkyHDRI037B_8K-HDR.exr` |
| the heights of human skin that `make.py` names | `datasets/gvecchio/MatSynth`, materials `st_human_skin_003` and `st_human_skin_005` |

```sh
pip install numpy pillow OpenEXR
python3 -I tools/graphics/make.py SOURCES
```

MatSynth also holds materials that may not be used in a game (CC BY-NC-ND):
check the licence of each one.
