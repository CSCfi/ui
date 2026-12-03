/**
 * Disabled trigger (CONTEXT.md "Trigger"): a click-opened overlay — `c-menu`,
 * `c-popover` — opens nothing from a disabled trigger, and closes when its
 * trigger turns disabled while open. The overlay does not own its trigger, so
 * it can only inspect it: a trigger is disabled when it matches `:disabled` (a
 * native control, a form-associated `c-button` / `c-icon-button` — whose
 * `disabled` property Vue's custom element mirrors to the attribute — or any
 * of them inside a disabled `<fieldset>`) or carries `aria-disabled="true"` (a
 * custom or still-focusable trigger). `c-tooltip` is exempt: a hint on a
 * disabled trigger may say why it is disabled.
 */
import type { Detach } from './lightDismiss';

/** Whether `el` is a disabled trigger: `:disabled`, or `aria-disabled="true"`. */
export const isDisabledTrigger = (el: Element | null | undefined): boolean =>
  !!el &&
  (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true');

/**
 * Call `onChange` whenever a `disabled` or `aria-disabled` attribute changes
 * anywhere in the trees `nodes` live in — on a trigger, a menu item, or a
 * `<fieldset>` around them — so an open overlay can re-check what it shows.
 * One observer covers every distinct root (the document, a shadow root).
 */
export const watchDisabling = (
  nodes: readonly (Node | null | undefined)[],
  onChange: () => void,
): Detach => {
  const roots = new Set<Node>();

  for (const node of nodes) if (node) roots.add(node.getRootNode());

  const observer = new MutationObserver(onChange);

  for (const root of roots) {
    observer.observe(root, {
      attributeFilter: ['disabled', 'aria-disabled'],
      subtree: true,
    });
  }

  return () => observer.disconnect();
};
