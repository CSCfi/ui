<template>
  <div :class="ui.root()" part="root">
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * @slot default - The title text of the list item
 *
 * @csspart root - The element wrapping the title text
 */
import { tv } from 'tailwind-variants';
import { computed } from 'vue';

/**
 * Styling lives entirely in this `tailwind-variants` config: the
 * single `root` slot is the component's part and the `active` variant replaces
 * the original `:host([active])` rule. Consumer customization is via `::part()`
 * against the `root` part name; there is no `override` prop. The old
 * per-component `--c-*` indirection vars are dropped in favour of the semantic
 * design tokens (`on-surface` body text, `primary` active accent).
 */
const listItemTitle = tv({
  defaultVariants: {
    active: false,
  },
  slots: {
    root: 'block font-medium text-on-surface',
  },
  variants: {
    // Paired with the active row's `primary-subtle` tint (see c-list-item).
    active: { true: { root: 'text-on-primary-subtle' } },
  },
});

interface CListItemTitleProps {
  /**
   * Whether the item holding the title is active; the parent
   * `<c-list-item>` sets it from its own `active`.
   *
   * @internal
   */
  active?: boolean;
}

const props = withDefaults(defineProps<CListItemTitleProps>(), {
  active: false,
});

const ui = computed(() => listItemTitle({ active: props.active }));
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
