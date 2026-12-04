# Última Luz — The Light Bearer

The original 3D model was reconstructed from reference screenshots. Its geometry and code were created for this asset pack.

## Files supplied with the pack

| File | Contents |
| --- | --- |
| `Ultima_Luz_Visor.html` | Offline WebGL viewer with orbit, zoom, view presets, wireframe, light controls, procedural idle and walk demonstrations, and GLB download. |
| `Ultima_Luz_Personaje.glb` | Character geometry with PBR and emissive materials. Compatible with Blender, Three.js, and other glTF 2.0 tools. |
| `Ultima_Luz_Juego.glb` | Lower-poly game variant that retains the material and part hierarchy. |
| `Ultima_Luz_Editable.blend` | Blender 4.3.2 source with studio lighting. The `ULTIMA_LUZ · Personaje` collection contains the character. |
| `Ultima_Luz_Preview.png` | Blender render of the model. |
| `modelo_info.json` | Geometry statistics. |
| `crear_modelo.py` | Procedural source. Rebuild with `blender -b --python crear_modelo.py`. |

## Design and integration

The character wears a braided conical kasa, a vermilion scarf, and an indigo coat with separate panels. Emissive geometry forms the eyes, chest fissure, and layered flame.

The origin is on the ground. The GLB uses meters, Y-up, and +Z forward. Load it with `GLTFLoader`, add `gltf.scene` to the scene, fit it to the player scale, and use a separate simple collider.

The model groups are `UL_Root`, `UL_Torso`, `UL_Head`, `UL_Hat`, `UL_Arm_L`, `UL_Arm_R`, `UL_Leg_L`, `UL_Leg_R`, `UL_ScarfTail`, and `UL_Flame`. The viewer animates their rotations procedurally. A deformable rig would require skinning. The coat has no cloth simulation.

Adjust light intensity through `emissiveIntensity` and scale the flame group if needed. The viewer supplies its own halo and dynamic lights. The hat uses modeled straw. A texture-based level of detail can reduce geometry and materials for scenes with many instances.

The viewer embeds Three.js r170, GLTFLoader, OrbitControls, and BufferGeometryUtils under the MIT license. It requires WebGL and import maps. The materials use no external textures. Blender and the viewer can look different because of lighting and color management.

See [the original pack notes](LEEME-original.md) in Spanish.
