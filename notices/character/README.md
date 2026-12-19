# Edinburgh Walk character credits

## Playable character

[Space Marine](https://grab3d.com/models/characters/space-marine/) by Grab3D is a generic unarmed sci-fi suit. Grab3D publishes its assets under [CC0 1.0](https://grab3d.com/license/).

- [Rigged GLB](https://grab3d.com/dl/space-marine-rigged/space-marine-rigged.glb) supplies the mesh, skeleton, weights, walk and run.
- [Detail GLB](https://grab3d.com/dl/space-marine/space-marine.glb) supplies the original 4096 × 4096 base colour, normal and metallic/roughness maps.
- [Source inventory](inputs.json) pins each file. [Importer](../../art/character/import-armor.mjs) builds a self-contained GLB. The viewer blends the original clips, stabilises the feet on inclines, adds turn steps and allows the head to follow the camera.
- The helmet has reinforced skin weights. The [visor mask](../../art/character/visor.mjs) derives the clearcoat region from the supplied roughness map. The model retains its continuous original topology.
- Grab3D describes a production process that can include AI drafts and Blender edits. These downloads are finished models from its catalogue. No model-generation API or account is used by this project.

## Pedestrians and drivers

[Business Woman](https://grab3d.com/models/characters/business-woman/),
[Teacher](https://grab3d.com/models/characters/teacher/),
[Man in T-Shirt](https://grab3d.com/models/characters/man-in-t-shirt/) and
[Fisherman](https://grab3d.com/models/characters/fisherman/) come from Grab3D under
[CC0 1.0](https://grab3d.com/license/). Their original rigged GLBs supply the geometry, embedded PBR maps, skin and motion.
The [crowd importer](../../art/character/import-crowd.mjs) simplifies the meshes for medium distances and keeps the original texture and animation data.
Drivers and pedestrians share the same models, with independent skeletons for the seated posture and umbrella grip.
