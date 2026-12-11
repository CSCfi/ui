<template>
  <div :class="ui.root()" part="root">
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * @slot default - The bar's content: the logo, the service name and global actions
 * @csspart root - The toolbar bar itself: pinned to the top of its scroll container by default, in flow when `static`
 */
import { tv } from 'tailwind-variants';
import { useHost, watchEffect } from 'vue';

import { coerceBoolean } from '../../shared/coerceBoolean';

/**
 * Styling lives entirely in this `tailwind-variants` config; consumer
 * customization is via `::part(root)`.
 *
 * The bar is the inner `root` element. The host is a block box around it
 * (ADR-0090: from a box-less host, Firefox's Tab re-entered the bar's first
 * button), so the host, not the root, is what its container places: in
 * c-main's dashboard grid the host claims the `toolbar` area (inert outside a
 * grid), and the host is what pins. Pinned (the default) is
 * `position: sticky` at the top of the nearest scroll container: the document
 * in the dashboard layout, since c-main grows with its content (ADR-0051). The
 * bar occupies its own row, so no spacer is needed, and a banner slotted above
 * it simply scrolls away before the bar pins. `static` (mirrored to the host
 * as `data-static`, so a `"false"` attribute counts as pinned) leaves the bar
 * in flow so it scrolls away with the page; the host is then `relative` (not
 * `static`) so its `z-index` keeps the bar's shadow above positioned page
 * content. That host rule lives in the escape-hatch `<style>` below. The
 * height is the shared toolbar height (`h-toolbar`, `--_c-toolbar-height`),
 * which c-main also reads to offset the pinned side navigation.
 */
const toolbar = tv({
  slots: {
    root: 'flex h-toolbar w-full items-center gap-x-3 border-b border-border bg-surface-raised px-4 text-on-surface-muted shadow-[2px_4px_10px_#00000029]',
  },
});

interface CToolbarProps {
  /**
   * Keep the toolbar in the page flow so it scrolls away with the content
   * instead of staying pinned to the top of its scroll container
   */
  static?: boolean;
}

const props = withDefaults(defineProps<CToolbarProps>(), {
  static: false,
});

// Keep consumer fallthrough attrs (class/style) on the host: a host class
// landing on the root would collide with the bar's own utilities (the 3.x
// `class="relative"` switch is gone — use the `static` prop).
defineOptions({ inheritAttrs: false });

const host = useHost();

watchEffect(() => {
  host?.toggleAttribute('data-static', coerceBoolean(props.static));
});

const ui = toolbar();
</script>

<!--
  Escape-hatch CSS: the host is a block box (ADR-0090; the global sheet sets
  `:host{display:contents}`), and the box that pins and that c-main's grid
  places: sticky at the top by default, `relative` when `static`
  (`data-static`, set from the prop). A host rule, not a utility: utilities
  cannot target the host. Firefox's Tab, leaving a box-less host, walks the
  host's own children and re-entered the bar's first button, so focus stayed
  on it or looped back.
-->
<style>
:host {
  display: block;
  position: sticky;
  top: 0;
  z-index: 10;
  grid-area: toolbar;
}

:host([data-static]) {
  position: relative;
}
</style>
