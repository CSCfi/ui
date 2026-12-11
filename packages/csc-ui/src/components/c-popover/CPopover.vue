<template>
  <!-- Anchor wrapper: a shadow-DOM box around the slotted trigger. CSS anchor
       names are tree-scoped, so the anchor must live in the same shadow root
       as the panel — we cannot anchor to the light-DOM trigger directly.
       The wrapper carries `anchor-name`; the panel references it. -->
  <span
    ref="anchorRef"
    :class="ui.trigger()"
    part="trigger"
    style="anchor-name: --c-popover-anchor"
  >
    <slot name="trigger" />
  </span>

  <!-- Manual popover in the top layer: never clipped by overflow, no teleport,
       no z-index war. Manual, not auto: auto popovers across separate shadow
       roots dismiss each other (ADR-0008), so light-dismiss is hand-rolled —
       coordinated across nested popovers by the shared popover chain
       (ADR-0038). Positioned with CSS anchor positioning. -->
  <div
    ref="panelRef"
    :aria-label="panelLabel || undefined"
    :class="ui.panel()"
    :style="panelStyle"
    part="panel"
    popover="manual"
    role="dialog"
    @toggle="onToggle"
  >
    <div v-if="heading" :class="ui.heading()" part="heading">{{ heading }}</div>

    <slot />
  </div>
</template>

<script lang="ts">
/**
 * Preferred placement of the panel relative to its trigger: the side, and
 * `-start`/`-end` to align their edges on the cross axis.
 */
export type CPopoverPosition =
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

interface CPopoverProps {
  /** Distance from the trigger to the panel, in pixels. Defaults to `0`. */
  distance?: number;

  /**
   * Heading rendered at the top of the panel, doubling as its accessible
   * name. Without it, set `aria-label` on the host. Named `heading`, not
   * `title`: a `title` attribute on the host would trigger the browser's
   * native tooltip and collides with `HTMLElement.title`.
   * @freeform
   */
  heading?: string;

  /** Whether the popover is open. Two-way: emits `change:open`. */
  open?: boolean;

  /** Preferred placement of the panel relative to the trigger. */
  position?: CPopoverPosition;

  /**
   * Designated trigger: an element elsewhere in the document that opens the
   * popover — its document ID, or the element itself. The same trigger
   * concept as the `trigger` slot, supplied by reference: the popover wires
   * click-to-toggle, ARIA and focus return onto it and anchors the panel to
   * it. When both routes are supplied, this prop wins over the slot.
   */
  trigger?: HTMLElement | string;
}
</script>

<script setup lang="ts">
/**
 * @slot trigger - The element that opens the popover (e.g. a c-button)
 * @slot default - The popover's content; may contain interactive elements
 *
 * @csspart trigger - The inline wrapper around the slotted trigger, serving as the panel's anchor
 * @csspart panel - The floating popover surface positioned against the trigger
 * @csspart heading - The heading rendered from the `heading` prop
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

import type { Detach } from '../../shared/lightDismiss';

import { coerceBoolean } from '../../shared/coerceBoolean';
import {
  isDisabledTrigger,
  watchDisabling,
} from '../../shared/disabledTrigger';
import { deepActiveElement } from '../../shared/modalStack';
import {
  composedContains,
  enterChain,
  leaveChain,
  type PopoverChainEntry,
} from '../../shared/popoverChain';
import { placementAxis, POSITION_AREA } from '../../shared/positionArea';
import { useDesignatedTrigger } from '../../shared/useDesignatedTrigger';
import {
  flipChain,
  useFallbackPosition,
} from '../../shared/useFallbackPosition';
import { useHostEmit } from '../../shared/useHostEmit';
import { useIdReferences } from '../../shared/useIdReferences';
import { useKeyboardModality } from '../../shared/useKeyboardModality';

/** Events dispatched by `<c-popover>`. */
interface CPopoverEvents {
  /**
   * Fired whenever the popover opens or closes, carrying the new open state.
   * Named `change:open`, not `update:open`: Vue's runtime silently drops
   * `onUpdate:*` listeners on custom elements (`isModelListener`), so a
   * template `@update:open` would never be attached.
   */
  'change:open': boolean;
}

/**
 * A click-opened, non-modal interactive surface anchored to its trigger
 * (the WAI-ARIA non-modal dialog pattern). Unlike `c-tooltip` its content
 * may be interactive; unlike `c-modal` it never traps focus or blocks the
 * page — light dismiss (click outside) and Escape close it (ADR-0033).
 * Focus is not moved on open; it returns to the trigger on close only when
 * it was inside the popover.
 *
 * Styling is in this `tailwind-variants` config; `::part()` is the
 * customization surface. The `<style>` block is the escape hatch for the
 * un-Tailwind-able anchor-positioning fallbacks and the popover open
 * animation.
 */
const popover = tv({
  slots: {
    heading: 'm-0 mb-2 font-semibold text-on-surface',
    panel:
      'fixed [inset:auto] m-0 box-border w-max max-w-sm overflow-visible rounded-csc-md border-0 bg-surface-overlay p-4 text-on-surface shadow-[2px_4px_10px_#00000029] [--_c-tint-ground:var(--c-surface)] [--_c-tint-scale:1]',
    trigger: 'inline-flex w-max max-w-full',
  },
});

const ui = popover();

const props = withDefaults(defineProps<CPopoverProps>(), {
  distance: 0,
  heading: '',
  open: false,
  position: 'bottom',
  trigger: undefined,
});

// Anchor wrapper + panel are two root nodes; opt out of attr fallthrough.
defineOptions({ inheritAttrs: false });

const host = useHost();

// Escape rings the trigger focus returns to; Firefox and Safari would carry a
// mouse focus through the script focus.
const focusOptions = useKeyboardModality(host);

const anchorRef = useTemplateRef<HTMLElement>('anchorRef');

const panelRef = useTemplateRef<HTMLElement>('panelRef');

const isOpen = ref(false);

// Accessible name: the `heading` prop, or `aria-label` mirrored from the
// host — `aria-labelledby` cannot reference slotted (light DOM) content
// across the shadow boundary.
const panelLabel = ref('');

let pendingReturnFocus = false;

const getSlottedTriggerEl = (): HTMLElement | null => {
  const slot = anchorRef.value?.querySelector('slot');

  const assigned = (slot as HTMLSlotElement | null)?.assignedElements?.() ?? [];

  return (assigned[0] as HTMLElement) ?? null;
};

// ---- designated trigger (ADR-0038) -----------------------------------------

let warnedBothRoutes = false;

const warnIfBothRoutes = () => {
  if (warnedBothRoutes) return;

  warnedBothRoutes = true;
  console.warn(
    '<c-popover> received both a slotted trigger and the trigger prop; the prop wins and the slotted element gets no wiring.',
  );
};

const setTriggerWiring = (el: HTMLElement | null, expanded: boolean) => {
  if (!el) return;

  el.setAttribute('aria-haspopup', 'dialog');
  el.setAttribute('aria-expanded', String(expanded));
};

const clearTriggerWiring = (el: HTMLElement | null) => {
  el?.removeAttribute('aria-haspopup');
  el?.removeAttribute('aria-expanded');
};

const designated = useDesignatedTrigger({
  componentName: 'c-popover',
  listeners: { click: () => toggleFromTrigger() },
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

// The gap is applied on the placement's axis (both sides, so it survives the
// position-try flip fallbacks). Unlike c-menu there is no nested panel to
// inherit it, so it is inlined directly instead of published as a custom
// property.
const panelStyle = computed(
  () =>
    `position-anchor:--c-popover-anchor;position-area:${
      POSITION_AREA[props.position] ?? POSITION_AREA.bottom
    };inset:auto;margin-${placementAxis(props.position)}:${Number(props.distance) || 0}px;${fallback.style.value}`,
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
    props.position in POSITION_AREA ? props.position : 'bottom',
  reference: () => designated.element.value ?? anchorRef.value,
  scripted: () => designated.element.value !== null,
});
// ---- open / close ----------------------------------------------------------

const emit = useHostEmit<CPopoverEvents>();

const openPopover = () => {
  // Re-resolve a designated trigger ID (its element may have appeared since).
  if (props.trigger) designated.resolve();

  const p = panelRef.value;

  if (p && typeof p.showPopover === 'function' && !p.matches(':popover-open')) {
    p.showPopover();
    fallback.start();
  }
};

const closePopover = (returnFocus = false) => {
  pendingReturnFocus = returnFocus;

  const p = panelRef.value;

  if (p && typeof p.hidePopover === 'function' && p.matches(':popover-open')) {
    p.hidePopover();
  }
};

const toggle = () => {
  if (isOpen.value) closePopover(false);
  else openPopover();
};

// A disabled trigger opens nothing (CONTEXT.md "Trigger"); `open` set by the
// consumer still does, so only the trigger's own click is gated.
const toggleFromTrigger = () => {
  if (!isDisabledTrigger(getTriggerEl())) toggle();
};

// While open, a trigger that turns disabled closes the popover, handing focus
// back to it as Escape does.
let stopWatchingDisabling: Detach | null = null;

const onDisabling = () => {
  if (isOpen.value && isDisabledTrigger(getTriggerEl())) {
    closePopover(focusIsInside());
  }
};

// ---- popover chain (ADR-0038) ----------------------------------------------

/** This popover's own logical inside: host subtree, panel, designated trigger. */
const insideEls = (): HTMLElement[] =>
  [host, panelRef.value, designated.element.value].filter(
    (el): el is HTMLElement => !!el,
  );

// Focus counts as inside when it sits in the host's light subtree (the
// slotted trigger and body content) or on/in the designated trigger — the
// shadow panel itself renders no focusable elements of its own.
const focusIsInside = (): boolean => {
  const active = deepActiveElement();

  return !!active && insideEls().some((el) => el.contains(active));
};

const chainEntry: PopoverChainEntry = {
  close: () => closePopover(false),
  containsNode: (node) => insideEls().some((el) => composedContains(el, node)),
  containsPath: (path) => insideEls().some((el) => path.includes(el)),
  getAnchorNode: () =>
    designated.element.value ?? getSlottedTriggerEl() ?? host ?? null,
  onEscape: () => closePopover(focusIsInside()),
};

// The panel's native `toggle` event is the single source of truth for state:
// it fires for browser-initiated closes too, so state cannot desync.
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
    panelLabel.value = props.heading || host?.getAttribute('aria-label') || '';

    if (!panelLabel.value && !host?.hasAttribute('aria-labelledby')) {
      console.warn(
        '<c-popover> opened without an accessible name. Set the heading prop, or aria-label or aria-labelledby on the c-popover element.',
      );
    }

    fallback.start();

    // Dismissal (light dismiss, Escape peeling, descendant closing) is owned
    // by the shared popover chain while any popover is open (ADR-0038).
    enterChain(chainEntry);

    stopWatchingDisabling?.();
    stopWatchingDisabling = watchDisabling([getTriggerEl()], onDisabling);
  } else {
    stopWatchingDisabling?.();
    stopWatchingDisabling = null;
    leaveChain(chainEntry);
    fallback.stop();

    if (pendingReturnFocus) getTriggerEl()?.focus(focusOptions());

    pendingReturnFocus = false;
  }
};

// ---- delegated event handlers ----------------------------------------------

const onClick = (event: MouseEvent) => {
  // Prop wins: with a designated trigger the slotted element gets no wiring.
  if (designated.element.value) return;

  if (anchorRef.value && event.composedPath().includes(anchorRef.value)) {
    toggleFromTrigger();
  }
};

// ---- lifecycle -------------------------------------------------------------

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

    if (value) openPopover();
    else closePopover(false);
  },
);

onMounted(() => {
  host?.addEventListener('click', onClick);

  designated.resolve();

  const slot = anchorRef.value?.querySelector('slot');

  slot?.addEventListener('slotchange', onSlotChange);
  onSlotChange();

  if (coerceBoolean(props.open)) {
    requestAnimationFrame(openPopover);
  }
});

onBeforeUnmount(() => {
  host?.removeEventListener('click', onClick);
  stopWatchingDisabling?.();
  leaveChain(chainEntry);
});

// The page's id references on the element reach the element carrying its role.
useIdReferences(() => panelRef.value);
</script>

<!--
  Escape-hatch CSS — constructs utilities cannot express (ADR-0007):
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
  animation: c-popover-fade-in 0.12s ease-out;
}

@keyframes c-popover-fade-in {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
