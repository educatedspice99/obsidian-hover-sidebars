import { Notice, Platform, Plugin } from "obsidian";
import { desktopDock, popupSelector, Sidebar, type Pointer } from "./sidebar";
import { HoverSettingsTab, normalizeSettings, settingsVersion, sides, type HoverSettings, type Side, type SideSettings } from "./settings";

const openingExclusions = ".sidebar-toggle-button, .titlebar-button-container, .titlebar, .view-header, " + popupSelector;
type NativeToggleElements = Partial<Record<`${Side}SidebarToggleButtonEl`, HTMLElement>>;

export default class HoverSidebars extends Plugin {
  private settings!: HoverSettings;
  private readonly sidebars = new Map<Side, Sidebar>();
  private point?: Pointer;
  private pressed = false;
  private dragging = false;
  private dragTimer?: number;
  private ready = false;
  private unloaded = false;
  private saveQueue = Promise.resolve();

  async onload(): Promise<void> {
    if (!Platform.isDesktopApp) return;
    this.settings = normalizeSettings(await this.loadData());
    this.addSettingTab(new HoverSettingsTab(this.app, this, this.settings, this.setHoverEnabled, this.updateSettings));
    for (const side of sides) {
      this.addCommand({
        id: `toggle-pin-${side}`,
        name: `Pin or unpin ${side} sidebar`,
        checkCallback: checking => {
          const sidebar = this.sidebars.get(side);
          if (!sidebar) return false;
          if (!checking) new Notice(`${side === "left" ? "Left" : "Right"} sidebar ${sidebar.togglePin() ? "pinned" : "unpinned"}.`);
          return true;
        },
      });
    }
    this.app.workspace.onLayoutReady(() => {
      if (this.unloaded) return;
      this.ready = true;
      this.syncSidebars();
      this.registerEvent(this.app.workspace.on("layout-change", () => this.syncSidebars()));
      this.registerEvent(this.app.workspace.on("quit", tasks => {
        this.releaseSidebars();
        tasks.add(async () => {
          await this.app.workspace.requestSaveLayout.run();
          await this.saveQueue;
        });
      }));
      this.registerInput();
    });
  }

  onunload(): void {
    this.unloaded = true;
    this.releaseSidebars();
  }

  private releaseSidebars(): void {
    this.ready = false;
    window.clearTimeout(this.dragTimer);
    for (const sidebar of this.sidebars.values()) sidebar.destroy();
    this.sidebars.clear();
  }

  private updateSettings = (side: Side, changes: Partial<SideSettings>): Promise<void> => {
    Object.assign(this.settings[side], changes);
    this.syncSidebars();
    this.sidebars.get(side)?.update();
    return this.saveSettings();
  };

  private setHoverEnabled = (enabled: boolean): Promise<void> => {
    this.settings.enabled = enabled;
    this.syncSidebars();
    return this.saveSettings();
  };

  private saveSettings(): Promise<void> {
    const snapshot = { settingsVersion, ...structuredClone(this.settings) };
    this.saveQueue = this.saveQueue.then(() => this.saveData(snapshot)).catch((error: unknown) => {
      console.error("Hover Sidebars could not save its settings.", error);
      new Notice("Hover Sidebars could not save its settings.");
    });
    return this.saveQueue;
  }

  private syncSidebars(): void {
    if (!this.ready || this.unloaded) return;
    const { workspace } = this.app;
    for (const side of sides) {
      const dock = this.settings.enabled && this.settings[side].enabled
        ? desktopDock(side === "left" ? workspace.leftSplit : workspace.rightSplit)
        : null;
      const current = this.sidebars.get(side);
      if (current && current.dock === dock) continue;
      // Remove the old controller before manipulating the native layout.
      this.sidebars.delete(side);
      current?.destroy();
      if (dock) {
        const sidebar = new Sidebar(dock, side, this.settings[side], panel => this.readIntent(panel),
          width => void this.updateSettings(side, { width: Math.round(width) }));
        this.sidebars.set(side, sidebar);
        sidebar.refresh(false);
      }
    }
  }

  private readIntent(sidebar: Sidebar) {
    const point = this.point;
    const target = point ? document.elementFromPoint(point.clientX, point.clientY) : null;
    const side = sidebar.atWindowEdge;
    const distance = point && (side === "left" ? point.clientX : window.innerWidth - point.clientX);
    const atEdge = sidebar.usesEdgeTrigger && distance !== undefined && distance >= 0 && distance <= sidebar.activationWidth &&
      Boolean(target && point && sidebar.inWorkspace(point) && !target.closest(openingExclusions));
    const atTrigger = atEdge || (sidebar.usesButtonTrigger && this.isSidebarToggle(sidebar, target));
    const hasPopup = [...document.querySelectorAll(popupSelector)].some(popup => popup.getClientRects().length > 0);
    const interacting = this.pressed || this.dragging || document.body.classList.contains("is-grabbing");
    const canOpen = atTrigger && !interacting && !hasPopup && document.hasFocus();
    return {
      atTrigger,
      canOpen,
      inside: atTrigger || sidebar.contains(target, point),
      blocked: interacting || hasPopup || sidebar.hasFocusedControl(),
    };
  }

  private isSidebarToggle(sidebar: Sidebar, target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    const workspace = this.app.workspace;
    const button = (workspace as typeof workspace & NativeToggleElements)[`${sidebar.side}SidebarToggleButtonEl`];
    if (button instanceof HTMLElement) return button.contains(target);
    const wrapper = target.closest(`.sidebar-toggle-button.mod-${sidebar.atWindowEdge}`);
    return Boolean(wrapper && workspace.containerEl.contains(wrapper));
  }

  private refresh(allowOpening = false): void {
    for (const sidebar of this.sidebars.values()) sidebar.refresh(allowOpening);
  }

  private registerInput(): void {
    const capture = { capture: true, passive: true };
    const endDrag = () => {
      window.clearTimeout(this.dragTimer);
      this.dragging = false;
    };
    const leaveWindow = () => {
      this.point = undefined;
      this.refresh();
    };
    this.registerDomEvent(document, "click", event => {
      for (const sidebar of this.sidebars.values()) {
        if (!this.isSidebarToggle(sidebar, event.target) || !sidebar.pinPreview()) continue;
        // The dock is already expanded. The native toggle would close the preview.
        event.preventDefault();
        event.stopImmediatePropagation();
        break;
      }
    }, { capture: true });
    this.registerDomEvent(document, "pointerover", event => {
      if (event.pointerType === "touch" || this.sidebars.size === 0) return;
      this.point = event;
      this.pressed = event.buttons !== 0;
      this.refresh(true);
    }, capture);
    this.registerDomEvent(document, "pointermove", event => {
      if (event.pointerType === "touch" || this.sidebars.size === 0) return;
      this.point = event;
      this.pressed = event.buttons !== 0;
      for (const sidebar of this.sidebars.values()) sidebar.trackResize(event);
      this.refresh(true);
    }, capture);
    this.registerDomEvent(document, "pointerdown", event => {
      this.point = event.pointerType === "touch" ? undefined : event;
      this.pressed = true;
      if (event.button === 0) {
        for (const sidebar of this.sidebars.values()) sidebar.beginResize(event);
      }
      this.refresh();
    }, capture);
    const releasePointer = (event: PointerEvent) => {
      this.point = event.type === "pointercancel" || event.pointerType === "touch" ? undefined : event;
      this.pressed = event.buttons !== 0 && event.type !== "pointercancel";
      for (const sidebar of this.sidebars.values()) sidebar.finishResize(event.pointerId);
      this.refresh();
    };
    this.registerDomEvent(window, "pointerup", releasePointer, capture);
    this.registerDomEvent(window, "pointercancel", releasePointer, capture);
    this.registerDomEvent(document, "pointerout", event => {
      if (event.relatedTarget === null) leaveWindow();
    }, capture);
    this.registerDomEvent(window, "blur", () => {
      endDrag();
      this.pressed = false;
      for (const sidebar of this.sidebars.values()) sidebar.finishResize();
      leaveWindow();
    });
    this.registerDomEvent(document, "dragstart", () => {
      this.dragging = true;
      this.refresh();
    }, capture);
    this.registerDomEvent(document, "dragover", event => {
      this.point = event;
      this.dragging = true;
      // External drags may leave the window without delivering dragend.
      window.clearTimeout(this.dragTimer);
      this.dragTimer = window.setTimeout(() => {
        endDrag();
        this.pressed = false;
        this.refresh();
      }, 750);
      this.refresh();
    }, capture);
    const finishDrag = (event: DragEvent) => {
      endDrag();
      this.pressed = false;
      this.point = event;
      this.refresh();
    };
    this.registerDomEvent(document, "drop", finishDrag, capture);
    this.registerDomEvent(document, "dragend", finishDrag, capture);
    this.registerDomEvent(document, "focusin", () => this.refresh(), capture);
    this.registerDomEvent(document, "focusout", () => queueMicrotask(() => this.refresh()), capture);
  }
}
