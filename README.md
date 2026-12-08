# EMBERFALL — a pixelfx arena

Un juego completo de supervivencia en arena, pixel art, construido **entero** con los efectos de
[`patch-gg/pixelfx`](https://github.com/patch-gg/pixelfx): el motor de frames, el rig del personaje, el
compositor y **todos los visuales** (enemigos, hechizos, explosiones, hogueras, runas, recogidas, UI) son
código de pixelfx ejecutándose en vivo. No hay sprites importados: cada píxel se genera en tiempo real.

![Pantalla de título](screenshots/title.png)

## Jugar online

**https://cordiamedia-coder.github.io/emberfall/**

## Jugar

Abre **`dist/emberfall.html`** en el navegador, o usa **`JUGAR.cmd`** en Windows. Es un HTML autónomo
(≈350 KiB) sin dependencias, sin servidor y sin red: se puede copiar, enviar o abrir con doble clic.

Si prefieres servirlo por HTTP:

```bash
python3 -m http.server 8080
# http://localhost:8080/dist/emberfall.html
```

### Controles

| Tecla | Acción |
|---|---|
| `A` / `D` o `←` / `→` | Moverse |
| `Espacio` | Saltar / doble salto |
| `Shift` | Dash (invulnerable) |
| Ratón + clic izquierdo / `J` | Rayo arcano (sin maná) |
| `1` | Bola de fuego — quema durante 3 s |
| `2` | Nova de escarcha — congela alrededor |
| `3` | Cadena de rayos — salta entre enemigos |
| `4` | Meteoro — cae donde apuntas |
| `Esc` / `P` | Pausa |
| `M` | Silenciar audio |
| `F2` | Abrir el Style Studio |

Con el ratón apuntas; si no lo has movido, el juego apunta solo al enemigo más cercano.

### Táctil

En pantallas táctiles hay **dos joysticks flotantes**: el izquierdo mueve y el derecho apunta y dispara
mientras lo arrastras; ambos aparecen donde tocas, con zona muerta y reinicio al soltar. Salto y dash
están a la izquierda, y los cuatro hechizos (con sus enfriamientos) arriba a la derecha; la barra de
hechizos del HUD se oculta en táctil. La pausa es **II**, y se pueden usar varios dedos para moverse,
apuntar y castear a la vez. El botón **⛶** activa la pantalla completa cuando el navegador lo permite;
durante la partida se oculta para no tapar los controles (aparece en título y pausa). En vertical se
muestra **ROTATE YOUR DEVICE** con **PLAY ANYWAY**, y al girar la partida se pausa y reanuda sola. El
juego respeta las áreas seguras (notch, indicador) y el Style Studio abre el juego en la misma pulsación
para que el navegador móvil no bloquee la pestaña.

## Style Studio

![Style Studio](screenshots/studio.png)

Abre **`dist/studio.html`** (o `ESTUDIO.cmd`, o pulsa `F2` dentro del juego). Es un editor visual que
funciona en el navegador y permite crear estilos completos sin tocar código:

- **Personaje:** nombre, vida, maná, regeneración, velocidad, daño, crítico, dash y las diez zonas de la
  paleta del rig. Hay paletas predefinidas (Frost, Ember, Verdant, Void, Crimson, Ivory) y edición color
  a color, con previsualización animada.
- **Poderes:** nombre, descripción, maná, cooldown, daño, color del HUD, efecto de animación, paleta,
  impacto y parámetros propios (quemadura, velocidad, radio, congelación, saltos, retardo). Se aplica al
  rayo arcano y a los cuatro hechizos.
- **Enemigos:** vida, daño, velocidad, radio, paleta y animación de cada criatura; nombre y vida del jefe.
- **Oleadas:** nombre, subtítulo, ritmo de aparición, máximo de enemigos vivos y cantidad de cada tipo;
  añade o borra oleadas antes del jefe final.
- **Mejoras:** valores de las doce cartas (vida, maná, daño, cooldown, crítico, quemadura, acumulaciones
  máximas…), descripción generada con esos valores y qué cartas forman el mazo.
- **Mundo:** santuarios de maná/vida, efectos de impacto, crítico, muerte, level-up, dash, recogida,
  proyectiles enemigos y muerte del jefe, con efecto, paleta e intensidad de luz; volumen del audio.
- **Avanzado:** JSON completo del estilo, importar/exportar, aleatorio visual, volver al estilo base y
  copiar un enlace que lleva el estilo aplicado.

### Cómo aplicar un estilo

1. Abre el Style Studio.
2. Edita y pulsa **GUARDAR Y JUGAR**. Se abre el juego con el estilo aplicado.
3. **GUARDAR** lo deja en este navegador; **EXPORTAR** descarga un `.json` que puedes compartir e
   importar en otro equipo.
4. **COPIAR LINK** genera una URL con el estilo dentro del hash. Ese enlace funciona también al abrir
   el juego desde `file://`, donde `localStorage` puede estar aislado.

El juego lee primero el estilo del hash, después el guardado en `localStorage` y, si no hay nada, usa
el estilo base. El Style Studio no modifica `src/`; los cambios son datos del navegador. Los estilos
pueden **compartirse** exportando el JSON o usando el enlace con hash.

Los efectos disponibles para cada animación salen del catálogo de pixelfx integrado en `src/fx-registry.js`.
Para crear una animación nueva de cero hay que añadir un módulo de efecto; el estilo no puede inventar
pixel art que no exista en el catálogo.

## Qué incluye

- **6 oleadas** (ampliables a 12 desde el Studio) y un **jefe final**, *The Hollow Eye*, con tres patrones
  de ataque (abanicos de proyectiles, invocaciones y rayos telegrafiados) y una segunda fase.
- **5 elecciones de mejora** entre oleadas, de un mazo de 12 bendiciones acumulables: vida, maná, daño,
  cadenas extra, bolas gemelas, robo de vida, críticos, tamaño de la nova, cooldown del dash…
- **Seis criaturas** de pixelfx: slime, murciélago, ojo flotante, fantasma y calavera, además del jefe.
- Hechizos con tiempo de casteo, maná, cooldowns, críticos, quemadura, congelación y daño en área.
- Corazones y orbes de maná que caen de los enemigos; recogida con burst de partículas.
- HUD pixel-perfect, barras de vida/maná, enfriamientos, contador de enemigos, combo, jefe y puntuación.
- Pantallas de título, pausa, mejora, derrota y victoria; récord persistente en `localStorage`.
- **Audio 100 % procedural** (Web Audio): efectos y un loop oscuro en La menor, sin samples.
- Renderizado a 480×270 (hasta 720×270 en ultrapanorámico) escalado con enteros y
  `image-rendering: pixelated`; en 4K ocupa la pantalla completa a 8× y en 21:9 la arena se ensancha
  hasta llenar la pantalla sin deformar. La densidad, el ritmo de los enemigos y la vida del jefe se
  escalan con el ancho para conservar la dificultad. El Style Studio adapta su rejilla a 1440p y 4K.
- Screen shake, hit-stop, flashes, números de daño, rastro de dash y fondo con luna, colinas y ruinas.
- Dos santuarios en el suelo, una vez por oleada: **MANA** (+50) y **HEAL** (+30).
- Un juego autónomo y un editor autónomo; sin frameworks ni assets.

![Combate](screenshots/combat.png)

![Elección de mejora](screenshots/upgrade.png)

![El jefe](screenshots/boss.png)

## Desarrollo

```bash
npm install
npm run build
# dist/emberfall.html  juego
# dist/studio.html     Style Studio
# dist/index.html      alias del juego para Pages
```

Para editar en caliente, sirve la raíz (`index.html` y `studio.html` importan los módulos ES de `src/`) y usa
`python3 -m http.server 8080`.

Estructura:

```
src/main.js        estado del juego, combate, oleadas, jefe, HUD y menús
src/data.js        efectos importados; enemigos, oleadas, hechizos y mejoras base
src/style.js      esquema del estilo, valores por defecto, validación y localStorage
src/fx-registry.js catálogo curado de animaciones de pixelfx para el Studio
src/studio.js      interfaz del Style Studio y previsualizaciones
src/audio.js       sintetizador de efectos y música procedural
vendor/pixelfx/    pixelfx completo (core + 244 efectos), sin modificar
build.mjs          esbuild → juego y Studio autónomos
studio.html        plantilla del editor (módulos ES)
index.html         plantilla del juego (módulos ES)
dist/              builds jugables
docs/              build de GitHub Pages (juego + Studio)
screenshots/       capturas para el README
```

Todo el arte vivo son módulos de pixelfx: `src/data.js` y `src/fx-registry.js` son el catálogo de qué
efecto usa cada criatura, hechizo, impacto o animación de evento. Para añadir otro efecto basta importarlo
y colocarlo con `createFx` (o `createScaled` para el jefe). El resto del juego no dibuja sprites propios:
usa `posed()` del rig de pixelfx para animar al héroe.

## Créditos y licencia

- **pixelfx** — [github.com/patch-gg/pixelfx](https://github.com/patch-gg/pixelfx), MIT. Núcleo,
  framebuffer, rig 3D a píxel, fuentes bitmap y los 244 efectos.
- Recetas de efectos adaptadas por pixelfx de **Sprite Fusion / Hugo Duprez**, MIT
  ([pixel-art-vfx](https://www.spritefusion.com/pixel-art-vfx)).
- **EMBERFALL** (código de juego, Style Studio, balance, audio, escenarios) — MIT, ver [`LICENSE`](LICENSE)
  y [`CREDITS.md`](CREDITS.md).

Los avisos completos de pixelfx están en [`vendor/pixelfx/NOTICE.md`](vendor/pixelfx/NOTICE.md) y su
licencia en [`vendor/pixelfx/LICENSE`](vendor/pixelfx/LICENSE).
