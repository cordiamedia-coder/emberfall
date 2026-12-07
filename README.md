# EMBERFALL — a pixelfx arena

Un juego completo de supervivencia en arena, pixel art, construido **entero** con los efectos de
[`patch-gg/pixelfx`](https://github.com/patch-gg/pixelfx): el motor de frames, el rig del personaje, el
compositor y **todos los visuales** (enemigos, hechizos, explosiones, hogueras, runas, recogidas, UI) son
código de pixelfx ejecutándose en vivo. No hay sprites importados: cada píxel se genera en tiempo real.

![Pantalla de título](screenshots/title.png)

## Jugar online

**https://cordiamedia-coder.github.io/emberfall/**

## Jugar

Abre **`EMBERFALL.html`** (en la raíz del paquete) o **`dist/emberfall.html`** en el navegador. Es un único archivo autónomo (≈240 KiB) sin dependencias,
sin servidor y sin red: se puede copiar, enviar o abrir con doble clic.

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

Con el ratón apuntas; si no lo has movido, el juego apunta solo al enemigo más cercano.

## Qué incluye

- **6 oleadas** con enemigos distintos y un **jefe final**, *The Hollow Eye*, con tres patrones de ataque
  (abanicos de proyectiles, invocaciones y rayos telegrafiados) y una segunda fase.
- **5 elecciones de mejora** entre oleadas, de un mazo de 12 bendiciones acumulables: vida, maná, daño,
  cadenas extra, bolas gemelas, robo de vida, críticos, tamaño de la nova, cooldown del dash…
- **Seis criaturas** de pixelfx: slime, murciélago, ojo flotante, fantasma y calavera, además del jefe.
- Hechizos con tiempo de casteo, maná, cooldowns, críticos, quemadura, congelación y daño en área.
- Corazones y orbes de maná que caen de los enemigos; recogida con burst de partículas.
- HUD pixel-perfect, barras de vida/maná, enfriamientos, contador de enemigos, combo, jefe y puntuación.
- Pantallas de título, pausa, mejora, derrota y victoria; récord persistente en `localStorage`.
- **Audio 100 % procedural** (Web Audio): efectos y un loop oscuro en La menor, sin samples.
- Renderizado a 480×270 escalado con enteros y `image-rendering: pixelated`.
- Screen shake, hit-stop, flashes, números de daño, rastro de dash y fondo con luna, colinas y ruinas.
- Un solo build autónomo, sin frameworks ni assets.

![Combate](screenshots/combat.png)

![Elección de mejora](screenshots/upgrade.png)

![El jefe](screenshots/boss.png)

## Desarrollo

```bash
npm install
npm run build        # genera dist/emberfall.html y dist/index.html
```

Para editar en caliente, sirve la raíz (`index.html` importa `src/main.js` como módulo ES) y usa
`python3 -m http.server 8080`.

Estructura:

```
src/main.js        estado del juego, combate, oleadas, jefe, HUD y menús
src/data.js        importa los efectos usados; enemigos, oleadas, hechizos y mejoras
src/audio.js       sintetizador de efectos y música procedural
vendor/pixelfx/    pixelfx completo (core + los 244 efectos), sin modificar
build.mjs          esbuild → un único HTML autónomo
dist/              build jugable
```

Todo el arte vivo son módulos de pixelfx: `src/data.js` es también el catálogo de qué efecto usa cada
criatura, hechizo e impacto. Para añadir otro efecto basta importarlo y colocarlo con `createFx` (o
`createScaled` para el jefe). El resto del juego no dibuja sprites propios: usa `posed()` del rig de
pixelfx para animar al héroe.

## Créditos y licencia

- **pixelfx** — [github.com/patch-gg/pixelfx](https://github.com/patch-gg/pixelfx), MIT. Núcleo,
  framebuffer, rig 3D a píxel, fuentes bitmap y los 244 efectos.
- Recetas de efectos adaptadas por pixelfx de **Sprite Fusion / Hugo Duprez**, MIT
  ([pixel-art-vfx](https://www.spritefusion.com/pixel-art-vfx)).
- **EMBERFALL** (código de juego, balance, audio, escenarios) — MIT, ver [`LICENSE`](LICENSE) y
  [`CREDITS.md`](CREDITS.md).

Los avisos completos de pixelfx están en [`vendor/pixelfx/NOTICE.md`](vendor/pixelfx/NOTICE.md) y su
licencia en [`vendor/pixelfx/LICENSE`](vendor/pixelfx/LICENSE).
