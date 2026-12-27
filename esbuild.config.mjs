import { context } from "esbuild";
import { copyFile } from "node:fs/promises";
import { join } from "node:path";

const production = process.argv.includes("--production");
const outputDirectory = "dist/hover-sidebars";
const assets = ["manifest.json", "styles.css"];
const build = await context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  external: ["obsidian"],
  target: "es2022",
  format: "cjs",
  sourcemap: production ? false : "inline",
  outfile: join(outputDirectory, "main.js"),
  plugins: [{
    name: "copy-plugin-assets",
    setup(build) {
      build.onEnd(async result => {
        if (result.errors.length) return;
        await Promise.all(assets.map(asset => copyFile(asset, join(outputDirectory, asset))));
      });
    },
  }],
});

if (production) {
  try {
    await build.rebuild();
  } finally {
    await build.dispose();
  }
} else {
  await build.watch();
}
