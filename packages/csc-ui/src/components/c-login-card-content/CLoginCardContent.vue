<template>
  <div :class="ui.root()" part="root">
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * @slot default - The intro text and the sign-in fields
 *
 * @csspart root - The column stacking the slotted content with a 24px gap
 */
import { tv } from 'tailwind-variants';
import { computed } from 'vue';

/**
 * Styling lives entirely in this `tailwind-variants` config; the
 * inner `<div>` (`root` part) is the public customization surface; the card itself is the `<article>`.
 * It stacks its slotted content vertically with a fixed 24px gap.
 * The `root` element carries the layout; the host's block box around it only
 * keeps Firefox's Tab moving (ADR-0090).
 */
const cardContent = tv({
  slots: {
    root: 'flex flex-col gap-6',
  },
});

const ui = computed(() => cardContent());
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
