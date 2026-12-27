import type { Workspace } from "obsidian";
import type { Side, SideSettings } from "./settings";

type Split = Workspace["leftSplit"];

// Obsidian exposes the open/close methods publicly. The element and the width
// used by the native resize handler are the only internal split fields we read.
type DesktopDock = Split & { containerEl: HTMLElement; size?: number };
type Appearance = "closed" | "hover" | "pinned";
export type Pointer = Pick<PointerEvent, "clientX" | "clientY">;
type Intent = { atTrigger: boolean; inside: boolean; canOpen: boolean; blocked: boolean };

const panelClass = "hover-sidebars-panel";
const widthProperty = "--hover-sidebars-width";
const offsetProperty = "--hover-sidebars-offset";
export const popupSelector = ".menu, .suggestion-container, .modal-container, [role='dialog']";

export function desktopDock(split: Split): DesktopDock | null {
  const element = (split as Partial<DesktopDock> | undefined)?.containerEl;
  if (!(element instanceof HTMLElement) || !element.matches(".workspace-split.mod-sidedock")
    || !element.parentElement?.matches(".workspace")
    || typeof split.collapsed !== "boolean" || typeof split.expand !== "function" || typeof split.collapse !== "function") {
    return null;
  }
  return split as DesktopDock;
}

export class Sidebar {
  private readonly element: HTMLElement;
  private readonly workspace: HTMLElement;
  private readonly originalCollapsed: boolean;
  private readonly mutations: MutationObserver;
  private readonly geometry: ResizeObserver;
  private readonly ribbon: HTMLElement | null;
  private physicalSide: Side;
  private ribbonOffset = 0;
  private appearance: Appearance = "closed";
  private atTrigger = false;
  private openTimer?: number;
  private closeTimer?: number;
  private motion?: Animation;
  private closing = false;
  private resize?: { id: number; startX: number; moved: boolean };
  private resizeFrame?: number;

  constructor(
    readonly dock: DesktopDock,
    readonly side: Side,
    private readonly settings: SideSettings,
    private readonly readIntent: (sidebar: Sidebar) => Intent,
    private readonly rememberWidth: (width: number) => void,
  ) {
    this.element = dock.containerEl;
    this.workspace = this.element.parentElement!;
    this.ribbon = this.workspace.querySelector(":scope > .workspace-ribbon.mod-primary, :scope > .workspace-ribbon.mod-left");
    this.physicalSide = side;
    this.originalCollapsed = dock.collapsed;
    this.element.classList.add(panelClass);
    this.setAppearance("closed");
    this.updateGeometry();
    this.updateWidth();
    this.dock.collapse();
    this.mutations = new MutationObserver(() => {
      this.reconcile();
      this.updateWidth();
    });
    this.mutations.observe(this.element, { attributes: true, attributeFilter: ["class", "style"] });
    this.geometry = new ResizeObserver(() => this.updateGeometry());
    this.geometry.observe(this.workspace);
    if (this.ribbon) this.geometry.observe(this.ribbon);
  }

  private updateGeometry(): void {
    const physicalSide = this.element.classList.contains("mod-left-split") ? "left"
      : this.element.classList.contains("mod-right-split") ? "right" : this.side;
    this.physicalSide = physicalSide;
    const bounds = this.workspace.getBoundingClientRect();
    const ribbon = this.ribbon?.getBoundingClientRect();
    const offset = ribbon && ribbon.width > 0 &&
      (physicalSide === "left" ? ribbon.left <= bounds.left + 1 : ribbon.right >= bounds.right - 1)
      ? ribbon.width : 0;
    this.ribbonOffset = offset;
    if (this.element.dataset.hoverSidebarsEdge !== physicalSide) {
      this.element.dataset.hoverSidebarsEdge = physicalSide;
    }
    this.setProperty(offsetProperty, `${offset}px`);
  }

  private updateWidth(): void {
    const size = this.dock.size;
    const nativeWidth = typeof size === "number" && size > 0 ? size : undefined;
    const width = (!this.resize?.moved && this.settings.width) || nativeWidth;
    this.setProperty(widthProperty, width ? `${width}px` : "");
  }

  private setProperty(property: string, value: string): void {
    if (this.element.style.getPropertyValue(property) !== value) {
      this.element.style.setProperty(property, value);
    }
  }

  update(): void {
    this.cancelOpening();
    this.cancelClosing();
    this.updateGeometry();
    this.updateWidth();
    this.refresh(false);
  }

  get atWindowEdge(): Side {
    return this.physicalSide;
  }

  get activationWidth(): number {
    return this.settings.activationWidth;
  }

  get usesEdgeTrigger(): boolean {
    return this.settings.trigger !== "button";
  }

  get usesButtonTrigger(): boolean {
    return this.settings.trigger !== "edge";
  }

  inWorkspace(point: Pointer): boolean {
    const bounds = this.workspace.getBoundingClientRect();
    return point.clientY >= bounds.top && point.clientY < bounds.bottom;
  }

  contains(target: Element | null, point: Pointer | undefined): boolean {
    if (!point || !target) return false;
    if (this.element.contains(target)) return true;
    // The ribbon is the path from the activation edge into the primary overlay.
    if (this.ribbonOffset > 0 && this.ribbon?.contains(target)) return true;
    const margin = this.settings.closeBuffer;
    if (!margin || this.appearance !== "hover") return false;

    const bounds = this.element.getBoundingClientRect();
    if (point.clientY < bounds.top || point.clientY >= bounds.bottom) return false;
    const distance = this.physicalSide === "left" ? point.clientX - bounds.right : bounds.left - point.clientX;
    return distance >= 0 && distance <= margin;
  }

  hasFocusedControl(): boolean {
    const focus = document.activeElement;
    return focus instanceof HTMLElement && this.element.contains(focus) &&
      (focus.matches("input, textarea, select, iframe, [role='textbox'], [role='combobox']") || focus.isContentEditable);
  }

  beginResize(event: PointerEvent): void {
    const { target } = event;
    if (target instanceof HTMLElement && target.parentElement === this.element &&
      target.matches(".workspace-leaf-resize-handle") && typeof this.dock.size === "number") {
      this.cancelClosing();
      this.stopMotion();
      this.resize = { id: event.pointerId, startX: event.clientX, moved: false };
    }
  }

  trackResize(event: PointerEvent): void {
    const resize = this.resize;
    if (!resize || resize.id !== event.pointerId || resize.moved || event.clientX === resize.startX) return;
    resize.moved = true;
    // Obsidian updates the native size after our capture-phase pointer handler.
    this.resizeFrame = window.requestAnimationFrame(() => this.updateWidth());
  }

  finishResize(pointerId?: number): void {
    const resize = this.resize;
    if (!resize || (pointerId !== undefined && pointerId !== resize.id)) return;
    window.cancelAnimationFrame(this.resizeFrame ?? 0);
    this.resize = undefined;
    const width = this.dock.size;
    if (this.settings.width && resize.moved && width && !this.dock.collapsed) {
      this.rememberWidth(width);
    }
    this.updateWidth();
  }

  private reconcile(): void {
    if (this.dock.collapsed && this.appearance !== "closed") {
      this.setAppearance("closed");
      this.cancelClosing();
      this.stopMotion();
    } else if (!this.dock.collapsed && this.appearance === "closed") {
      // A native button, command or view asked Obsidian to open the sidebar.
      this.setAppearance("pinned");
      this.cancelOpening();
    }
  }

  private setAppearance(appearance: Appearance): void {
    this.appearance = appearance;
    this.element.dataset.hoverSidebarsMode = appearance;
  }

  pinPreview(): boolean {
    this.reconcile();
    if (this.appearance !== "hover") return false;
    this.pin();
    return true;
  }

  private pin(): void {
    this.cancelOpening();
    this.cancelClosing();
    this.stopMotion();
    this.setAppearance("pinned");
    this.dock.expand();
  }

  togglePin(): boolean {
    this.reconcile();
    if (this.appearance === "pinned") {
      this.setAppearance("hover");
      this.refresh(false);
      return false;
    }
    this.pin();
    return true;
  }

  refresh(allowOpening: boolean): void {
    this.reconcile();
    const { atTrigger, canOpen, inside, blocked } = this.readIntent(this);
    const enteredTrigger = atTrigger && !this.atTrigger;
    this.atTrigger = atTrigger;
    if (!canOpen) this.cancelOpening();
    if (this.appearance === "closed" && enteredTrigger && allowOpening && canOpen) {
      this.openTimer = window.setTimeout(() => this.open(), this.settings.openDelay);
    }
    if (this.appearance !== "hover" || inside) {
      this.cancelClosing(inside && this.appearance === "hover");
    } else {
      if (blocked && this.closing) this.cancelClosing(true);
      if (this.closeTimer !== undefined || this.closing) return;
      this.closeTimer = window.setTimeout(() => this.close(), this.settings.closeDelay);
    }
  }

  private open(): void {
    this.openTimer = undefined;
    this.reconcile();
    if (this.appearance !== "closed" || !this.readIntent(this).canOpen) return;
    this.setAppearance("hover");
    this.dock.expand();
    this.animate(true);
  }

  private close(): void {
    this.closeTimer = undefined;
    this.reconcile();
    if (!this.canClose()) return;
    const motion = this.animate(false);
    if (motion) {
      this.closing = true;
      motion.onfinish = () => this.collapseIfOutside();
    } else {
      this.collapseIfOutside();
    }
  }

  private collapseIfOutside(): void {
    this.closing = false;
    if (!this.canClose()) {
      this.animate(true);
      return;
    }
    this.stopMotion();
    this.setAppearance("closed");
    this.dock.collapse();
  }

  private canClose(): boolean {
    if (this.appearance !== "hover" || this.dock.collapsed) return false;
    const { inside, blocked } = this.readIntent(this);
    if (blocked && !inside) {
      // A detached Obsidian menu or suggestion can disappear without a pointer event.
      this.closeTimer = window.setTimeout(() => this.close(), 160);
    }
    return !inside && !blocked;
  }

  private animate(opening: boolean): Animation | undefined {
    const duration = this.settings.animation;
    if (!duration || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.stopMotion();
      return;
    }
    const hidden = { opacity: 0, translate: this.physicalSide === "left" ? "-24px 0px" : "24px 0px" };
    const visible = { opacity: 1, translate: "0px 0px" };
    const current = this.motion && getComputedStyle(this.element);
    const from = current
      ? { opacity: Number(current.opacity), translate: current.translate === "none" ? visible.translate : current.translate }
      : opening ? hidden : visible;
    const to = opening ? visible : hidden;
    this.stopMotion();
    const remaining = Math.max(0.25, Math.abs(to.opacity - from.opacity));
    const motion = this.element.animate([from, to], {
      duration: Math.max(1, Math.round(duration * (opening ? 1 : 0.7) * remaining)),
      easing: opening ? "cubic-bezier(0.18, 0.78, 0.24, 1)" : "ease-in",
      fill: opening ? "none" : "forwards",
    });
    this.motion = motion;
    if (opening) motion.onfinish = () => { this.motion = undefined; };
    return motion;
  }

  private stopMotion(): void {
    if (this.motion) {
      this.motion.onfinish = null;
      this.motion.cancel();
      this.motion = undefined;
    }
  }

  private cancelOpening(): void {
    window.clearTimeout(this.openTimer);
    this.openTimer = undefined;
  }

  private cancelClosing(resumeOpening = false): void {
    window.clearTimeout(this.closeTimer);
    this.closeTimer = undefined;
    if (this.closing) {
      this.closing = false;
      if (resumeOpening) this.animate(true);
      else this.stopMotion();
    }
  }

  destroy(): void {
    this.cancelOpening();
    this.cancelClosing();
    this.stopMotion();
    window.cancelAnimationFrame(this.resizeFrame ?? 0);
    this.mutations.disconnect();
    this.geometry.disconnect();

    if (this.element.isConnected && this.dock.collapsed !== this.originalCollapsed) {
      if (this.originalCollapsed) this.dock.collapse();
      else this.dock.expand();
    }
    this.element.classList.remove(panelClass);
    delete this.element.dataset.hoverSidebarsEdge;
    delete this.element.dataset.hoverSidebarsMode;
    this.element.style.removeProperty(widthProperty);
    this.element.style.removeProperty(offsetProperty);
  }
}
