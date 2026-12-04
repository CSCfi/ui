<template>
  <div
    :class="ui.backdrop()"
    :style="{ zIndex: String(layerZ - 1) }"
    part="backdrop"
    @click="onBackdropClick"
  />

  <dialog
    ref="dialogRef"
    :aria-label="dialogLabel || undefined"
    :class="ui.root()"
    :style="{ zIndex: String(layerZ) }"
    aria-modal="true"
    class="c-modal"
    part="root"
    tabindex="-1"
    @close="onNativeClose"
  >
    <slot />
  </dialog>
</template>

<script setup lang="ts">
/**
 * @slot default - The modal contents (typically a c-card)
 *
 * @csspart backdrop - The dimming overlay under the dialog; visible only while this modal is the active (topmost) one
 * @csspart root - The native dialog element forming the modal box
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

import {
  closeModal,
  focusInitialElement,
  MODAL_BAND_BASE,
  type ModalStackEntry,
  openModal,
} from '../../shared/modalStack';
import { prefersReducedMotion } from '../../shared/reducedMotion';
import { useIdReferences } from '../../shared/useIdReferences';
import { emitModelChange } from '../../shared/valueEvents';

/** Events dispatched by `<c-modal>`. */
interface CModalEvents {
  /**
   * Fired when the modal dismisses itself — the Escape key, a backdrop click
   * on a `dismissable` modal, or a platform-initiated close (e.g. a slotted
   * `<form method="dialog">`). The detail is the new open state,
   * always `false`.
   */
  change: boolean;

  /**
   * Native bubbling input event dispatched alongside every value change so a
   * plain `v-model` stays in sync. Carries no detail.
   */
  input: void;

  /**
   * Fired alongside `change` with the same detail — the `v-model` contract.
   */
  'update:value': boolean;
}

// The template is a fragment (backdrop + dialog): host attribute fallthrough
// would land on BOTH roots, duplicating e.g. the consumer's aria-label onto
// the backdrop div. The dialog mirrors what it needs explicitly.
defineOptions({ inheritAttrs: false });

/**
 * Styling lives in this `tailwind-variants` config; consumer
 * customization is via `::part()`.
 *
 * The dialog is NOT in the browser top layer: it is opened with `.show()` and
 * modality (inert, focus, Escape, scroll lock, paint order) is implemented by
 * the shared modal stack controller — see `src/shared/modalStack.ts`. That
 * is what lets toasts paint above any modal and stay interactive.
 *
 * The backdrop is this modal's own element (the retired shared `c-backdrop` /
 * native `::backdrop` are gone); the controller keeps exactly one backdrop —
 * the active modal's — visible, so its `visible`/`instant` variants are
 * controller-driven state.
 *
 * The static `.c-modal` class and the `.opening` / `.closing` / `.nudging`
 * hooks are RETAINED: they are toggled imperatively by the script and targeted
 * by the escape-hatch `<style>` below, which owns the things utilities can't
 * express — the `:not([open])` closed state and the open/close/nudge
 * `@keyframes`.
 *
 * `--_c-modal-width` is still set imperatively on the host from the `width`
 * prop; the `root` utility reads it (with a 600px fallback) via `w-[…]`.
 */
const modal = tv({
  slots: {
    // Dimming overlay painting the `scrim` colour role. Fades via the opacity
    // transition for the first-in / last-out modal; switches within a stack
    // are instant (see `instant` variant) so the dim level stays flat.
    backdrop:
      'pointer-events-none fixed inset-0 bg-scrim/50 opacity-0 transition-opacity duration-300 motion-reduce:transition-none',
    // The native <dialog> is the positioned overlay box. It must not be
    // `display:contents`, so the box lives on this element (not the host).
    // `outline-none`: the dialog is a focus start point (tabindex="-1"
    // fallback), not an interactive control — without it the UA paints a
    // :focus-visible ring around the whole modal box.
    root: 'fixed inset-0 m-auto block w-[var(--_c-modal-width,600px)] max-w-[calc(100%-32px)] overflow-visible rounded-csc-xl border-0 bg-transparent p-0 text-on-surface-muted outline-none',
  },
  variants: {
    blur: {
      true: { backdrop: 'backdrop-blur-[4px]' },
    },
    instant: {
      true: { backdrop: 'transition-none' },
    },
    visible: {
      true: { backdrop: 'pointer-events-auto opacity-100' },
    },
  },
});

interface CModalProps {
  /**
   * Disable backdrop blur effect
   */
  disableBackdropBlur?: boolean;

  /**
   * Dismissed when touching/clicking outside the content. A non-dismissable
   * modal responds to that with a nudge animation instead of closing. Escape
   * closes every modal.
   */
  dismissable?: boolean;

  /**
   * Is the modal visible
   */
  value?: boolean;

  /**
   * Width of the dialog. Numeric value is considered as pixel value (400 -> 400px)
   */
  width?: number | string;
}

const props = withDefaults(defineProps<CModalProps>(), {
  disableBackdropBlur: false,
  dismissable: false,
  value: false,
  width: 600,
});

const host = useHost();

// A dismissal is its own commit. The value watch is visuals-only (open/close),
// so the host `value` mirror doesn't loop.
const dispatchValue = (value: CModalEvents['change']) =>
  emitModelChange(host, value);

const dialogRef = useTemplateRef<HTMLDialogElement>('dialogRef');

// Controller-assigned paint order within the modal stacking band;
// the backdrop sits directly beneath the dialog at `layerZ - 1`.
const layerZ = ref(MODAL_BAND_BASE + 1);

const backdropVisible = ref(false);

const backdropInstant = ref(false);

const dialogLabel = ref<null | string>(null);

const ui = computed(() =>
  modal({
    blur: !props.disableBackdropBlur,
    instant: backdropInstant.value,
    visible: backdropVisible.value,
  }),
);

let animationsDisabled = false;

let nudgeTimer: null | ReturnType<typeof setTimeout> = null;

// Set when `finalizeClose` runs `dialog.close()`, so the native `close`
// listener can tell our own teardown apart from a platform-initiated close.
// The platform fires `close` a task later, so the listener clears the flag.
let internalClose = false;

const nudge = () => {
  dialogRef.value?.classList.add('nudging');

  if (nudgeTimer !== null) clearTimeout(nudgeTimer);
  nudgeTimer = setTimeout(() => {
    dialogRef.value?.classList.remove('nudging');
    nudgeTimer = null;
  }, 150);
};

const entry: ModalStackEntry = {
  get host() {
    return host as HTMLElement;
  },
  // Escape closes every modal, as on a native dialog (WAI-ARIA dialog
  // pattern); `dismissable` governs only the backdrop click (ADR-0014).
  onEscape: () => {
    closeDialog();
    dispatchValue(false);
  },
  setBackdropVisible: (visible, animate) => {
    backdropInstant.value = !animate;
    backdropVisible.value = visible;
  },
  setLayer: (zIndex) => {
    layerZ.value = zIndex;
  },
};

// Initial focus is deferred one frame: when `openDialog` runs from onMounted
// (value set at mount), custom-element reactions run in tree order, so the
// slotted c-button/c-input/… are connected but not yet mounted — their shadow
// roots are empty, every candidate fails and focus lands on the dialog
// itself. Both open paths defer for consistency.
let focusFrame: null | number = null;

const scheduleInitialFocus = () => {
  cancelInitialFocus();

  focusFrame = requestAnimationFrame(() => {
    focusFrame = null;

    if (host && dialogRef.value?.open) {
      focusInitialElement(host, dialogRef.value);
    }
  });
};

const cancelInitialFocus = () => {
  if (focusFrame !== null) {
    cancelAnimationFrame(focusFrame);
    focusFrame = null;
  }
};

const openDialog = () => {
  if (!dialogRef.value || dialogRef.value.open || !host) return;

  // Register first: the controller captures the currently focused element
  // (for restore on close) before focus moves into the dialog, then applies
  // layers, backdrop, inert, scroll lock and Escape routing.
  openModal(entry);

  // Accessible name: the host's `aria-label`, mirrored, or its
  // `aria-labelledby`, which useIdReferences hands to the dialog.
  dialogLabel.value = host.getAttribute('aria-label');

  if (!dialogLabel.value && !host.hasAttribute('aria-labelledby')) {
    console.warn(
      '<c-modal> opened without an accessible name. Set aria-label or aria-labelledby on the c-modal element.',
    );
  }

  if (!animationsDisabled) {
    const onAnimEnd = () => {
      dialogRef.value?.removeEventListener('animationend', onAnimEnd);
      dialogRef.value?.classList.remove('opening');
    };

    dialogRef.value.addEventListener('animationend', onAnimEnd);
    dialogRef.value.classList.add('opening');
  }

  // `.show()`, NOT `.showModal()` — modality without the top layer,
  // so toasts can paint above the modal and stay interactive.
  dialogRef.value.show();

  scheduleInitialFocus();
};

const closeDialog = () => {
  // Nothing to close. The `value` watch fires false during prop
  // initialization; a never-opened dialog must not take the `.closing`
  // keyframe (it once flashed on load) or touch the modal stack.
  if (!dialogRef.value?.open) return;

  // A pending initial-focus frame must not fire after the controller has
  // restored focus to the opener (the dialog stays `open` while the exit
  // animation plays, so the frame's own guard would not catch it).
  cancelInitialFocus();

  // Unregister at close *start*: inert lifts, focus restores and Escape
  // re-routes immediately; only the exit animation is still playing.
  closeModal(entry);

  if (animationsDisabled) {
    finalizeClose();

    return;
  }

  const onAnimEnd = () => {
    dialogRef.value?.removeEventListener('animationend', onAnimEnd);
    finalizeClose();
  };

  dialogRef.value.addEventListener('animationend', onAnimEnd);
  dialogRef.value.classList.add('closing');
};

const finalizeClose = () => {
  dialogRef.value?.classList.remove('closing');

  // Closing a dialog that is not open fires no `close` to clear the flag.
  if (!dialogRef.value?.open) return;

  internalClose = true;
  dialogRef.value.close();
};

/**
 * Convergence point for platform-initiated closes — a slotted
 * `<form method="dialog">` or a direct `dialog.close()` call fires this
 * without going through `closeDialog()`. Run the same teardown so the stack,
 * inert state and the consumer's `value` never desync.
 */
const onNativeClose = () => {
  if (internalClose) {
    internalClose = false;

    return;
  }

  cancelInitialFocus();
  closeModal(entry);
  dialogRef.value?.classList.remove('opening', 'closing');
  dispatchValue(false);
};

// The backdrop is a real element beneath the dialog box, so an outside
// click lands on it directly — no rect math against the dialog needed.
const onBackdropClick = () => {
  if (!props.dismissable) {
    // Non-dismissable: nudge animation to signal "you can't close
    // this", then revert.
    nudge();

    return;
  }

  closeDialog();
  dispatchValue(false);
};

watch(
  () => props.value,
  (next) => {
    if (next) openDialog();
    else closeDialog();
  },
);

onMounted(() => {
  animationsDisabled = prefersReducedMotion();

  // Stencil set this on componentWillLoad; we set it once on mount.
  // Numeric width → "Npx", string width → as-is.
  const width =
    typeof props.width === 'number' || !isNaN(Number(props.width))
      ? `${props.width}px`
      : String(props.width);
  host?.style.setProperty('--_c-modal-width', width);

  if (props.value) openDialog();
});

onBeforeUnmount(() => {
  // A modal removed from the DOM while open must release the stack (inert,
  // scroll lock, Escape routing) or the page stays locked forever.
  closeModal(entry);

  cancelInitialFocus();

  if (nudgeTimer !== null) clearTimeout(nudgeTimer);
});

// The page's id references on the element reach the element carrying its role.
useIdReferences(() => dialogRef.value);
</script>

<!--
  Escape-hatch CSS: constructs Tailwind utilities cannot express —
  the `:not([open])` closed state of the native <dialog> and the open / close /
  nudge `@keyframes` toggled imperatively via the `.opening` / `.closing` /
  `.nudging` class hooks. The dialog box and backdrop looks live in the `tv`
  config above. (No `::backdrop` rules: the dialog is opened with `.show()`,
  which has no native backdrop — the backdrop is a real element.)
  The closed dialog keeps its box (the root's `block` overrides the UA's
  `display:none`), so slotted content stays laid out for anything that
  measures itself. `visibility:hidden` takes that content out of the Tab
  order and the accessibility tree; with only `opacity:0` it was reachable
  by Tab while invisible. Opacity and pointer-events stay for a descendant
  that sets its own `visibility:visible`.
  `:host` is an absolute box (ADR-0090; the global sheet sets
  `:host{display:contents}`) that takes no room: the backdrop and the dialog
  are fixed, so it is empty and out of flow. Firefox's Tab, leaving a box-less
  host, walks the host's own children and re-enters a slotted control, so
  focus stayed on it or looped back.
-->
<style>
:host {
  display: block;
  position: absolute;
}

dialog.c-modal:not([open]) {
  visibility: hidden;
  pointer-events: none;
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  dialog.nudging {
    animation: c-modal-nudge 0.15s cubic-bezier(0.25, 0.8, 0.25, 1) !important;
  }
  dialog.opening {
    animation: c-modal-open 0.3s cubic-bezier(0.25, 0.8, 0.5, 1) forwards;
  }
  dialog.closing {
    animation: c-modal-close 0.3s cubic-bezier(0.25, 0.8, 0.5, 1) forwards;
  }
}

@keyframes c-modal-nudge {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.03);
  }
  100% {
    transform: scale(1);
  }
}

@keyframes c-modal-open {
  from {
    transform: scale(0);
  }
  to {
    transform: scale(1);
  }
}

@keyframes c-modal-close {
  to {
    transform: scale(0);
  }
}
</style>
