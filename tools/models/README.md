# Bodies and crowd

These scripts rebuild `src/body.sfc`, `src/body-far.sfc` and `assets/crowd.webp`.
The game does not need them to run or build.

```sh
pip install bpy numpy scipy scikit-image pillow && pip install --no-deps anny
python cloth.py    # shapes the shirt and shorts, a few seconds
python make.py     # writes body.sfc and body-far.sfc; copy both to src/
node close.mjs ../../src/body.sfc ../../src/body-far.sfc   # closes holes in the sides of the shirt
python crowd.py crowd.png && python sheet.py crowd.png ../../assets/crowd.webp
```

`anny` is only used for the MakeHuman base mesh, shape targets and weights it
contains, which are CC0. Set `MAKEHUMAN` to a `mpfb2` data folder to use another copy.

Keep the joints in `make.py` and the neck above the collar where they are: the
player heads, the fairy-tale heads and all animations are fitted to them.
