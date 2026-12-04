---
"@cscfi/csc-ui": patch
"@cscfi/csc-ui-react": patch
---

In Firefox, Tab now moves on from a `c-button-group` whose first button is
the selected one: focus stayed on it, and only Shift+Tab left the group. The
group's host now renders a block box around it.
