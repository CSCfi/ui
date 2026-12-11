A single command in a `c-menu`.

Put a leading icon in the `icon` slot (`<c-icon slot="icon" path="…">`). The
item sizes it to 18px, as its check mark, unless the `c-icon` sets its own
`size`; a plain `<svg>` or `<img>` is sized the same. For
a set of choices, give each item `type="radio"` and mark the current one
`checked`: it shows a check mark and `aria-checked`. The menu only fires
`select`; checking the item is yours to do.

## Acting on an item

Listen to the menu's `select`, which carries the item's `value`, or to the
item's own `click`: Enter and Space on an item fire its `click` too, so a
`@click` runs for the keyboard as for the pointer. Activating an item without
a submenu closes the menu afterwards.

## Disabled

A `disabled` item delivers no `click` and fires no `select`, and its submenu
does not open. It still takes keyboard focus, as the WAI-ARIA menu pattern
asks, so a screen reader user learns it exists and that it is unavailable;
hovering it highlights nothing.

## Scrolling

A long submenu scrolls like the menu itself: no scrollbar, and a half-visible
item as the cue that more follow. Restore the scrollbar with
`c-menu-item::part(submenu-list) { scrollbar-width: auto; }`.
