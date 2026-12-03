---
"@cscfi/csc-ui": patch
"@cscfi/csc-ui-react": patch
---

A disabled trigger no longer opens a `c-menu` or `c-popover`: one that matches
`:disabled` or carries `aria-disabled="true"`. A disabled `c-icon-button`
trigger opened it, and an open menu or popover now closes when its trigger
turns disabled. Setting `open` still opens either.

A disabled `c-menu-item` no longer delivers a `click`: a `@click` on it ran its
action. It now takes keyboard focus like any other item (ADR-0089), dimmed and
announced as unavailable, but a click, Enter or Space does nothing, and an
item turning disabled closes its open submenu. Enter and Space on an enabled
item now fire its `click` too, so a `@click` on an item runs for the keyboard
as for the pointer.

A disabled or loading `c-icon-button` no longer lets a press through to
whatever lies behind it, and a disabled one shows the not-allowed cursor, as
`c-button` does.
