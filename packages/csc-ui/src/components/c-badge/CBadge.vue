<template>
  <span :class="badge()" part="root">
    <slot />
  </span>
</template>

<script setup lang="ts">
/**
 * @slot default - The badge content, typically a short count or label
 *
 * @csspart root - The badge pill itself, absolutely positioned at the top right corner of its parent
 */
import { tv } from 'tailwind-variants';

/**
 * Styling lives entirely in this `tailwind-variants` config. The
 * badge's box (background, border ring, size, absolute positioning) is rendered
 * on an inner `root` element rather than the host; the host is only an
 * out-of-flow box that keeps Firefox's Tab moving (ADR-0090, escape-hatch CSS
 * below). Consumer customization is via
 * `::part(root)`; there is no `override` prop. The per-component
 * `--c-badge-*` indirection vars are dropped in favour of semantic tokens:
 * the warning status role for the fill + its on-colour text, and a
 * `surface`-coloured ring so the badge reads as a cut-out against whatever
 * surface it sits on (the ring tracks the theme instead of being hardcoded
 * white).
 */
const badge = tv({
  base: 'pointer-events-none absolute -top-1.5 -right-1.5 z-[2] flex h-4 min-w-4 items-center justify-center rounded-2xl bg-warning px-1 text-xs leading-none text-on-warning ring-2 ring-surface',
});

// `<slot />`-only authoring previously kept fallthrough attrs on the host; we
// now render a real `root` box, so the default fallthrough (onto root) is fine.
</script>

<!--
  Escape-hatch CSS: `:host` is an absolute box at `inset:0` (ADR-0090; the
  global sheet sets `:host{display:contents}`): it covers the rectangle the
  root's own absolute position resolves against, so the badge lands where it
  did, and takes no hits. Firefox's Tab, leaving a box-less host, walks the
  host's own children and re-enters a slotted control, so focus stayed on it
  or looped back.
-->
<style>
:host {
  display: block;
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
