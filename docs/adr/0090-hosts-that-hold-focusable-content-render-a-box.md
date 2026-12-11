# 90. Hosts that hold focusable content render a box

Date: 2026-12-04

## Status

Accepted. Narrows the `:host { display: contents }` rule of ADR-0004 and
ADR-0006 for the components listed below. Lands in a `4.0.x` patch.

## Context

Every host is `display: contents` (`tailwind.css`): it renders no box, and its
shadow `root` carries all layout. Firefox's sequential focus navigation
mishandles a box-less host. When Tab leaves the last tabbable element inside
the outermost component around the focus, Firefox continues from that
component's host. A host with no box sends Firefox walking the host's own
children in DOM order until it finds a box. A box-less custom element with a
tab stop inside, such as a `c-button` or `c-icon-button`, is entered on the
way and its control returned, even when that control already has focus.
Chromium and WebKit move on as specified. Related Gecko bugs: 1430701 and
1988232.

In Firefox the walk:

- **Kept focus on a menu's trigger.** A `c-menu`, `c-popover` or `c-tooltip`
  shows only its slotted trigger. The rest of its content sits in a hidden
  panel, so Tab stayed on the trigger and only Shift+Tab left.
- **Kept focus on a button group's first button** when that button was the
  selected one, its single tab stop. The docs' flavour tabs hit this with the
  Vue tab selected.
- **Sent Tab back to the first item.** Tab from the last header of a
  `c-accordion` returned to its first header, and Tab from the last crumb of a
  `c-breadcrumb` returned to its first crumb.
- **Did the same in any box-less container**, such as `c-card-actions`,
  `c-toolbar` or `c-alert`, whenever a button came before any text.

## Decision

A component whose slot can hold focusable content gives its host a box: a
`:host` rule in its escape-hatch `<style>` (ADR-0007). The box is chosen to
change no layout:

- **The host takes the root's outer display.** `block` for a block-level root
  (`c-accordion`, `c-alert`, `c-breadcrumb`, `c-button-group`,
  `c-card-actions`, `c-card-content`, `c-card-title`, `c-list`,
  `c-list-item-title`, `c-login-card-actions`, `c-login-card-content`,
  `c-login-card-title`, `c-main`, `c-menu-label`, `c-side-navigation-title`).
  `inline-flex` for an inline-level root (`c-status`, `c-progress-circle`,
  `c-menu`, `c-popover`, `c-tooltip`). The root's sizing that a parent reads,
  such as `width: 100%`, `max-width: 100%`, `min-width: 0` and
  `vertical-align`, moves to the host too.
- **An out-of-flow root gets an out-of-flow host.** `c-modal`'s host is an
  absolute, zero-size box, since its backdrop and dialog are fixed. The
  absolutely positioned overlays `c-badge` and `c-loader` get an absolute
  host at `inset: 0` that takes no hits, so the root's containing block keeps
  the same rectangle.
- **What placed the root now places the host.** `c-toolbar`'s host is the
  sticky (or, when `static`, relative) element and claims the `toolbar` area
  of `c-main`'s grid.

Every other host keeps `display: contents`. `c-breadcrumb-item` and
`c-tab-buttons` keep it on purpose: each is valid only inside a parent that
now has a box (`c-breadcrumb`, `c-tabs`), which never starts the walk. Their
roots are their parents' flex items, so a host box would change the parent's
layout.

## Considered options

- **Give `c-button` and `c-icon-button` a box instead.** One change instead of
  twenty, but those hosts must stay box-less. `c-button-group`'s grid places
  each button's root as its own grid item. Consumers size buttons by their
  roots in flex rows (`c-button[fit]`, `::part(root)`).
- **`tabindex="-1"` on the box-less hosts.** Firefox would no longer enter
  them, but per the HTML specification a shadow host with a negative
  `tabindex` hides its whole tree from Tab in every browser.
- **Move focus by script on Tab in Firefox.** A document listener would need
  its own sequential navigation, in every consuming page.
- **Wait for Gecko.** The bugs are long-standing, and the loops break
  keyboard use today.

## Consequences

- These hosts now take part in layout. A consumer rule on the host element,
  such as `c-alert { margin: … }`, now applies; with `display: contents` it
  was ignored. A `::part(root)` rule that set the root's own `position` or
  `grid-area` no longer moves a toolbar: the host carries them now.
- A new component whose slot can hold focusable content follows this rule.
  The Tab specs (`src/test/tabWalk.spec.ts` and the overlay conformance suite)
  cover the listed components in CI's Firefox.
- Tab now really leaves these components in Firefox, so a spec that tabs past
  its last control would tab off the test page and out of Vitest's iframe,
  and the keys of the tests after it miss the page. Such a spec ends its walk
  on the harness's `tabStop()`, a button placed after the stage.
