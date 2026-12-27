# Hover Sidebars (beta)

Hover Sidebars previews Obsidian’s desktop sidebars when you hover over a sidebar button or the corresponding edge of the main window. The preview opens over the editor and hides when the pointer moves away. Right hover starts enabled and left hover starts disabled.

**Status** · `0.4.1` beta for Obsidian desktop. See the [changelog](CHANGELOG.md) for verification and platform coverage.

**AI disclosure** · OpenAI Codex helped develop the plugin, write its documentation and test its behavior. Hover Sidebars runs locally. It saves preferences through Obsidian and makes no network requests or AI calls.

## Install

1. Download `hover-sidebars-0.4.1-beta.zip` from the [GitHub release](https://github.com/educatedspice99/obsidian-hover-sidebars/releases/tag/0.4.1) and extract the `hover-sidebars` folder into your vault’s `.obsidian/plugins/` directory. If the vault uses a custom configuration folder, use its `plugins/` directory.
2. Check that `main.js`, `manifest.json` and `styles.css` are directly inside `.obsidian/plugins/hover-sidebars/`.
3. Open **Settings → Community plugins** and enable **Hover Sidebars**. Reload Obsidian if the plugin does not appear.

## Use

- Hover over a sidebar button or move the pointer to its window edge. The preview slides in from that side and retracts when you move away. The right edge uses a 24-pixel zone by default, with the note header reserved for controls such as Reading view and More options.
- Click the sidebar button to dock it, even while previewing. Docking makes room for the sidebar in the editor layout. Click the button again to close it and resume hover. The command palette offers **Hover Sidebars: Pin or unpin left sidebar** and **Hover Sidebars: Pin or unpin right sidebar** for hotkeys.
- In **Settings → Hover Sidebars**, use **Enable sidebar hover** to pause both sides. Each sidebar has its own toggle and can open from the window edge, the sidebar button, or both. **Activation width** sets how close the pointer must get to the window edge to open a preview.
- **Closing margin** lets the pointer move a set number of pixels past the preview toward the editor before the closing delay begins. It defaults to `0`. Each side also has its own overlay width, opening delay, closing delay, and animation duration. The entrance defaults to 220 ms, with a quicker exit. Set the duration to `0` to disable motion. The preview also respects your system’s reduced-motion preference.
- An overlay width of `0` follows Obsidian’s native width. Dragging the resize handle updates a custom overlay width to match. Obsidian retains any sizes you set with its own resize handle.
- Pins last for the current session. Turning hover off restores the affected sidebar’s native docked layout and the open or closed state it had when hover was enabled.

Hover is available in the main desktop window. The overlay uses Obsidian’s existing sidebar nodes, and the default theme supplies their styles. Themes or CSS snippets that change the structure or placement of the desktop sidebars may affect the overlay.

## Build from source

Install the dependencies and build with Node.js and npm.

```sh
npm ci
npm run build
```

The build runs the TypeScript checker and writes the installable plugin to `dist/hover-sidebars/`. For development, `npm run dev` rebuilds on TypeScript source changes. Copy the updated files into a test vault and toggle the plugin off and on to reload it.

See the [changelog](CHANGELOG.md), [beta release checklist](docs/releasing.md), and [third-party notices](THIRD_PARTY_NOTICES.md).

## References

- [Obsidian API declarations](https://github.com/obsidianmd/obsidian-api) and the [official sample plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [Sidebar Expand on Hover](https://github.com/toiq/obsidian-sidebar-expand-on-hover) for ribbon-based activation and pinning
- [Quick Peek Sidebar](https://github.com/bwya77/obsidian-quick-peek-sidebar) for configurable edge activation and overlay behavior

## License

[MIT](LICENSE)
