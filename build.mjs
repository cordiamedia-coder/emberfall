// Builds a single self-contained HTML file: dist/emberfall.html
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

await mkdir("dist", { recursive: true });
const result = await build({
  entryPoints: ["src/main.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  write: false,
  legalComments: "none",
});
const js = result.outputFiles[0].text;
const html = await readFile("index.html", "utf8");
const out = html.replace(
  '<script type="module" src="./src/main.js"></script>',
  `<!-- Game code bundled from src/. Visual effects: pixelfx, MIT, github.com/patch-gg/pixelfx -->\n<script>\n${js}\n</script>`,
);
await writeFile("dist/emberfall.html", out);
await writeFile("dist/index.html", out);
console.log(`dist/emberfall.html  ${(out.length / 1024).toFixed(0)} KiB`);
