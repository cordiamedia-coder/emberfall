// Builds two self-contained pages: the game and the Style Studio.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("dist", { recursive: true });

async function inline(entry, templatePath, placeholder, replaceWith) {
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: "iife",
    target: ["es2020"],
    write: false,
    legalComments: "none",
  });
  const js = result.outputFiles[0].text;
  const html = await readFile(templatePath, "utf8");
  if (!html.includes(placeholder)) throw new Error(`Placeholder missing in ${templatePath}`);
  // A function replacement keeps "$&"/"$`" sequences in minified code literal.
  return html.replace(placeholder, () => replaceWith(js));
}

const game = await inline(
  "src/main.js",
  "index.html",
  '<script type="module" src="./src/main.js"></script>',
  (js) => `<!-- Game code bundled from src/. Visual effects: pixelfx, MIT, github.com/patch-gg/pixelfx -->\n<script>\n${js}\n</script>`,
);
const studio = await inline(
  "src/studio.js",
  "studio.html",
  '<script type="module" src="./src/studio.js"></script>',
  (js) => `<!-- Style Studio bundled from src/. Visual effects: pixelfx, MIT, github.com/patch-gg/pixelfx -->\n<script>\n${js}\n</script>`,
);
await writeFile("dist/emberfall.html", game);
await writeFile("dist/index.html", game);
await writeFile("dist/studio.html", studio);
console.log(`dist/emberfall.html  ${(game.length / 1024).toFixed(0)} KiB`);
console.log(`dist/studio.html     ${(studio.length / 1024).toFixed(0)} KiB`);
