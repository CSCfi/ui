<template>
  <div :class="label()" part="root" role="presentation">
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * @slot default - The label text for the menu section
 *
 * @csspart root - The label element inside the menu list
 */
import { tv } from 'tailwind-variants';

/**
 * Section label for a group of `c-menu-item`s. Presentational heading inside
 * the menu list; it is `role="presentation"` so it is not announced as an
 * interactive menuitem. Styling lives in this `tailwind-variants` config;
 * customization via `::part(root)`. The `root` box lays out in the menu list;
 * the host's block box around it only keeps Firefox's Tab moving (ADR-0090).
 */
const label = tv({
  base: 'pointer-events-none block px-[10px] pt-2 pb-1 text-xs font-semibold tracking-wide text-on-surface-faint uppercase select-none',
});
</script>

<!--
  Escape-hatch CSS: `:host{display:block}` gives the host a box (ADR-0090; the
  global sheet sets `:host{display:contents}`): Firefox's Tab, leaving a
  box-less host, walks the host's own children and re-enters a slotted
  control, so focus stayed on it or looped back.
-->
<style>
:host {
  display: block;
}
</style>
