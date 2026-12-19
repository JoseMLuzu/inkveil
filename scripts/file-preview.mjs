import { resolve } from "node:path";
import { build } from "esbuild";
import { readFile, writeFile, unlink } from "node:fs/promises";
// Build a standalone preview for environments where local ports are unavailable.
await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  define: { "import.meta.env.DEV": "false" },
  format: "iife",
  outfile: "dist/file-preview.js",
  minify: true,
  loader: { ".wav": "dataurl", ".mp3": "dataurl", ".png": "dataurl", ".jpg": "dataurl", ".svg": "dataurl" },
  plugins: [
    {
      name: "inline-game-sprites",
      setup(build) {
        build.onResolve(
          {
            filter:
              /^\/assets\/(player|weapons|vfx|enemies|enemy-attacks|arena|intro|menu|pickups|passives|relics|cards)\/.*\.(?:png|jpg)\?url$/,
          },
          ({ path }) => ({
            path: resolve("public", path.slice(1, -4)),
          }),
        );
      },
    },
  ],
});
const js = await readFile("dist/file-preview.js", "utf8"),
  css = await readFile("dist/file-preview.css", "utf8");
await writeFile(
  "dist/jugar.html",
  `<!doctype html><html lang="es"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>INKVEIL · Vista local</title><style>${css}</style><body><canvas id="game" aria-label="Arena de Inkveil"></canvas><div id="ui"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`,
);

await Promise.all([
  unlink("dist/file-preview.js"),
  unlink("dist/file-preview.css"),
]);
