<template>
  <div ref="rootRef" :class="ui.root()" part="root">
    <span v-show="hasIcon" :class="ui.icon()" aria-hidden="true">
      <slot :class="ui.iconSlot()" name="icon" />
    </span>

    <span :class="ui.content()" part="content">
      <slot />
    </span>

    <c-icon
      v-if="isChecked"
      :class="ui.check()"
      :path="mdiCheck"
      :size="18"
      aria-hidden="true"
      part="check"
    />

    <svg
      v-if="hasSubmenu"
      :class="ui.chevron()"
      aria-hidden="true"
      viewBox="0 0 24 24"
    >
      <path :d="mdiChevronRight" />
    </svg>
  </div>

  <!-- Submenu surface: its own manual popover in the top layer, placed
       against this item's root by script. Opened/closed
       on command from the controlling c-menu. Rendered only once a submenu
       has been detected so the empty case carries no popover. -->
  <div
    v-if="hasSubmenu"
    ref="submenuRef"
    :class="ui.submenuPanel()"
    :style="submenuStyle"
    part="submenu-panel"
    popover="manual"
  >
    <div
      ref="submenuListRef"
      :class="ui.submenu()"
      aria-orientation="vertical"
      part="submenu-list"
      role="menu"
    >
      <slot name="submenu" />
    </div>
  </div>
</template>

<script lang="ts">
/**
 * What a menu item is: a plain `command`, or one `radio` choice of several
 * (`role="menuitemradio"`, checked with `checked`).
 */
export type CMenuItemType = 'command' | 'radio';

interface CMenuItemProps {
  /**
   * Whether a `radio` item is the checked choice: it shows a check mark and
   * `aria-checked`. The state is yours: the menu fires `select` as usual and
   * never checks an item itself.
   */
  checked?: boolean;

  /** Marks the action as destructive (renders in the error colour). */
  danger?: boolean;

  /**
   * Disables the item: it still takes keyboard focus, but a click, Enter or
   * Space does nothing — no `click`, no `select`, no submenu.
   */
  disabled?: boolean;

  /**
   * What the item is: a `command` (a plain menu item) or one `radio` choice
   * of several, checked with `checked`.
   */
  type?: CMenuItemType;

  /**
   * Value reported in the menu's `select` event when this item is chosen.
   *
   * @freeform
   */
  value?: string;
}
</script>

<script setup lang="ts">
/**
 * @slot default - The item's content: label text plus optional icons or shortcut hint
 * @slot icon - A leading icon, such as a `c-icon`, before the content
 * @slot submenu - c-menu-item components for the nested submenu
 *
 * @csspart root - The item row containing the content and the submenu chevron
 * @csspart content - The flex wrapper around the default-slot content
 * @csspart check - The check mark shown while a `radio` item is checked
 * @csspart submenu-panel - The floating popover holding the submenu
 * @csspart submenu-list - The submenu list surface inside the popover
 */
import { mdiCheck, mdiChevronRight } from '@mdi/js';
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

import type { Placement } from '../../shared/positionArea';

import { coerceBoolean } from '../../shared/coerceBoolean';
import { applyPeekCap } from '../../shared/peekCap';
import { useFallbackPosition } from '../../shared/useFallbackPosition';
import { useHasSlot } from '../../shared/useHasSlot';

/**
 * A single command in a `c-menu`. Mostly presentational: it renders its row
 * (the `root` part, `role="menuitem"` set on the host by this component), the
 * default-slot content wrapped in a `flex items-center gap-2` box for icons +
 * label, and — when its `submenu` slot is populated — a chevron and a nested
 * submenu popover.
 *
 * The owning `c-menu` is the sole keyboard/focus controller (see CMenu.vue):
 * `provide/inject` does not cross `defineCustomElement` boundaries, so the
 * menu drives this item through the DOM (delegated events, roving `tabindex`)
 * and through the `_openSubmenu`/`_closeSubmenu`/`_isSubmenuOpen` methods
 * exposed below (internal: `_`-prefixed, so not in the manifest). The item is
 * button-like: the menu turns Enter and Space into the item's own `click`,
 * and a disabled item swallows every `click` before a listener — the page's
 * or the menu's — hears it (ADR-0089).
 *
 * Styling is in this `tailwind-variants` config; `::part()` is the
 * customization surface. The `<style>` block is the
 * escape hatch: the host must be a focusable box (`:host{display:block}`,
 * focusable because the controller calls `host.focus()`), and the active-row
 * highlight keys off `:host([data-active])` — a contextual host selector that
 * cannot be a utility, driven by the `data-active` attribute the controller
 * toggles.
 */
const item = tv({
  compoundVariants: [
    // A disabled item always reads as disabled, even when also marked danger:
    // re-assert the neutral disabled colour over the danger red.
    {
      class: {
        root: 'text-on-surface-muted hover:text-on-surface-muted',
      },
      danger: true,
      disabled: true,
    },
  ],
  defaultVariants: { danger: false, disabled: false },
  slots: {
    // Trailing indicator for the active (selected) item; `text-primary` matches
    // the accent check in the design, and the danger variant re-tones it below.
    check: 'shrink-0 text-primary',
    chevron: '-mr-1 size-4.5 shrink-0 fill-current',
    // `flex-1` so the content box fills the row width — this lets consumers
    // right-align trailing content placed in the default slot (e.g. an icon or
    // shortcut hint) with `ml-auto` / `justify-between`, instead of it sticking
    // to the label.
    content: 'flex min-w-0 flex-1 items-center gap-2',
    // Leading icon from the `icon` slot; follows the row colour (hover,
    // keyboard highlight, danger, disabled) via currentColor.
    // 18px, as the check and chevron, for a slotted icon that sets none: a
    // `c-icon` without `size` (c-icon's SIZE HOOKS), or a plain `<svg>` or
    // `<img>`. A `c-icon` with its own `size` keeps it.
    icon: 'flex shrink-0 items-center fill-current text-current [--_c-icon-default-size:18px]',
    iconSlot:
      '[&::slotted(img)]:size-(--_c-icon-default-size) [&::slotted(svg)]:size-(--_c-icon-default-size)',
    root: 'flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-csc-sm px-3 text-sm whitespace-nowrap text-on-surface outline-none select-none hover:bg-primary-subtle hover:text-on-primary-subtle hover:ring-1 hover:ring-primary',
    // `max-w-[calc(100vw-8px)]`: on a phone the panel may end up spanning
    // the viewport (the below/above fallbacks); it never grows past it.
    submenu:
      'm-0 max-h-[80vh] w-max max-w-[calc(100vw-8px)] min-w-45 scrollbar-hidden list-none overflow-y-auto rounded-csc-sm bg-surface-overlay p-1 shadow-[2px_4px_10px_#00000029] outline-none',
    // Placed by `useFallbackPosition`, which writes its position and margin.
    submenuPanel:
      'fixed [inset:auto] m-0 overflow-visible border-0 bg-transparent p-0',
  },
  variants: {
    // Destructive action. The label is text on the menu's overlay surface at
    // rest and on the `error-subtle` tint when hovered, so it inks with that
    // tint's paired `on-error-subtle`: `error` itself read 4.0:1 on the dark
    // overlay and 3.7:1 on the tint. The keyboard-active (`[data-active]`) red
    // state lives in the escape-hatch <style> since it must target the host
    // attribute.
    danger: {
      true: {
        check: 'text-on-error-subtle',
        root: 'text-on-error-subtle hover:bg-error-subtle hover:text-on-error-subtle hover:ring-error',
      },
    },
    disabled: {
      true: {
        root: 'pointer-events-none cursor-default text-on-surface-muted opacity-60 hover:bg-transparent hover:text-on-surface-muted',
      },
    },
  },
});

const props = withDefaults(defineProps<CMenuItemProps>(), {
  checked: false,
  danger: false,
  disabled: false,
  type: 'command',
  value: undefined,
});

// Two root nodes (row + submenu popover) — opt out of attribute fallthrough.
defineOptions({ inheritAttrs: false });

const host = useHost();

const rootRef = useTemplateRef<HTMLElement>('rootRef');

const submenuRef = useTemplateRef<HTMLElement>('submenuRef');

const submenuListRef = useTemplateRef<HTMLElement>('submenuListRef');

const isDisabled = computed(() => coerceBoolean(props.disabled));

const isDanger = computed(() => coerceBoolean(props.danger));

// A `radio` item is a choice with a checked state; a command has none.
const isCheckable = computed(() => props.type === 'radio');

const isChecked = computed(
  () => isCheckable.value && coerceBoolean(props.checked),
);

const hasIcon = useHasSlot(rootRef, 'icon');

const ui = computed(() =>
  item({ danger: isDanger.value, disabled: isDisabled.value }),
);

// Floating UI places the submenu in every browser (ADR-0056, amended
// 2026-11-02): it sits inside the menu's own top-layer panel, and Safari's
// native anchor positioning left it behind by the scroll distance once the
// page scrolled. It is pinned to the right of its row; when there is no room
// there it flips to the left, then the other way on the block axis — and on
// a phone, where a menu spans most of the viewport and neither side has
// room, it drops below (or above) its row instead, from the row's own edge,
// so it is always on screen.
const SUBMENU_FALLBACKS: Placement[] = [
  'left-start',
  'right-end',
  'left-end',
  'bottom-start',
  'bottom-end',
  'top-start',
  'top-end',
];

const menuDistance = (): number =>
  submenuRef.value
    ? parseFloat(
        getComputedStyle(submenuRef.value).getPropertyValue(
          '--_c-menu-distance',
        ),
      ) || 0
    : 0;

// The row sits inside the parent surface's 4px padding, so beside it the
// constant 4px only reaches the parent panel's edge (surfaces touch). The
// visible gap on top of that is the owning menu's `distance` prop, inherited
// as `--_c-menu-distance` so trigger→panel and panel→submenu gaps stay
// identical; the menu's scheduled close delay makes it safe to cross with the
// pointer. Below or above the row the gap is the distance alone.
const fallback = useFallbackPosition({
  fallbacks: () => SUBMENU_FALLBACKS,
  floating: submenuRef,
  gap: (side) =>
    side === 'left' || side === 'right' ? 4 + menuDistance() : menuDistance(),
  placement: () => 'right-start',
  reference: () => rootRef.value,
  scripted: true,
});

const submenuStyle = fallback.style;

// Whether a populated `submenu` slot exists. Detected by querying this host's
// own light-DOM children for `slot="submenu"` (not via the shadow `<slot>`),
// so detection does not depend on the popover being rendered first.
const slotCount = ref(0);

const hasSubmenu = computed(() => slotCount.value > 0);

let observer: MutationObserver | null = null;

const refreshSubmenu = () => {
  slotCount.value =
    host?.querySelectorAll(':scope > [slot="submenu"]').length ?? 0;

  if (submenuRef.value?.matches(':popover-open')) applySubmenuCap();
};

// ---- peek cap (ADR-0043) -------------------------------------------------

// The submenu list hides its scrollbar like the root menu's, so when it
// overflows it must end on a half-visible item — the peek — measured from
// this item's own `slot="submenu"` item children against the stylesheet
// ceiling (`max-h-[80vh]`).
const applySubmenuCap = () => {
  const list = submenuListRef.value;

  if (!list || !host) return;

  applyPeekCap(list, {
    rows: Array.from(
      host.querySelectorAll<HTMLElement>(
        ':scope > c-menu-item[slot="submenu"]',
      ),
    ),
  });
};

// ---- exposed imperative API (called by the controlling c-menu) ----------

const _isSubmenuOpen = (): boolean =>
  submenuRef.value?.matches(':popover-open') ?? false;

const _openSubmenu = () => {
  const panel = submenuRef.value;

  if (!panel) return;

  if (!panel.matches(':popover-open')) {
    try {
      panel.showPopover();
    } catch {
      // `InvalidStateError` while the panel is still leaving the top layer:
      // the controller reads `_isSubmenuOpen()` and does not record an open.
      return;
    }
  }

  requestAnimationFrame(applySubmenuCap);

  host?.setAttribute('aria-expanded', 'true');
  fallback.start();
};

const _closeSubmenu = () => {
  const panel = submenuRef.value;

  if (panel?.matches(':popover-open')) panel.hidePopover();

  fallback.stop();

  if (host?.hasAttribute('aria-haspopup')) {
    host.setAttribute('aria-expanded', 'false');
  }
};

defineExpose({ _closeSubmenu, _isSubmenuOpen, _openSubmenu });

// ---- disabled: no click ---------------------------------------------------

// A disabled item delivers no `click` (ADR-0089). The listener is capture
// phase on the host: at the target, capture listeners run before a page's
// `@click` on the item, and a click on slotted content passes the host on the
// way in. The c-menu's delegated handler never hears it either. As on
// c-button's slotted button (`adopt()`).
const onClickCapture = (event: MouseEvent) => {
  if (!isDisabled.value) return;

  event.preventDefault();
  event.stopImmediatePropagation();
};

// ---- host ARIA / role wiring --------------------------------------------

watch(isDisabled, (disabled) => {
  if (disabled) host?.setAttribute('aria-disabled', 'true');
  else host?.removeAttribute('aria-disabled');
});

// Reflected so the escape-hatch active-row rule can pick out danger items
// (`:host([data-active][data-danger])`), which Tailwind cannot target.
watch(isDanger, (danger) => {
  if (danger) host?.setAttribute('data-danger', '');
  else host?.removeAttribute('data-danger');
});

// A checkable item is a menuitemradio (a choice with a checked state — the
// value events stay on the owning menu's `select`); a plain item stays a
// menuitem and must not carry aria-checked.
const applyCheckableState = () => {
  host?.setAttribute('role', isCheckable.value ? 'menuitemradio' : 'menuitem');

  if (isCheckable.value) {
    host?.setAttribute('aria-checked', String(isChecked.value));
  } else {
    host?.removeAttribute('aria-checked');
  }
};

watch([isCheckable, isChecked], applyCheckableState);

watch(hasSubmenu, (has) => {
  if (has) {
    host?.setAttribute('aria-haspopup', 'menu');
    host?.setAttribute('aria-expanded', 'false');
  } else {
    host?.removeAttribute('aria-haspopup');
    host?.removeAttribute('aria-expanded');
  }
});

onMounted(() => {
  if (!host) return;

  applyCheckableState();

  if (!host.hasAttribute('tabindex')) host.tabIndex = -1;

  host.addEventListener('click', onClickCapture, true);

  if (isDisabled.value) host.setAttribute('aria-disabled', 'true');

  if (isDanger.value) host.setAttribute('data-danger', '');

  refreshSubmenu();

  if (hasSubmenu.value) {
    host.setAttribute('aria-haspopup', 'menu');
    host.setAttribute('aria-expanded', 'false');
  }

  // Submenu items are added/removed as light-DOM children; keep in sync.
  observer = new MutationObserver(refreshSubmenu);
  observer.observe(host, { childList: true });
});

onBeforeUnmount(() => {
  host?.removeEventListener('click', onClickCapture, true);
  observer?.disconnect();
});
</script>

<!--
  Escape-hatch CSS — constructs utilities cannot express:
   - `:host{display:block}` makes the host a focusable box (the controller
     calls `host.focus()` for roving-tabindex navigation) and overrides the
     global `:host{display:contents}`.
   - `:host([data-active]) [part="root"]` is the keyboard-highlight, driven by
     the `data-active` attribute the controlling c-menu toggles — a contextual
     host selector, not a utility. The danger variant of that highlight keys off
     the additionally-reflected `data-danger` attribute. A disabled item takes
     keyboard focus too (ADR-0089): it shows the neutral highlight under the
     disabled variant's opacity, never the danger one, as a disabled item
     always reads as disabled. Tokens only.
-->
<style>
:host {
  display: block;
}

:host(:focus) {
  outline: none;
}

:host([data-active]) [part='root'] {
  background-color: var(--c-primary-subtle);
  box-shadow: inset 0 0 0 1px var(--c-primary);
  color: var(--c-on-primary-subtle);
}

:host([data-active][data-danger]:not([aria-disabled])) [part='root'] {
  background-color: var(--c-error-subtle);
  box-shadow: inset 0 0 0 1px var(--c-error);
  color: var(--c-on-error-subtle);
}
</style>
