# Registro de validación · 1 diciembre 2026

## Ejecutado

- Instalación desde caché local de npm, con versiones fijadas y lockfile. La red del terminal estaba restringida. No se modificó la caché original ni se instalaron herramientas globales.
- `npm run typecheck`: sin errores.
- `npm run build`: exportación estática correcta. Vite advierte de un bundle por encima de 500 kB sin comprimir (incluye Three.js); su tamaño comprimido es aproximadamente 145 kB. No es una medición de carga del navegador.
- `npm test`: 16 pruebas pasan.
- `npm run test:soak`: la simulación alcanza la victoria después de 28.801 pasos, aproximadamente 480 segundos de tiempo de juego, resolviendo las elecciones y derrotando al jefe. Usa una semilla fija e invulnerabilidad artificial. El resultado completo está en `simulation-soak.json`.
- `npm run preview:file`: genera una copia de navegador autónoma como alternativa al puerto local.

Las pruebas cubren requisitos y sustitución de evoluciones, límites de inventario, opciones distintas y válidas, consumibles al agotar mejoras, elecciones secuenciales, protección frente a doble clic, pausa de simulación, diagonal normalizada, equivalencia de movimiento con 30/60/144 cuadros, límite de recuperación del reloj, llama vacía, coste/recarga de explosión, invulnerabilidad de contacto, derrota, reinicio limpio, armas y saltos, intervalo individual de órbitas, cono y duración del rastro, consumo de brasas, patrones de jefe, condición de victoria, zonas de aparición y conservación de experiencia al saturar objetos.

Los tiempos de `simulation-soak.json` miden **solo CPU de simulación sin navegador ni renderizado**. No equivalen a tiempos de cuadro ni a FPS y varían entre ejecuciones. Los límites del programa tampoco demuestran rendimiento a máxima carga.

## Bloqueado en este entorno

El servidor Vite falló al abrir 127.0.0.1:5173 con `listen EPERM`. El acceso de Computer Use a Safari fue denegado. No se realizaron pruebas visuales ni interacciones reales de navegador. TypeScript y pruebas de simulación no verifican WebGL, CSS ni las APIs de audio.

## Lista manual pendiente

1. Abrir `npm run dev` o `dist/jugar.html`; verificar primer fotograma y empezar.
2. Probar WASD/flechas y diagonales; ataques visibles, corredores con anuncio, disparos esquivables y devoradores reconocibles.
3. Obtener niveles; elegir con ratón y 1/2/3. Hacer doble clic rápido: solo debe consumirse una selección. Obtener varios niveles y confirmar secuencia sin avance de tiempo.
4. Gastar toda la llama: conservar ataque y señales visibles; recoger una brasa debe restaurar llama, el cristal debe dar solo EXP.
5. Adquirir cada arma y su pareja compatible, llegar a 5+2 y elegir evolución. Verificar un único espacio, efecto nuevo y requisitos visibles.
6. Pausar con Esc, cambiar de ventana, volver y continuar. En selección no debe reanudarse combate al pulsar Esc.
7. Perder, revisar resultados y reiniciar varias veces sin recargar; las entidades y contadores deben reiniciarse y el movimiento no acelerarse.
8. Completar ocho minutos, vencer al jefe y verificar amanecer, victoria, resultados y reinicio. El jefe debe alternar sus dos patrones.
9. Probar 1920×1080, 1366×768, 2560×1440, 3440×1440 y 1024×640, incluido redimensionado durante combate.
10. Activar/desactivar sonido, calidad reducida y preferencia de movimiento reducido. Revisar foco de teclado y legibilidad de cartas/HUD.
11. Medir una partida en portátil con F3 y perfilador: mediana, p99 y cuadro máximo con renderizado; repetir con efectos reducidos y carga elevada. No usar las mediciones de simulación como sustituto.

No se publicó, desplegó, subió un archivo a servicios ni se conectaron cuentas.

## Integración del modelo aportado · 1 diciembre 2026

Se incorporó la variante `Ultima_Luz_Juego.glb` del ZIP del usuario. TypeScript y compilación de producción pasan; el total sube a **18 pruebas**. Las nuevas pruebas verifican la carga del archivo GLB real, jerarquía, geometría y emisivos, y la progresión de luz según vida relativa, incluyendo apagado a cero.

La copia autónoma se regeneró y se comprobó que contiene el GLB completo como data URL. La exportación de Vite incluye el GLB como archivo local con hash. Con los permisos actuales pudo arrancar Vite en el puerto 5174; una petición HTTP recuperó el modelo completo (716.356 bytes), idéntico al original integrado. No se cerró el proceso ajeno que ya ocupaba 5173. El servidor de comprobación se detuvo al terminar.

Computer Use volvió a denegar el acceso a Safari. Por tanto, siguen pendientes la comprobación visual del modelo dentro de la arena, el efecto de reducción y apagado de luz en navegador y la medición de FPS con este recurso.
