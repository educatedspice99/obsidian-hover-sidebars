# Changelog

Hover Sidebars uses numbered beta releases until the project owner approves a stable release.

## 0.4.1 — beta

- Added the AI development disclosure and GitHub installation instructions. The plugin behavior is identical to 0.4.0.
- Verified the TypeScript build, release metadata, production dependency audit and packaged files. The Windows vault checks below were performed on 0.4.0. Live checks for 0.4.1 are pending.

## 0.4.0 — beta

- Added a master switch that pauses hover on both sidebars and preserves their individual settings.
- Added independent choices for opening from the window edge, the sidebar button, or both. The default is both.
- Added an optional closing margin that keeps previews open when the pointer moves just past the sidebar toward the editor. The default is zero pixels.
- Verified settings, saved preferences, edge and button previews, interrupted dismissal, unchanged editor width, native docking and closing, drag handling, resizing, reduced motion, and native layout restoration in an isolated vault on Obsidian 1.15.1 for Windows. Other desktop platforms and Obsidian versions remain untested for this release.
- The production dependency audit found no vulnerabilities. The full audit reported two moderate entries for the development-only Obsidian SDK and its Moment dependency.

## 0.3.1 — beta

- Excluded the note header from edge activation so Reading view and More options are reachable. The native sidebar button still triggers a preview.
- Verified both note controls, cancellation of a pending reveal on entering the header, and edge and button previews in Obsidian 1.15.1 on Windows.

## 0.3.0 — beta

- Replaced the fade with a short slide from the relevant edge, a softer entrance, a quicker exit, and a shadow on the preview. Moving back into the preview during dismissal reverses the motion from its current position.
- Removed the edge marker and its setting. Hover still works from the native button or window edge.
- Increased the default preview entrance from 100 ms to 220 ms. Updated legacy settings saved at 100 ms and preserved other saved durations, including zero.
- Verified slide direction on both sides, interrupted dismissal, stable editor width during previews, docking during motion, and reduced motion in an isolated Windows vault on Obsidian 1.15.1.

## 0.2.0 — beta

- Hover over an enabled sidebar's native button to preview it.
- Click the button to dock the sidebar, including when a preview is open. Click again to close it and resume hover.
- Widened the default right edge from 8 to 24 pixels and added a configurable indicator that brightens when the pointer enters the zone. Existing right widths other than the old 8-pixel default are preserved.
- Verified both button previews, native docking and closing, unchanged editor width during previews, right-edge feedback, drag suppression, and unload cleanup in an isolated Windows vault on Obsidian 1.15.1. Other desktop platforms and versions still need live testing.

## 0.1.0 — beta

- Added independent edge-triggered overlays for Obsidian's native sidebars. Right hover starts enabled and left hover starts disabled.
- Added per-sidebar controls for activation width, overlay width, opening delay, closing delay, and fade duration.
- Kept native toggles, tabs, and resize handles and added commands to pin or unpin each sidebar.
- Added an installable `dist/hover-sidebars/` folder and a versioned beta ZIP.
- Verified the overlay and layout restoration in an isolated Windows vault with Obsidian 1.15.1. Tab reordering was exercised with simulated drag events through Obsidian's handlers. Live testing on other desktop platforms and versions is pending.
