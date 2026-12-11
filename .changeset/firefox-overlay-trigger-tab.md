---
"@cscfi/csc-ui": patch
"@cscfi/csc-ui-react": patch
---

In Firefox, Tab now moves on from a `c-menu`, `c-popover` or `c-tooltip`
trigger that is a `c-button` or `c-icon-button`: focus stayed on the trigger,
and only Shift+Tab left it. Each of the three hosts now renders an inline box
around its trigger.
