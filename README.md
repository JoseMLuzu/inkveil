# Inkveil

Un guardián diminuto, un archivo que se borra y una llama que también es poder. Survivors-like original para navegador, construido desde una carpeta vacía con Vite, TypeScript y Three.js directo. Escenario procedural y sonido sintetizado propios; protagonista ilustrado del paquete Peregrino aportado por el usuario. No requiere cuentas, servicios, claves ni conexión durante el juego.

## Ejecutar

Requiere Node.js 22.12+ (verificado aquí con Node 24.19).

```sh
npm ci
npm run dev
```

Abre la dirección que imprime Vite, normalmente http://127.0.0.1:5173. No abras `index.html` del código fuente directamente: TypeScript requiere el proceso de compilación.

```sh
npm run typecheck
npm test
npm run test:soak
npm run build
```

`dist/` es la exportación estática, con `index.html` en la raíz y rutas relativas. Puede servirse con cualquier servidor de archivos estáticos. No se ha publicado ni desplegado.

Si el entorno impide abrir puertos, hay una copia auxiliar autónoma:

```sh
npm run preview:file
```

Abre `dist/jugar.html` en un navegador con WebGL. Esta copia lleva el mismo código y CSS incrustados; el formato recomendado para hosting sigue siendo `dist/index.html`. `npm run build` limpia la copia auxiliar; `preview:file` la regenera. No necesita un servidor para jugar desde el archivo.

## Jugar

Desde la portada **Inkveil**, abre la historia, elige **El Archivo Olvidado** como escenario y selecciona **El Peregrino** antes de empezar la partida. **Personajes** presenta al Peregrino, **Archivo** reúne el bestiario, la elección de arma inicial y las fichas ilustradas de fusión, y **Opciones** controla el sonido, los efectos y el aura. El barrido de tinta cambia de página cuando la pantalla está cubierta. Dura 400 ms entre páginas y 800 ms al entrar al prólogo, con cambio inmediato si el sistema tiene activado el movimiento reducido.

En el paso de elegir personaje, **Arma para probar** permite empezar con una evolución, una fusión o un arma de tinta al nivel 5. Puedes cambiar la prueba al reiniciar desde los resultados o recuperar el inicio habitual con **Partida normal**.

- WASD o flechas: moverse; la diagonal tiene la misma velocidad.
- Ataque automático al enemigo cercano.
- Espacio activa **Página en blanco**. Cuesta 28 de tinta y da 0,6 s de protección desde el lanzamiento. Tras 0,28 s de preparación, la onda se expande hasta 7 m desde el punto de lanzamiento. Inflige 65 de daño una sola vez, borra proyectiles enemigos a su paso y empuja a los enemigos que sobreviven. Los Recortes resisten parte del empuje y el jefe resiste todo el empuje. Recarga de 7 s. Las hojas del gesto y la onda están en `public/assets/vfx/pagina-en-blanco/`.
- Esc: pausar/continuar. Cambiar de ventana también pausa y requiere continuar explícitamente.
- Ratón o 1/2/3: elegir carta. Combate, tiempo y recargas se detienen; varios niveles se resuelven uno por uno.
- F3: panel de FPS observados y cantidades activas.
- Botones de sonido y efectos: sonido opcional mediante un gesto y calidad reducida. Se respeta la preferencia de movimiento reducido inicialmente.

Sobrevive ocho minutos y derrota al jefe, que llega a los siete. Puede morir antes del minuto ocho; el amanecer solo se completa al cumplir ambos requisitos. Si sigue vivo al llegar el alba, la batalla continúa. Solo perder toda la **vida** provoca derrota.

La **luz de la cabeza** refleja el porcentaje de vida: baja el brillo de la llama dibujada y la iluminación del entorno al recibir daño; al morir se apaga por completo. Curarse la recupera y reiniciar la restaura. Es una señal visual de vida, independiente de la reserva ofensiva.

La fisura luminosa del pecho se atenúa junto con la llama de la cabeza.

La **llama** aumenta el daño (65–140% de la base), el alcance de visión (niebla) y la atracción de hordas. Drena 1,05 puntos/s y se recupera con brasas naranjas. Bajo 16 puntos se recupera lentamente: quedarse sin llama nunca elimina el ataque. La experiencia se recoge en fragmentos de relato. Trazo aparece por debajo de 10 EXP, Palabra entre 10 y 39 EXP y Recuerdo a partir de 40 EXP. Las siluetas, señales y objetos conservan iluminación mínima.

## Armas y combinaciones

**Fusiones de Inkveil.** Un Recorte suelta un Manuscrito de fusión si todavía no tienes uno en la bolsa o en la arena. Equipa las dos armas de una receta al nivel 5. La elección consume el Manuscrito. Durante el ritual las dos armas se elevan sobre el Peregrino y se disuelven en un torrente de tinta. La fusión aparece con su nombre y una demostración ilustrada de su ataque. Su primer ataque se prepara al volver al combate, incluso si la arena está vacía. Cada fusión sustituye sus dos armas por una, libera un espacio y tiene un ataque propio sin niveles adicionales. Si pospones la elección, puedes abrirla con **F** o desde el HUD. El Archivo muestra las ocho recetas. El equilibrio inicial se ajusta en `src/fusion-config.ts`. Los atlas originales están en `public/assets/weapons/fusiones/`. La ilustración del arma acompaña al Peregrino y los efectos de trayectoria e impacto se dibujan aparte a partir de los pulsos del ataque.

Tres espacios de arma y cuatro de pasiva. Armas hasta nivel 5; pasivas hasta nivel 3. Cada carta enseña el efecto y nivel. Se excluyen mejoras al máximo y pasivas sin efecto inmediato (Duración necesita Llamarada; Rebote se excluye tras evolucionar Chispa). Al agotarse opciones se ofrecen consumibles con efectos reales; a recursos llenos pueden aumentar ligeramente la vida máxima.

| Arma             | Identidad                                                          | Evolución (arma 5 + pasiva 2)                                                     |
| ---------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------- |
| Chispa           | Proyectil dirigido; daño y rebotes                                 | Rebote → Cadena de fuego: hasta cinco saltos y más daño                           |
| Brasas orbitales | Contacto con recarga individual por enemigo; más órbitas por nivel | Atracción → Pequeño sol: anillo, atracción limitada de enemigos y +20% hordas     |
| Llamarada        | Cono dirigido de daño concentrado                                  | Duración → Sendero de cenizas: conserva el cono y añade fuego temporal al caminar |

Cada evolución sustituye el arma en su mismo espacio. Requisitos y progreso se consultan en pausa, en selección y al pasar el ratón por el inventario. Las otras pasivas son Velocidad de ataque (+15%/nivel), Alcance (+15%/nivel) y Vitalidad (+20 vida máxima/actual por nivel). Atracción aumenta la recogida 1,2 m/nivel; Duración aumenta el daño del cono 25%/nivel y duración del rastro 30%/nivel.

Los perseguidores presionan, los corredores anuncian una embestida en línea, los acechadores se mantienen lejos y disparan, y los devoradores buscan brasas para curarse. El jefe alterna anillo radial y abanico apuntado con avisos previos. Los árboles y rocas están fuera del área jugable: no hay colisiones de decoración ocultas.

## Código y equilibrio

| Archivo                                      | Responsabilidad                                                   |
| -------------------------------------------- | ----------------------------------------------------------------- |
| `src/main.ts`, `src/loop.ts`                 | Un RAF y reloj fijo a 60 Hz, máximo seis pasos de recuperación    |
| `src/model.ts`                               | Estados, reinicio, coordinación, experiencia y recursos recogidos |
| `src/input.ts`                               | Teclado, repetición, foco y visibilidad                           |
| `src/player.ts`                              | Vida, llama y movimiento                                          |
| `src/enemies.ts`                             | Aparición y comportamientos                                       |
| `src/combat.ts`, `src/grid.ts`               | Armas, proyectiles, daño y cuadrícula espacial                    |
| `src/progression.ts`                         | Cartas válidas, inventario y requisitos de evolución              |
| `src/character.ts`, `src/character-light.ts` | Sprite del Peregrino, apoyo de los pies y luz vinculada a vida               |
| `src/render.ts`                              | Three.js, geometría, instancias y efectos                         |
| `src/ui.ts`, `src/style.css`                 | HUD, menús y cartas HTML                                          |
| `src/audio.ts`                               | Sonido mediante Web Audio, sin recursos externos                  |
| `src/config.ts`                              | Valores principales de equilibrio: C, W, P, ENEMIES y AI          |

Se reutilizan enemigos y proyectiles. Los objetos repetidos usan InstancedMesh; no se crean luces por objeto. Resolución máxima de 1,5×, 1× en modo reducido, sin sombras dinámicas. Límites: 180 enemigos, 240 proyectiles, 320 objetos y 160 efectos. Al saturar objetos se fusiona su valor para conservar experiencia. El renderizado no cambia la simulación.

`checkpoints/etapa-{1,2,3}.tar.gz` conserva el código de las primeras tres etapas verificadas por compilación; restaura cada archivo en **otra carpeta** si deseas estudiar la evolución. Las etapas de armas, enemigos y acabado continúan en el código actual.

## Validación y pendientes

Consulta `docs/VALIDACION.md`. TypeScript, compilación y 40 pruebas de reglas, combate de tinta y carga de recursos pasan. Una prueba de resistencia recorre una partida completa con invulnerabilidad artificial y las tres evoluciones. Esto verifica la integración, **no** el equilibrio ni los FPS de un portátil.

En esta sesión no fue posible abrir un servidor local (EPERM) y se denegó el control de Safari. Por ello quedan pendientes el playtest visual real, comprobación de audio, redimensionado y foco en navegador, contraste a baja llama y medición del renderizado. No se promete una cifra de FPS. El balance es una primera propuesta, sin playtest humano. El sonido es una colección breve de efectos; todavía no hay música.

## OpenGame

Revisado el 1 de diciembre de 2026: las reglas públicas admiten juegos estáticos de escritorio con exportación web, teclado/ratón y recursos propios/licenciados. El cierre indicado es el 18 de diciembre de 2026 a las 23:59 PT. La participación individual y elegibilidad del creador se comprueban al preparar la entrega, no desde este juego.

- https://opengame.io/jam
- https://opengame.io/rules
- https://docs.opengame.io/reference/limits

Se intentó consultar `https://opengame.io/for-agents.md` y `https://docs.opengame.io/llms.txt` varias veces; la herramienta web devolvió error y el terminal no resolvía los dominios. **No se leyeron sus contenidos**. Deben revisarse antes de una futura entrega. No se instaló el CLI de OpenGame, no se conectaron cuentas y no se publicó nada.

Three.js se distribuye bajo MIT; se incluye su aviso en `public/THIRD_PARTY_NOTICES.txt`, que se copia a la exportación. Las fuentes son las del sistema y no se descargan recursos de terceros durante el juego.

## El Archivo Olvidado

El menú usa la ilustración de Entre Tachones suministrada por el usuario. **Jugar** abre el libro. Elige el capítulo I y pulsa **Continuar** para entrar por la intro de la pluma. En **Archivo** puedes cambiar el arma inicial y en **Ajustes** puedes controlar el sonido y los efectos.

La arena es un folio de pergamino rasgado con un fondo ilustrado a partir de la referencia del usuario. El libro abierto, el sello partido y el tintero volcado revelan frases al acercarse. Las colisiones de las tres pilas de libros coinciden con sus huellas pintadas y frenan la embestida de Tachón.

El papel comienza seco. Las tachaduras y la tinta del borde crecen hacia la mitad y las letras se desprenden durante el minuto previo al jefe. Su aparición cruza la página con una pincelada visual. Al activar el sonido se incorporan viento, papel, gotas y voces ambientales sintetizadas que se apagan por capas antes del combate final.

`public/assets/arena/archivo-olvidado-ilustrado.jpg` contiene el fondo. `src/archive-layout.ts` alinea la ilustración y las colisiones en el plano XZ. `src/archive-depth.ts` da relieve a los hitos y anima el brillo del derrame. `src/archive-details.ts` añade hojas flotantes con sombra, cintas y gotas. Los efectos reducidos muestran menos hojas y detienen el movimiento ambiental adicional. `src/archive-stage.ts` define los tiempos y las frases.

## Sprite del Peregrino

Al iniciar la primera partida de la página, la pluma dibuja al Peregrino en unos cinco segundos. La gota cae sobre el centro del Archivo y la tinta revela el personaje de abajo hacia arriba. Se puede saltar con el botón de la intro o con Escape. La preferencia del sistema de movimiento reducido entra directamente en la partida. Los PNG del paquete están en `public/assets/intro/` y sus tiempos en `src/assets/pluma-gota.json`.

El Peregrino usa las tres hojas de `public/assets/player/direcciones/`. Tiene poses dibujadas para frente, perfil y espalda. La derecha refleja el perfil izquierdo, incluidos la bufanda y los talismanes. La caminata avanza según la distancia, elige el eje dominante en diagonal y mantiene la última dirección en la pose de reposo. `src/peregrino-animation.ts` define los atlas y un anclaje compartido para los pies. La escala visible se calibra con `PLAYER_VISUAL_HEIGHT` en `src/enemy-clips.ts`.

La fisura del pecho se atenúa con la vida y se apaga al morir. Desde la espalda queda oculta por el abrigo. Las tres texturas se incluyen en la copia autónoma. El GLB anterior se conserva en `src/assets/` como recurso de referencia.


## Armas de tinta

Las ocho armas de tinta están disponibles en el selector inicial y en las cartas. Cada una tiene cinco niveles.

| Arma | Progresión |
| --- | --- |
| Katana de tinta | De uno a cinco cortes. Sangrado de 3 s, hasta cinco acumulaciones. Arco más amplio en nivel 3, recuperación más corta en el 4 y detonación en el corte final del 5. |
| Pistolas duales | Empiezan alternando. Aumenta la cadencia en nivel 2, disparan juntas en el 3, dos balas por cañón desde el 4 y hasta dos rebotes por bala en el 5. Cada impacto de rebote conserva el 70% del daño anterior. |
| Brocha del autor | Pinta franjas de 2 s con pulsos y ralentización. Mejora ancho, duración, brochazos en X y ralentización al 35% de forma sucesiva. Las zonas superpuestas aplican un solo pulso por objetivo. |
| Tintero | Contagio renovable al salpicar y propagación al morir. Mejora el daño periódico, el alcance, la segunda salpicadura a un grupo distinto y el estallido anticipado único por enemigo. |
| Sello de sentencia | Prioriza al enemigo con más vida. Mejora radio, cadencia y doble estampado. En nivel 5 aplica Condena durante 3 s y multiplica el daño de armas por 1,2. |
| Kusarigama de tinta | Una hoz orbital de contacto. Gira más rápido en nivel 2, amplía su radio en el 3 y añade otra hoz opuesta en el 4. Desde el nivel 5 la cadena también corta. Las dos hoces comparten un intervalo de 0,35 s por enemigo y las cadenas usan su propio intervalo. |
| Arco de calígrafo | Carga y suelta flechas de 60/66/72/45/45 de daño base. Perfora hasta tres objetivos en niveles 1–2, amplía el trazo y elimina ese límite en el 3, dispara dos flechas desde el 4 y deja un corte retrasado de 30 en el 5. |
| Disco de tinta | Corta de ida y al volver. El nivel 2 amplía el radio y el 3 añade un giro de 0,6 s con hasta dos impactos extra por enemigo. Desde el 4 lanza dos discos en V y el 5 permite desviar el regreso hacia hasta dos enemigos vivos por disco. |

**Tinta vital** puede aparecer desde el nivel 8 y el minuto 2 como carta pasiva. Cura el 2% del daño que un arma logra quitarle a un enemigo, con un máximo compartido de 2 puntos de vida en una ventana móvil de un segundo. Cuenta golpes, proyectiles, rebotes, detonaciones, pulsos y contactos de hoja o cadena de la kusarigama. También cuentan las flechas, su corte retrasado y los impactos de disco. Página en blanco y el daño excedente quedan excluidos.

`src/ink-config.ts` concentra el equilibrio inicial y los requisitos del perk. `src/ink-combat.ts` programa las secuencias, `src/kusarigama.ts` barre la órbita durante el paso fijo, `src/ink-status.ts` gestiona zonas y efectos por enemigo, y `src/vital-ink.ts` aplica el límite compartido de curación. El proyecto conserva sus evoluciones de arma y pasiva y sus tres espacios de armas y cuatro de pasivas.

El equilibrio del arco y el disco se ajusta en `src/ranged-ink-config.ts`. El paso fijo resuelve la perforación, los impactos por fase y el regreso en `src/ranged-ink.ts`. Las ilustraciones por nivel y las estelas se dibujan en `src/ranged-ink-view.ts`. Los modelos del arco usan los cinco dibujos de Tinta Viva. La gota se estira durante los 0,64 s de preparación base y vuelve a formarse en los 0,18 s que preceden al segundo disparo en los niveles 4 y 5. La flecha independiente vuela anclada por la punta al punto de colisión. La versión autónoma incluye los nuevos PNG. Las hojas de impacto de flecha y disco se activan con daño confirmado, duran 0,3 s y se dibujan con un máximo de 24 instancias simultáneas (8 con efectos bajos).

Los cinco diseños de cada arma se muestran en combate. Las cartas enseñan el dibujo del nivel que ofrecen. Las seis láminas de katana, pistolas, brocha, tintero, sello y kusarigama se recortaron y empaquetaron en `public/assets/weapons/evoluciones/`. Los anclajes de las pistolas están en `src/assets/weapon-evolutions.json`. La kusarigama muestra la cadena y las hojas juntas en la carta. En combate, `src/ink-render.ts` gira las hojas separadas alrededor del remache del mango, flexiona la cadena y mezcla los seis fotogramas de corte del paquete. `src/render-motion.ts` interpola al Peregrino, la cámara y el giro entre pasos de simulación. El modo reducido desactiva la estela, la flexión de cadena y la mezcla de fotogramas. El contacto se resuelve en el paso fijo.

## Enemigos ilustrados

Borrón anuncia un golpe cercano, Tachón fija la dirección de su embestida y deja sangrado, Errata lanza un proyectil de tinta, Devorador delimita una zona y le lanza un globo que forma un charco, y Recorte prepara un impacto pesado dentro del círculo rojo. Recorte aparece en las oleadas a partir de 1:45. El Devorador del Alba conserva su papel de jefe.

Las hojas PNG de marcha y ataque están en `public/assets/enemies/` y `public/assets/enemy-attacks/`. `src/enemy-clips.ts` y los JSON de `src/assets/` definen los tiempos y el equilibrio. `src/enemy-attacks.ts` ejecuta impactos y daños periódicos en el paso fijo, y `src/enemy-view.ts` agrupa los sprites por hoja y alinea los avisos con las zonas de daño.
