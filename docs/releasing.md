# Numbered beta release checklist

1. Start at `0.1.0`. Increment the patch for fixes and the minor for larger feature changes. Use plain `0.x.y` in `manifest.json`, `package.json`, and `package-lock.json`. Keep the major version at zero until the project owner approves a stable release.
2. Add a matching beta entry to [CHANGELOG.md](../CHANGELOG.md) and update the beta status in [README.md](../README.md). Record the verification performed and any testing still pending.
3. Keep `versions.json` entries keyed by the first plugin version that requires each minimum Obsidian version. Add an entry when `minAppVersion` changes.
4. Run `npm ci`, `npm run build`, `npm run release:check`, and `npm audit --omit=dev`. In a test vault, verify edge and button previews, interrupted dismissal, reduced motion, unchanged editor width during previews, native docking and closing on click, drag behavior, resizing, settings, and restoration on disable.
5. Archive the installable `dist/hover-sidebars/` folder as `dist/hover-sidebars-<version>-beta.zip`. On Windows, run the following in PowerShell.

   ```powershell
   $version = (Get-Content -LiteralPath manifest.json -Raw | ConvertFrom-Json).version
   Compress-Archive -LiteralPath dist/hover-sidebars -DestinationPath "dist/hover-sidebars-${version}-beta.zip" -Force
   ```

6. For GitHub releases, use the exact manifest version as the tag and mark the release as a prerelease. Attach `main.js`, `manifest.json`, and `styles.css` from the installable folder, plus the license and third-party notices. Community directory submission requires the project owner's decision.

[Obsidian manifest reference](https://docs.obsidian.md/Reference/Manifest) · [Obsidian version compatibility reference](https://docs.obsidian.md/Reference/Versions)
