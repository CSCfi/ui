# 89. Disabled menu items stay focusable

Date: 2026-12-03

## Status

Accepted. Lands in a `4.0.x` patch, with the disabled-trigger fix for
`c-menu` and `c-popover` (CONTEXT.md "Trigger").

## Context

A disabled `c-menu-item` was skipped by the menu's keyboard navigation (arrow
keys, Home/End, typeahead, and the item focused on opening or on entering a
submenu), yet its native `click` still reached a consumer's listener: a
`<c-menu-item disabled @click="…">` ran its action. Enter and Space fired
only the menu's `select`, never a `click`, so a `@click` on an item ran for
the pointer alone.

Fixing the click meant settling what a disabled item is. Native OS menus
(macOS, Windows) skip disabled items. The WAI-ARIA Authoring Practices keep
them focusable in a menu, as in a listbox, tabs or a tree, so a screen-reader
user learns the command exists and that it is unavailable.

## Decision

- **A disabled item is a focus stop like any other**: arrow keys, Home/End,
  typeahead, the first or last item focused when the menu opens, and the first
  item focused on entering a submenu all land on it. It carries
  `aria-disabled="true"`, so it is announced as dimmed.
- **It activates nothing**: a click, Enter or Space delivers no `click` to it
  and fires no `select`; neither those keys nor ArrowRight open its submenu.
  An item that turns disabled while its submenu is open closes the submenu.
- **The pointer still ignores it**: hovering a disabled item does not make it
  the active item, so it never looks actionable to a mouse user. Only keyboard
  focus lands there, shown as the active highlight under the disabled opacity,
  in the neutral tint even when the item is also `danger`.
- **An item's `click` fires for every activation**: Enter and Space on an item
  dispatch a `click` on it, which runs the same path as a pointer click (the
  menu's `select`, then close). A `click` the consumer cancels still selects.

## Considered options

- **Skip disabled items, as native menus do.** The previous behaviour, and
  what pointer users already see, but a keyboard or screen-reader user never
  learns the command exists.
- **Focusable, but opening and submenu entry still focus the first enabled
  item.** Avoids a menu that opens onto a dimmed item, at the cost of two rules
  for one state; the Authoring Practices make no such exception.

## Consequences

- A menu whose first item is disabled opens with focus on that item, and
  Enter there does nothing.
- `click` on a `c-menu-item` is now a supported way to act on an item, on a
  par with the menu's `select`.
