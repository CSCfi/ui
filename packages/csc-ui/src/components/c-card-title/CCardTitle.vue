<template>
  <header ref="rootRef" :class="ui.root()" part="root">
    <div :class="ui.header()" part="header">
      <p
        :aria-level="headingLevel"
        :class="ui.heading()"
        part="heading"
        role="heading"
      >
        <slot />
      </p>

      <div :class="ui.underline()" part="underline" />
    </div>

    <div v-show="hasActions" :class="ui.actions()" part="actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * @slot default - The title text
 * @slot actions - Action controls shown to the right of the title, or under it when the two do not fit side by side
 *
 * @csspart root - The outer header element carrying the title typography and padding
 * @csspart header - The wrapper around the heading and its underline
 * @csspart heading - The heading (`role="heading"`, at `heading-level`) holding the slotted title text
 * @csspart underline - The decorative accent bar under the heading
 * @csspart actions - The wrapper around the slotted action controls
 */
import { tv } from 'tailwind-variants';
import { computed, useTemplateRef } from 'vue';

import { useHasSlot } from '../../shared/useHasSlot';

/**
 * Styling lives entirely in this `tailwind-variants` config; the
 * stamped parts (`root`, `header`, `heading`, `underline`, `actions`) are the
 * public customization surface. The typography that the original
 * carried on `:host` now lives on the `root` element and follows the MyCSC
 * design spec's section-title anatomy (13.5px/700 uppercase, 1.2px tracking,
 * 42×3px accent bar 8px below). Colours come from the semantic-token layer
 * (`on-surface` heading — the spec's headings role — `primary` underline)
 * — the old `--c-card-title-color` / `--c-card-title-underline-color` override
 * indirection is dropped. `padding-inline` keys off `--_c-card-padding-inline`
 * (the shared spacing contract the parent c-card sets, inheriting across the
 * shadow boundary) with a 28px fallback. The `actions` variant turns the header
 * row into a side-by-side flex layout when the `actions` slot has content:
 * `justify-between` on the row puts the actions at the right edge beside the
 * title and, once the row is too narrow for both, on their own line under it
 * starting at the left edge — a single item on a line justifies to the start.
 * The actions box itself grows nothing and justifies nothing, so it never
 * drags its controls back to the right when wrapped.
 */
const cardTitle = tv({
  defaultVariants: {
    actions: false,
  },
  slots: {
    actions: 'flex flex-wrap items-center gap-2',
    header: '',
    heading: 'm-0',
    // The end padding leaves room for a fullscreen card's toggle (c-card
    // sets `--_c-card-toggle-room`).
    root: 'block pr-[calc(var(--_c-card-padding-inline,28px)_+_var(--_c-card-toggle-room,0px))] pl-[var(--_c-card-padding-inline,28px)] text-[13.5px] font-bold tracking-[1.2px] text-balance text-on-surface uppercase',
    underline: 'mt-2 h-[3px] w-[42px] rounded-[2px] bg-primary',
  },
  variants: {
    actions: {
      true: {
        root: 'flex flex-[0_0_auto] flex-wrap items-start justify-between gap-2',
      },
    },
  },
});

const rootRef = useTemplateRef<HTMLElement>('rootRef');

interface CCardTitleProps {
  /**
   * The title's heading level, 1 to 6: pick the one that fits the card's
   * place in the page's outline (2 under the page's `h1`, 3 inside a section
   * with an `h2`).
   */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
}

withDefaults(defineProps<CCardTitleProps>(), {
  headingLevel: 2,
});

const hasActions = useHasSlot(rootRef, 'actions');

const ui = computed(() => cardTitle({ actions: hasActions.value }));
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
