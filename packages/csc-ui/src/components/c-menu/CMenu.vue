<template>
  <!-- Anchor wrapper: a shadow-DOM box around the slotted trigger. CSS anchor
       names are tree-scoped, so the anchor must live in the same shadow root
       as the panel — we cannot anchor to the light-DOM trigger directly.
The wrapper carries `anchor-name`; the panel references it. -->
  <span
    ref="anchorRef"
    :class="ui.trigger()"
    part="trigger"
    style="anchor-name: --c-menu-anchor"
  >
    <slot name="trigger" />
  </span>

  <!-- Manual popover in the top layer: never clipped by overflow, no teleport,
       no z-index war. Light-dismiss + submenu coordination are handled by this
       controller (manual, not auto, so cross-shadow submenu popovers don't
       auto-close the root). Positioned with CSS anchor positioning. -->
  <div
    ref="panelRef"
    :class="ui.panel()"
    :style="panelStyle"
    part="panel"
    popover="manual"
    @toggle="onToggle"
  >
    <div
      ref="listRef"
      :class="ui.list()"
      aria-orientation="vertical"
      part="list"
      role="menu"
      tabindex="-1"
    >
      <slot />
    </div>
  </div>
</template>

<script lang="ts">
/**
 * Preferred placement of the menu panel relative to its trigger: the side, and
 * `-start`/`-end` to align their edges on the cross axis.
 */
export type CMenuPosition =
  | 'bottom-end'
  | 'bottom-start'
  | 'bottom'
  | 'left-end'
  | 'left-start'
  | 'left'
  | 'right-end'
  | 'right-start'
  | 'right'
  | 'top-end'
  | 'top-start'
  | 'top';

interface CMenuProps {
  /** Distance from the trigger to the panel, in pixels. Defaults to `0`. */
  distance?: number;

  /** Whether the menu is open. Two-way: emits `change:open`. */
  open?: boolean;

  /** Preferred placement of the panel relative to the trigger. */
  position?: CMenuPosition;

  /**
   * Designated trigger: an element elsewhere in the document that opens the
   * menu — its document ID, or the element itself. The same trigger concept
   * as the `trigger` slot, supplied by reference: the menu wires
   * click-to-toggle, arrow-key opening, ARIA and focus return onto it and
   * anchors the panel to it. When both routes are supplied, this prop wins
   * over the slot.
   */
  trigger?: HTMLElement | string;
}
</script>

<script setup lang="ts">
/**
 * @slot default - The menu's content: `c-menu-item`, `c-menu-label` and `c-divider` elements
 * @slot trigger - The trigger: the element that opens the menu, e.g. a `c-button`
 *
 * @csspart trigger - The inline wrapper around the slotted trigger, serving as the panel's anchor
 * @csspart panel - The floating popover positioned against the trigger
 * @csspart list - The menu list surface inside the panel
 *
 * @subcomponents c-menu-item, c-menu-label
 */
import { tv } from 'tailwind-variants';
import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  useHost,
  useTemplateRef,
  watch,
} from 'vue';

import { coerceBoolean } from '../../shared/coerceBoolean';
import {
  isDisabledTrigger,
  watchDisabling,
} from '../../shared/disabledTrigger';
import { attachLightDismiss, type Detach } from '../../shared/lightDismiss';
import { applyPeekCap } from '../../shared/peekCap';
import { placementAxis, POSITION_AREA } from '../../shared/positionArea';
import { useDesignatedTrigger } from '../../shared/useDesignatedTrigger';
import {
  flipChain,
  useFallbackPosition,
} from '../../shared/useFallbackPosition';
import { useHostEmit } from '../../shared/useHostEmit';
import { useKeyboardModality } from '../../shared/useKeyboardModality';

/** Events dispatched by `<c-menu>`. */
interface CMenuEvents {
  /**
   * Fired whenever the menu opens or closes, carrying the new open state.
   * Named `change:open`, not `update:open`: Vue's runtime silently drops
   * `onUpdate:*` listeners on custom elements (`isModelListener`), so a
   * template `@update:open` would never be attached.
   */
  'change:open': boolean;

  /**
   * Fired when a leaf menu item is selected, carrying the item's `value`;
   * bubbles out of the menu so a single listener can handle the whole tree.
   */
  select: { value: string | undefined };
}

/**
 * Declarative, slot-based command menu (the WAI-ARIA menu-button pattern).
 * A trigger goes in the `trigger` slot; `c-menu-item` / `c-menu-label` /
 * `c-divider` go in the default slot. Selecting a leaf item emits a bubbling
 * `select` CustomEvent `{ value }` and closes the menu.
 *
 * `c-menu` is the SOLE controller for the whole menu tree. `provide/inject`
 * does not cross `defineCustomElement` boundaries, so coordination is via the
 * DOM: every interactive part (the slotted trigger, the light-DOM items, and
 * each submenu popover in a descendant item's shadow root) sits inside this
 * host's flattened subtree, so delegated `click`/`keydown`/`pointerover`
 * listeners on the host see them all, and `composedPath().includes(host)`
 * cleanly separates inside from outside for light-dismiss. Submenus are opened
 * and closed by calling the `_openSubmenu`/`_closeSubmenu` methods that
 * `c-menu-item` exposes.
 *
 * Styling is in this `tailwind-variants` config; `::part()` is the
 * customization surface. The `<style>` block is the escape
 * hatch for the un-Tailwind-able anchor-positioning fallbacks and the
 * popover open animation.
 */
const menu = tv({
  slots: {
    list: 'm-0 max-h-[80vh] w-max min-w-[180px] scrollbar-hidden list-none overflow-y-auto rounded-csc-md bg-surface-overlay p-1 text-on-surface shadow-[2px_4px_10px_#00000029] outline-none',
    panel:
      'fixed [inset:auto] m-0 overflow-visible border-0 bg-transparent p-0',
    trigger: 'inline-flex w-max max-w-full',
  },
});

const ui = menu();

const props = withDefaults(defineProps<CMenuProps>(), {
  distance: 0,
  open: false,
  position: 'bottom-start',
  trigger: undefined,
});

// Anchor wrapper + panel are two root nodes; opt out of attr fallthrough.
defineOptions({ inheritAttrs: false });

const host = useHost();

// A pick or Escape from the keyboard rings the trigger focus returns to;
// Firefox and Safari would carry a mouse focus through the script focus.
const focusOptions = useKeyboardModality(host);

const anchorRef = useTemplateRef<HTMLElement>('anchorRef');

const panelRef = useTemplateRef<HTMLElement>('panelRef');

const listRef = useTemplateRef<HTMLElement>('listRef');

const isOpen = ref(false);

const currentItem = ref<HTMLElement | null>(null);

// The trigger→panel gap. Applied on the placement's axis (both sides, so the
// gap survives the position-try flip fallbacks) and published as an inherited
// custom property so every (nested) submenu panel leaves the identical gap
// from its parent — provide/inject cannot cross the custom-element boundary,
// but an inherited property can.
const distancePx = computed(() => `${Number(props.distance) || 0}px`);

const panelStyle = computed(
  () =>
    `position-anchor:--c-menu-anchor;position-area:${
      POSITION_AREA[props.position] ?? POSITION_AREA['bottom-start']
    };inset:auto;margin-${placementAxis(props.position)}:var(--_c-menu-distance,0px);${fallback.style.value}`,
);

// Floating UI places the panel without native anchor positioning (Firefox
// 140 ESR), against a designated trigger (an outer-tree element no anchor
// name reaches, ADR-0038), and from a fixed or sticky box such as a pinned
// toolbar; the chain mirrors the `position-try-fallbacks` rule below
// (ADR-0056).
const fallback = useFallbackPosition({
  fallbacks: flipChain,
  floating: panelRef,
  gap: () => Number(props.distance) || 0,
  placement: () =>
    props.position in POSITION_AREA ? props.position : 'bottom-start',
  reference: () => designated.element.value ?? anchorRef.value,
  scripted: () => designated.element.value !== null,
});
watch(distancePx, (px) => {
  host?.style.setProperty('--_c-menu-distance', px);
});

// Tracks open submenu items (across nested levels) so we can coordinate
// dismissal — the browser does not auto-chain manual popovers across the
// separate shadow roots each c-menu-item owns. The record follows the item's
// own `_isSubmenuOpen()` (the panel's `:popover-open`), never the other way
// round: an open that silently did not happen must not be remembered as one.
const openSubmenus = new Set<HTMLElement>();

const isSubmenuOpen = (item: HTMLElement): boolean =>
  (item as { _isSubmenuOpen?: () => boolean })._isSubmenuOpen?.() ?? false;

const submenuTimers = new Map<HTMLElement, { close?: number; open?: number }>();

const OPEN_DELAY = 120;

const CLOSE_DELAY = 200;

let typeBuffer = '';

let typeTimer: null | number = null;

let pendingOpenFocus: 'first' | 'last' | 'none' = 'first';

let pendingReturnFocus = false;

// ---- DOM helpers --------------------------------------------------------

const isMenuItem = (el: unknown): el is HTMLElement =>
  el instanceof HTMLElement && el.tagName === 'C-MENU-ITEM';

const isSubmenuChild = (el: HTMLElement) =>
  el.getAttribute('slot') === 'submenu';

const isItemDisabled = (el: HTMLElement): boolean => {
  const prop = (el as { disabled?: unknown }).disabled;

  if (typeof prop === 'boolean') return prop;

  return el.hasAttribute('disabled') && el.getAttribute('disabled') !== 'false';
};

const hasSubmenu = (el: HTMLElement): boolean =>
  !!el.querySelector(':scope > [slot="submenu"]');

const getSlottedTriggerEl = (): HTMLElement | null => {
  const slot = anchorRef.value?.querySelector('slot');

  const assigned = (slot as HTMLSlotElement | null)?.assignedElements?.() ?? [];

  return (assigned[0] as HTMLElement) ?? null;
};

// ---- designated trigger (ADR-0038) ----------------------------------------

let warnedBothRoutes = false;

const warnIfBothRoutes = () => {
  if (warnedBothRoutes) return;

  warnedBothRoutes = true;
  console.warn(
    '<c-menu> received both a slotted trigger and the trigger prop; the prop wins and the slotted element gets no wiring.',
  );
};

const setTriggerWiring = (el: HTMLElement | null, expanded: boolean) => {
  if (!el) return;

  el.setAttribute('aria-haspopup', 'menu');
  el.setAttribute('aria-expanded', String(expanded));
};

const clearTriggerWiring = (el: HTMLElement | null) => {
  el?.removeAttribute('aria-haspopup');
  el?.removeAttribute('aria-expanded');
};

// Arrow keys on the designated trigger open the menu, mirroring the slotted
// route's keyboard contract; once open, focus is on the items and the host's
// delegated keydown takes over.
const onDesignatedKeydown = (event: Event) => {
  const { key } = event as KeyboardEvent;

  if (
    !isOpen.value &&
    (key === 'ArrowDown' || key === 'ArrowUp') &&
    !isDisabledTrigger(getTriggerEl())
  ) {
    event.preventDefault();
    openMenu(key === 'ArrowUp' ? 'last' : 'first');
  }
};

const designated = useDesignatedTrigger({
  componentName: 'c-menu',
  listeners: {
    click: () => toggleFromTrigger(),
    keydown: onDesignatedKeydown,
  },
  onElementChange: (el, prev) => {
    clearTriggerWiring(prev);
    setTriggerWiring(el, isOpen.value);

    const slotted = getSlottedTriggerEl();

    if (el && slotted) {
      // Prop wins: the slotted element renders but gets no wiring.
      clearTriggerWiring(slotted);
      warnIfBothRoutes();
    } else if (!el) {
      setTriggerWiring(slotted, isOpen.value);
    }
  },
  source: () => props.trigger,
});

/** The trigger, whichever route supplied it — the prop wins over the slot. */
const getTriggerEl = (): HTMLElement | null =>
  designated.element.value ?? getSlottedTriggerEl();

/** The c-menu-item that owns the submenu `item` belongs to, else null. */
const parentItemOf = (item: HTMLElement): HTMLElement | null => {
  if (!isSubmenuChild(item)) return null;

  let p = item.parentElement;

  // Walk up with a direct tag check (not `!isMenuItem(p)`): negating the
  // `el is HTMLElement` predicate narrows `p` to `never` in the loop body.
  while (p && p !== host && p.tagName !== 'C-MENU-ITEM') p = p.parentElement;

  return isMenuItem(p) ? p : null;
};

/** Navigable items at the same level as `item` (root list or one submenu). */
const getLevelItems = (item: HTMLElement | null): HTMLElement[] => {
  const parent = item ? parentItemOf(item) : null;

  const container: null | ParentNode = parent ?? host;

  if (!container) return [];

  return Array.from(container.children).filter(
    (c): c is HTMLElement =>
      isMenuItem(c) && (parent ? isSubmenuChild(c) : !isSubmenuChild(c)),
  );
};

const getRootItems = (): HTMLElement[] => getLevelItems(null);

// ---- peek cap (ADR-0043) -------------------------------------------------

// The list hides its scrollbar, so an overflowing menu must end on a
// half-visible item — the peek. Measured from the real item rows (labels and
// dividers share the list) against the stylesheet ceiling (`max-h-[80vh]`).
const applyListCap = () => {
  const list = listRef.value;

  if (list) applyPeekCap(list, { rows: getRootItems() });
};

const onListSlotChange = () => {
  if (isOpen.value) applyListCap();
};

const itemFromPath = (path: EventTarget[]): HTMLElement | null => {
  for (const el of path) {
    if (el === host) break;

    if (isMenuItem(el)) return el;
  }

  return null;
};

const itemText = (el: HTMLElement) =>
  (el.textContent ?? '').trim().toLowerCase();

// ---- active item / roving tabindex --------------------------------------

const setActive = (item: HTMLElement) => {
  const prev = currentItem.value;

  if (prev && prev !== item) {
    prev.tabIndex = -1;
    prev.removeAttribute('data-active');
  }

  item.tabIndex = 0;
  item.setAttribute('data-active', '');
  item.focus();
  currentItem.value = item;
};

const clearActive = () => {
  if (currentItem.value) {
    currentItem.value.tabIndex = -1;
    currentItem.value.removeAttribute('data-active');
  }

  currentItem.value = null;
};

// Disabled items are focus stops like any other (ADR-0089): only activation
// skips them.
const move = (dir: -1 | 1) => {
  const items = getLevelItems(currentItem.value);

  if (!items.length) return;

  const idx = currentItem.value ? items.indexOf(currentItem.value) : -1;

  setActive(items[(idx + dir + items.length) % items.length]);
};

const focusEdge = (which: 'first' | 'last') => {
  const items = getLevelItems(currentItem.value);

  if (!items.length) return;

  setActive(which === 'first' ? items[0] : items[items.length - 1]);
};

const typeahead = (char: string) => {
  if (typeTimer !== null) clearTimeout(typeTimer);

  typeBuffer += char.toLowerCase();
  typeTimer = window.setTimeout(() => {
    typeBuffer = '';
    typeTimer = null;
  }, 500);

  const items = getLevelItems(currentItem.value);

  if (!items.length) return;

  const start = currentItem.value ? items.indexOf(currentItem.value) : -1;

  for (let i = 0; i < items.length; i++) {
    const candidate = items[(start + 1 + i) % items.length];

    if (itemText(candidate).startsWith(typeBuffer)) {
      setActive(candidate);

      return;
    }
  }
};

// ---- submenu coordination ------------------------------------------------

const submenuChildren = (item: HTMLElement): HTMLElement[] =>
  Array.from(item.children).filter(
    (c): c is HTMLElement => isMenuItem(c) && isSubmenuChild(c),
  );

const activePath = (item: HTMLElement): HTMLElement[] => {
  const path = [item];

  let p = parentItemOf(item);

  while (p) {
    path.push(p);
    p = parentItemOf(p);
  }

  return path;
};

const timersFor = (item: HTMLElement) => {
  let t = submenuTimers.get(item);

  if (!t) {
    t = {};
    submenuTimers.set(item, t);
  }

  return t;
};

const cancelTimers = (item: HTMLElement) => {
  const t = submenuTimers.get(item);

  if (!t) return;

  if (t.open) clearTimeout(t.open);

  if (t.close) clearTimeout(t.close);

  t.open = t.close = undefined;
};

const doOpenSubmenu = (item: HTMLElement, focusFirst: boolean) => {
  cancelTimers(item);

  // Close any open submenu that is not on this item's ancestor path.
  // oxlint-disable-next-line unicorn/no-useless-spread -- iterate a copy: closing a submenu deletes it from the set
  for (const open of [...openSubmenus]) {
    if (!activePath(item).includes(open)) scheduleCloseSubmenu(open);
  }

  (item as { _openSubmenu?: () => void })._openSubmenu?.();

  if (isSubmenuOpen(item)) openSubmenus.add(item);
  else openSubmenus.delete(item);

  if (focusFirst) {
    requestAnimationFrame(() => {
      const child = submenuChildren(item)[0];

      if (child) setActive(child);
    });
  }
};

const doCloseSubmenu = (item: HTMLElement) => {
  cancelTimers(item);
  (item as { _closeSubmenu?: () => void })._closeSubmenu?.();
  openSubmenus.delete(item);
};

const scheduleOpenSubmenu = (item: HTMLElement) => {
  if (isSubmenuOpen(item)) return;

  const t = timersFor(item);

  if (t.close) {
    clearTimeout(t.close);
    t.close = undefined;
  }

  if (t.open) return;

  t.open = window.setTimeout(() => {
    t.open = undefined;
    doOpenSubmenu(item, false);
  }, OPEN_DELAY);
};

const scheduleCloseSubmenu = (item: HTMLElement) => {
  const t = timersFor(item);

  if (t.close) return;

  t.close = window.setTimeout(() => {
    t.close = undefined;
    doCloseSubmenu(item);
  }, CLOSE_DELAY);
};

const closeAllSubmenus = () => {
  // oxlint-disable-next-line unicorn/no-useless-spread -- iterate a copy: closing a submenu deletes it from the set
  for (const open of [...openSubmenus]) doCloseSubmenu(open);

  openSubmenus.clear();
};

// ---- open / close --------------------------------------------------------

const emit = useHostEmit<CMenuEvents>();

const openMenu = (focus: 'first' | 'last' | 'none' = 'first') => {
  pendingOpenFocus = focus;

  // Re-resolve a designated trigger ID (its element may have appeared since).
  if (props.trigger) designated.resolve();

  const p = panelRef.value;

  if (p && typeof p.showPopover === 'function' && !p.matches(':popover-open')) {
    p.showPopover();
    fallback.start();
  }
};

const closeMenu = (returnFocus = false) => {
  pendingReturnFocus = returnFocus;
  closeAllSubmenus();

  const p = panelRef.value;

  if (p && typeof p.hidePopover === 'function' && p.matches(':popover-open')) {
    p.hidePopover();
  }
};

const toggle = () => (isOpen.value ? closeMenu(false) : openMenu('first'));

// A disabled trigger opens nothing (CONTEXT.md "Trigger"); `open` set by the
// consumer still does, so only the trigger's own click and keys are gated.
const toggleFromTrigger = () => {
  if (!isDisabledTrigger(getTriggerEl())) toggle();
};

// While open, a trigger that turns disabled closes the menu, handing focus
// back to it as Escape does, and an item that turns disabled closes its open
// submenu (and any opened below it), taking back focus from inside it.
let stopWatchingDisabling: Detach | null = null;

const onDisabling = () => {
  if (!isOpen.value) return;

  if (isDisabledTrigger(getTriggerEl())) {
    closeMenu(true);

    return;
  }

  // oxlint-disable-next-line unicorn/no-useless-spread -- iterate a copy: closing a submenu deletes it from the set
  for (const item of [...openSubmenus]) {
    if (!openSubmenus.has(item) || !isItemDisabled(item)) continue;

    const current = currentItem.value;

    const focusWasInside =
      !!current && current !== item && activePath(current).includes(item);

    // oxlint-disable-next-line unicorn/no-useless-spread -- iterate a copy: closing a submenu deletes it from the set
    for (const open of [...openSubmenus]) {
      if (activePath(open).includes(item)) doCloseSubmenu(open);
    }

    if (focusWasInside) setActive(item);
  }
};

const activateLeaf = (item: HTMLElement) => {
  const value =
    (item as { value?: string }).value ??
    item.getAttribute('value') ??
    undefined;

  emit('select', { value }, { bubbles: true, composed: true });
  closeMenu(true);
};

const onToggle = (event: Event) => {
  const nowOpen = (event as ToggleEvent).newState === 'open';

  isOpen.value = nowOpen;
  getTriggerEl()?.setAttribute('aria-expanded', String(nowOpen));

  // `open` follows the panel, as on c-side-navigation, so a later write of
  // the same value is not a no-op.
  const el = host as ({ open?: unknown } & HTMLElement) | null;

  if (el && coerceBoolean(el.open) !== nowOpen) el.open = nowOpen;

  emit('change:open', nowOpen);

  if (nowOpen) {
    fallback.start();
    addDismissListeners();

    stopWatchingDisabling?.();
    stopWatchingDisabling = watchDisabling([host, getTriggerEl()], onDisabling);

    requestAnimationFrame(() => {
      applyListCap();

      if (pendingOpenFocus === 'none') return;

      const items = getRootItems();

      if (!items.length) return;

      setActive(
        pendingOpenFocus === 'last' ? items[items.length - 1] : items[0],
      );
      pendingOpenFocus = 'first';
    });
  } else {
    stopWatchingDisabling?.();
    stopWatchingDisabling = null;
    removeDismissListeners();
    fallback.stop();
    closeAllSubmenus();
    clearActive();

    if (pendingReturnFocus) getTriggerEl()?.focus(focusOptions());

    pendingReturnFocus = false;
  }
};

// ---- delegated event handlers (on host) ----------------------------------

const onClick = (event: MouseEvent) => {
  const path = event.composedPath();

  // Prop wins: with a designated trigger the slotted element gets no wiring.
  if (
    !designated.element.value &&
    anchorRef.value &&
    path.includes(anchorRef.value)
  ) {
    toggleFromTrigger();

    return;
  }

  const item = itemFromPath(path);

  if (!item || isItemDisabled(item)) return;

  setActive(item);

  if (hasSubmenu(item)) {
    // A click on a parent item opens its submenu and moves into it — it
    // never closes one. A toggle read every tap on iOS as "close" whenever
    // anything had the submenu open (or recorded as open) by the time the
    // tap's delayed `click` arrived; a submenu closes from Escape / arrow
    // left, from hovering or tapping another item, or with the menu.
    doOpenSubmenu(item, true);

    return;
  }

  activateLeaf(item);
};

const onKeydown = (event: KeyboardEvent) => {
  const path = event.composedPath();

  const onTrigger =
    !designated.element.value &&
    !!anchorRef.value &&
    path.includes(anchorRef.value);

  if (!isOpen.value) {
    if (
      onTrigger &&
      (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
      !isDisabledTrigger(getTriggerEl())
    ) {
      event.preventDefault();
      openMenu(event.key === 'ArrowUp' ? 'last' : 'first');
    }

    return;
  }

  switch (event.key) {
    case ' ':
    case 'Enter': {
      const it = currentItem.value;

      if (!it) break;

      event.preventDefault();
      // The item's own click, so a consumer's click listener on the item runs
      // for the keyboard too and `onClick` stays the one activation path; a
      // disabled item swallows it.
      it.click();

      break;
    }

    case 'ArrowDown':
      event.preventDefault();
      move(1);

      break;

    case 'ArrowLeft': {
      const parent = currentItem.value ? parentItemOf(currentItem.value) : null;

      if (parent) {
        event.preventDefault();
        doCloseSubmenu(parent);
        setActive(parent);
      }

      break;
    }

    case 'ArrowRight': {
      const it = currentItem.value;

      if (it && hasSubmenu(it) && !isItemDisabled(it)) {
        event.preventDefault();
        doOpenSubmenu(it, true);
      }

      break;
    }

    case 'ArrowUp':
      event.preventDefault();
      move(-1);

      break;

    case 'End':
      event.preventDefault();
      focusEdge('last');

      break;

    case 'Escape': {
      event.preventDefault();

      const parent = currentItem.value ? parentItemOf(currentItem.value) : null;

      if (parent) {
        doCloseSubmenu(parent);
        setActive(parent);
      } else {
        closeMenu(true);
      }

      break;
    }

    case 'Home':
      event.preventDefault();
      focusEdge('first');

      break;

    case 'Tab':
      // Standard menu behaviour: Tab closes and lets focus leave naturally.
      closeMenu(false);

      break;

    default:
      if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        typeahead(event.key);
      }
  }
};

const onPointerOver = (event: PointerEvent) => {
  if (!isOpen.value) return;

  // Only a pointer that can hover hover-opens: mouse and pen. A touch never
  // hovers — on iOS one tap fires `pointerover` and then, after the click
  // delay, `click`; the tap opens a submenu through that click.
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;

  const item = itemFromPath(event.composedPath());

  if (!item || isItemDisabled(item)) return;

  setActive(item);

  const path = activePath(item);

  // oxlint-disable-next-line unicorn/no-useless-spread -- iterate a copy: closing a submenu deletes it from the set
  for (const open of [...openSubmenus]) {
    if (!path.includes(open)) scheduleCloseSubmenu(open);
  }

  for (const p of path) cancelTimers(p);

  if (hasSubmenu(item)) scheduleOpenSubmenu(item);
};

// ---- light-dismiss -------------------------------------------------------
// CONTEXT.md "Light dismiss", ADR-0050: a press and its release both outside
// close the menu; a press alone (the start of every touch scroll) never does.

let detachDismiss: Detach | null = null;

// Everything interactive lives inside the host's flattened subtree — plus
// the designated trigger, which lives elsewhere in the document.
const isInsideMenu = (path: EventTarget[]): boolean => {
  const dt = designated.element.value;

  return (!!host && path.includes(host)) || (!!dt && path.includes(dt));
};

const addDismissListeners = () => {
  detachDismiss?.();
  detachDismiss = attachLightDismiss({
    isInside: isInsideMenu,
    onDismiss: () => {
      if (isOpen.value) closeMenu(false);
    },
  });
};

const removeDismissListeners = () => {
  detachDismiss?.();
  detachDismiss = null;
};

// ---- lifecycle -----------------------------------------------------------

const onSlotChange = () => {
  const el = getSlottedTriggerEl();

  if (!el) return;

  if (designated.element.value) {
    warnIfBothRoutes();

    return;
  }

  setTriggerWiring(el, isOpen.value);
};

// Only a value the panel does not already show acts: `open` written back
// from the toggle handler must not run the open sequence again.
watch(
  () => coerceBoolean(props.open),
  (value) => {
    if (value === panelRef.value?.matches(':popover-open')) return;

    if (value) openMenu('first');
    else closeMenu(false);
  },
);

onMounted(() => {
  if (!host) return;

  host.style.setProperty('--_c-menu-distance', distancePx.value);

  host.addEventListener('click', onClick);
  host.addEventListener('keydown', onKeydown);
  host.addEventListener('pointerover', onPointerOver as EventListener);

  designated.resolve();

  const slot = anchorRef.value?.querySelector('slot');

  slot?.addEventListener('slotchange', onSlotChange);
  onSlotChange();

  listRef.value
    ?.querySelector('slot')
    ?.addEventListener('slotchange', onListSlotChange);

  if (coerceBoolean(props.open)) {
    requestAnimationFrame(() => openMenu('first'));
  }
});

onBeforeUnmount(() => {
  host?.removeEventListener('click', onClick);
  host?.removeEventListener('keydown', onKeydown);
  host?.removeEventListener('pointerover', onPointerOver as EventListener);
  stopWatchingDisabling?.();
  removeDismissListeners();
  listRef.value
    ?.querySelector('slot')
    ?.removeEventListener('slotchange', onListSlotChange);

  if (typeTimer !== null) clearTimeout(typeTimer);

  for (const item of submenuTimers.keys()) cancelTimers(item);
});
</script>

<!--
  Escape-hatch CSS — constructs utilities cannot express:
   - `position-try-fallbacks` on the panel: native flip/shift when the
     preferred placement lacks room (the `position-area` itself is set inline
     from the `position` prop). Un-Tailwind-able at-rule-adjacent syntax.
   - the popover open animation (`@keyframes`).
   - `:host{display:inline-flex}` gives the host a box (the global sheet sets
     `:host{display:contents}`), around the trigger span as its one in-flow
     item. Firefox's Tab, leaving a box-less host, walks the host's own
     children for a box and re-enters the first box-less host it meets: a
     slotted `c-button` or `c-icon-button` trigger, the only content outside
     the hidden panel, so focus stayed on it.
-->
<style>
:host {
  display: inline-flex;
}

[part='panel'] {
  position-try-fallbacks:
    flip-block,
    flip-inline,
    flip-block flip-inline;
}

[part='panel']:popover-open {
  animation: c-menu-fade-in 0.12s ease-out;
}

@keyframes c-menu-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
