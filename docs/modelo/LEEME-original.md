# Última Luz — El portador de la luz

Modelo 3D original reconstruido a partir de las capturas facilitadas. No es una edición del archivo de Claude: las capturas no contenían su geometría ni su código.

## Archivos

- **Ultima_Luz_Visor.html**: visor independiente. Descárgalo y ábrelo en un navegador con WebGL. No necesita internet ni servidor. Permite rotar, acercar, cambiar vistas, ver la malla, ajustar la luz, mostrar un movimiento de reposo o marcha y descargar el GLB.
- **Ultima_Luz_Personaje.glb**: personaje con geometría y materiales PBR/emisivos integrados. Sin luces, cámaras ni plataforma. Compatible con Blender, Three.js y motores con soporte glTF 2.0.
- **Ultima_Luz_Juego.glb**: variante con geometría reducida para probar dentro del juego. Conserva la jerarquía de piezas y los materiales; es necesario medir el rendimiento en tu escena real.
- **Ultima_Luz_Editable.blend**: archivo editable de Blender 4.3.2, con personaje y estudio de iluminación. La colección `ULTIMA_LUZ · Personaje` contiene solo el modelo.
- **Ultima_Luz_Preview.png**: render del modelo real en Blender.
- **modelo_info.json**: estadísticas de geometría.
- **crear_modelo.py**: fuente procedural. Para reconstruir: `blender -b --python crear_modelo.py`.

## Diseño

Sombrero kasa apoyado sobre la cabeza, con perfil cónico, trenzado de paja y borde con espesor. Ojos luminosos bajo el ala, bufanda bermellón que cubre la boca y se prolonga hacia atrás. Túnica índigo con solapas, mangas amplias y faldones independientes; guantes, botas y vendas. Herida irregular con hueco, bordes carbonizados, fisuras y gotas de luz. Llama volumétrica compuesta por capas de geometría emisiva.

## Integración en el juego

El origen está en el suelo. El GLB usa metros y eje Y hacia arriba, con el frente mirando a +Z. Importar con `GLTFLoader` y añadir `gltf.scene` a la escena. Ajustar escala al tamaño del jugador y usar una colisión simple independiente de la geometría visual.

Los controles `UL_Root`, `UL_Torso`, `UL_Head`, `UL_Hat`, `UL_Arm_L`, `UL_Arm_R`, `UL_Leg_L`, `UL_Leg_R`, `UL_ScarfTail` y `UL_Flame` permiten mover grupos de piezas. No hay esqueleto de deformación, skinning ni clips de animación en el GLB. La marcha del visor es una demostración procedural por rotación de piezas; el siguiente paso para animaciones más naturales sería crear un rig de deformación.

Para variar la luz, modificar `emissiveIntensity` en los materiales de luz, ajustar la escala del control de la llama y añadir una luz local moderada si se desea. El halo y las luces dinámicas del visor no forman parte del GLB. La túnica no está simulada físicamente.

La paja está modelada para esta versión de presentación. Para muchas instancias o dispositivos limitados conviene producir un LOD que sustituya el tejido por una textura y reduzca las mallas/materiales. Las estadísticas de este paquete no implican un rendimiento medido dentro del juego.

## Dependencias del visor

Incluye Three.js r170 y sus módulos GLTFLoader, OrbitControls y BufferGeometryUtils, bajo licencia MIT. La biblioteca está integrada como módulos de datos para permitir la apertura sin conexión. Requiere un navegador moderno con WebGL e import maps.

Los materiales se han creado sin texturas externas. La vista de Blender y la del navegador pueden diferir por iluminación y gestión de color.
