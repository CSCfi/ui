---
"@cscfi/csc-ui": patch
"@cscfi/csc-ui-react": patch
---

In Firefox, Tab now moves past the controls inside `c-accordion`,
`c-breadcrumb`, `c-toolbar`, `c-card-actions` and the other containers that
hold slotted content. Tab from the last accordion header or crumb went back to
the first, and a container that started with a `c-button` kept focus on it.

The hosts of `c-accordion`, `c-alert`, `c-badge`, `c-breadcrumb`,
`c-card-actions`, `c-card-content`, `c-card-title`, `c-list`,
`c-list-item-title`, `c-loader`, `c-login-card-actions`,
`c-login-card-content`, `c-login-card-title`, `c-main`, `c-menu-label`,
`c-modal`, `c-progress-circle`, `c-side-navigation-title`, `c-status` and
`c-toolbar` now render a box around their content (ADR-0090), sized so that
layout does not change. CSS you set on one of these elements now applies; it
was ignored before. `c-toolbar` now pins its host, not its `root` part, so a
`::part(root)` rule that sets `position` no longer moves the bar.
