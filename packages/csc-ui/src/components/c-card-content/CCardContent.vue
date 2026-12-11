<template>
  <div :class="ui.root()" part="root">
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * @slot default - The card's body content
 *
 * @csspart root - The padded column stacking the slotted content with the card's section spacing
 */
import { tv } from 'tailwind-variants';
import { computed } from 'vue';

/**
 * Styling lives entirely in this `tailwind-variants` config and the
 * `root` is the public part. Horizontal padding keys off
 * `--_c-card-padding-inline` and the vertical gap off `--_c-card-gap` (the
 * shared spacing contract the parent c-card sets on its inner element; both
 * inherit across the shadow boundary into this slotted child), falling back
 * to 28px/24px when used outside a c-card.
 * `::slotted(*)` clamping consumer content stays in the escape-hatch <style>
 * — utilities cannot target slotted light-DOM children.
 */
const cardContent = tv({
  slots: {
    root: 'flex flex-col gap-[var(--_c-card-gap,24px)] px-[var(--_c-card-padding-inline,28px)]',
  },
});

const ui = computed(() => cardContent());
</script>

<!--
  Escape-hatch CSS: `::slotted(...)` styles consumer-provided
  light-DOM children, which Tailwind utilities cannot target.
  `:host{display:block}` gives the host a box (ADR-0090; the global sheet sets
  `:host{display:contents}`): Firefox's Tab, leaving a box-less host, walks
  the host's own children and re-enters a slotted control, so focus stayed on
  it or looped back.
-->
<style>
:host {
  display: block;
}

::slotted(*) {
  max-width: 100%;
}
</style>
