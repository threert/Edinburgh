# Rebuilding the walking assets

The normal build reads the checked-in, compressed data. It needs no Python, art services or credentials. [Credits and asset licences](../notices/character/README.md) accompany the art.

## Playable character and pedestrians

The normal build uses the packed models in `walk/geometry`. To reimport them, use the checked-in version of Three.js and the [pinned CC0 GLBs](../notices/character/inputs.json). Run from the project root.

```sh
npm run walk:scene
node art/character/sources.mjs ../source
node art/character/import-armor.mjs ../source/gear
node art/character/import-crowd.mjs ../source/walkers
node art/character/pack.mjs
npm test
```

The detail and rigged versions of the playable model use the same UV charts. Its three original high-resolution maps replace the embedded lower-resolution maps. The importer increases the weight of the head joint over the rigid helmet and blends the change into the neck seal. A glTF `KHR_materials_clearcoat` mask follows the polished part of the source roughness map on the same indexed skin.

The scalar mask is checked in. To regenerate it, run `node art/character/visor.mjs ../source/gear ../ThreeRT` before the armour importer. The second argument is a Node project with `sharp` installed. The checked-in mask was produced with version 0.35.5.

Pedestrians retain their original PBR maps. Vertex reduction uses the meshoptimizer WASM module bundled with Three.js.

## Surrounding buildings

The inputs are the documents and elevation data in the [pinned survey](https://github.com/w1379/Edinburgh-Through-the-Lens/tree/1bc516634d71f6487d7174be3d831fadf5babc07/survey). Place `town.osm`, `nt27se_50cm_dsm_phase5.npy`, `nt27se_50cm_dtm_phase5.npy` and `uk_os_OSTN15_NTv2_OSGBtoETRS.tif` in `../source/edin/survey`, or point `WALK_SURVEY` at the directory. Use the full files when downloading Git LFS assets.

```sh
python3 -m pip install numpy shapely pyproj scipy
python3 art/city/footprints.py
node art/character/pack.mjs
```

The [survey and derived data credits](../notices/README.md) apply to the output. The original detailed street meshes stay in place. The additional outlines provide occlusion, roof lines and reflection geometry beyond them.

## Shop signs

The build includes the finished sign atlas. To regenerate it, use Pillow 13 and provide the three variable fonts from the Google Fonts repository. The generator checks the SHA-256 digest of each font before rendering. See the [font notices](../notices/fonts/) for the SIL Open Font License.

```sh
mkdir -p /tmp/walk-fonts
for font in Cinzel EBGaramond EBGaramond-Italic
do
    family=$(printf %s "${font%-Italic}" | tr '[:upper:]' '[:lower:]')
    curl -fL "https://raw.githubusercontent.com/google/fonts/main/ofl/$family/$font%5Bwght%5D.ttf" -o "/tmp/walk-fonts/$font.ttf"
done
python3 art/city/lettering.py /tmp/walk-fonts
node art/character/pack.mjs
```
