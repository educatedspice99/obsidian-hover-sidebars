import { PluginSettingTab, Setting, type App, type Plugin } from "obsidian";

export const sides = ["left", "right"] as const;
export type Side = typeof sides[number];
export const settingsVersion = 1;

export const numbers = {
  activationWidth: { name: "Activation width", detail: "Distance from the window edge in pixels.", min: 1, max: 80, initial: 8 },
  closeBuffer: { name: "Closing margin", detail: "How far the pointer can move past the preview toward the editor before the closing delay starts, in pixels.", min: 0, max: 120, initial: 0 },
  width: { name: "Sidebar width", detail: "Overlay width in pixels. Use 0 to follow Obsidian’s native width.", min: 0, max: 1200, initial: 0 },
  openDelay: { name: "Opening delay", detail: "Time over an opening trigger before revealing the sidebar, in milliseconds.", min: 0, max: 2000, initial: 120 },
  closeDelay: { name: "Closing delay", detail: "Time outside the sidebar before hiding it, in milliseconds.", min: 0, max: 3000, initial: 300 },
  animation: { name: "Animation duration", detail: "Preview entrance duration in milliseconds. Use 0 to disable motion.", min: 0, max: 500, initial: 220 },
};
type NumberKey = keyof typeof numbers;
type HoverTrigger = "both" | "edge" | "button";
export type SideSettings = Record<NumberKey, number> & { enabled: boolean; trigger: HoverTrigger };
export type HoverSettings = Record<Side, SideSettings> & { enabled: boolean };

function normalizeTrigger(value: unknown): HoverTrigger {
  return value === "edge" || value === "button" ? value : "both";
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

export function normalizeSettings(data: unknown): HoverSettings {
  const saved = record(data);
  const legacy = saved.settingsVersion === undefined;
  const loadSide = (side: Side): SideSettings => {
    const values = record(saved[side]);
    const right = side === "right";
    const number = (key: NumberKey): number => {
      const value = values[key];
      const { min, max } = numbers[key];
      const initial = key === "activationWidth" && right ? 24 : numbers[key].initial;
      // Previous betas saved the defaults alongside any settings the user changed.
      if (key === "animation" && legacy && value === 100) return initial;
      if (key === "activationWidth" && right && legacy && typeof values.showEdgeCue !== "boolean" && value === 8) {
        return initial;
      }
      return typeof value === "number" && Number.isFinite(value)
        ? Math.max(min, Math.min(max, Math.round(value)))
        : initial;
    };
    return {
      enabled: typeof values.enabled === "boolean" ? values.enabled : right,
      trigger: normalizeTrigger(values.trigger),
      activationWidth: number("activationWidth"),
      closeBuffer: number("closeBuffer"),
      width: number("width"),
      openDelay: number("openDelay"),
      closeDelay: number("closeDelay"),
      animation: number("animation"),
    };
  };
  return { enabled: typeof saved.enabled === "boolean" ? saved.enabled : true, left: loadSide("left"), right: loadSide("right") };
}

export class HoverSettingsTab extends PluginSettingTab {
  constructor(
    app: App,
    plugin: Plugin,
    private readonly settings: HoverSettings,
    private readonly setHoverEnabled: (enabled: boolean) => Promise<void>,
    private readonly applyChanges: (side: Side, changes: Partial<SideSettings>) => Promise<void>,
  ) {
    super(app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName("Enable sidebar hover")
      .setDesc("Turn hover previews on or off for both sidebars at once.")
      .addToggle(toggle => toggle.setValue(this.settings.enabled).onChange(this.setHoverEnabled));

    for (const side of sides) {
      const settings = this.settings[side];
      new Setting(containerEl).setName(side === "left" ? "Left sidebar" : "Right sidebar").setHeading();
      new Setting(containerEl)
        .setName("Enable hover")
        .setDesc("Allow hover previews for this sidebar.")
        .addToggle(toggle => toggle.setValue(settings.enabled).onChange(
          value => this.applyChanges(side, { enabled: value }),
        ));
      new Setting(containerEl)
        .setName("Opening trigger")
        .setDesc("Choose where to hover to open this sidebar.")
        .addDropdown(dropdown => dropdown
          .addOption("both", "Window edge and sidebar button")
          .addOption("edge", "Window edge only")
          .addOption("button", "Sidebar button only")
          .setValue(settings.trigger)
          .onChange(value => this.applyChanges(side, { trigger: normalizeTrigger(value) })));

      for (const key of Object.keys(numbers) as NumberKey[]) {
        const { name, detail, min, max } = numbers[key];
        new Setting(containerEl).setName(name).setDesc(detail).addText(({ inputEl }) => {
          inputEl.type = "number";
          inputEl.min = String(min);
          inputEl.max = String(max);
          inputEl.step = "1";
          inputEl.value = String(settings[key]);
          inputEl.setAttribute("aria-label", `${side} sidebar ${name.replace(/^Sidebar /, "").toLowerCase()}`);
          inputEl.addEventListener("change", () => {
            const value = inputEl.valueAsNumber;
            const next = Number.isFinite(value)
              ? Math.max(min, Math.min(max, Math.round(value)))
              : settings[key];
            inputEl.value = String(next);
            void this.applyChanges(side, { [key]: next });
          });
        });
      }
    }
  }
}
