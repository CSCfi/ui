An icon-only button: a round native button that shows a single icon and takes
its accessible name from an `aria-label` on the element.

Slot a `c-icon` into it, or pass an icon path in `path` for an icon drawn by
the button itself (the slot wins when both are given). Listen to the native
`click` event; a disabled or loading button does not deliver it.

```vue
<c-icon-button aria-label="Delete" variant="danger" @click="remove">
  <c-icon :path="mdiDelete" />
</c-icon-button>
```

## When to use

- A compact action whose icon is widely recognised: close, edit, delete,
  more actions, a toolbar control.
- When there is room for a visible label, prefer `c-button` with the icon in
  its `icon` slot: a label is clearer than an icon alone.
- For navigation, use `c-button` with `href` or `c-link`; an icon button has
  no `href`.

## Appearances

`appearance` matches `c-button`'s: `filled` (the default) for the main
action, then `outlined`, `ghost` (a light tint) and `text` (no fill) for lower
emphasis. The 3.x `outlined`, `ghost` and `text` boolean attributes still work
until 5.0; `appearance` wins when both are set. `inverted` is for a fixed dark
or brand-coloured backdrop: it paints the `inverse-*` family, which looks the
same in both theme modes.

## Variants

`variant` matches `c-button`'s and colours every appearance: `primary` (the
default), `secondary`, `success`, `info`, `warning`, or `danger` for a
destructive action. The filled success, info and warning buttons draw a dark
icon, which stays visible on their lighter fills; inverted, only the filled
look shows the colour. An app can change the default with
`applyDefaults({ 'c-icon-button': { variant: 'secondary' } })`; the icon
buttons the library draws inside its own components keep `primary`. The
`danger` attribute of earlier releases still works until 5.0; `variant` wins
when both are set.

## Sizes

`size` is `default` (40px), `small` (32px) or `x-small` (28px). The slotted
icon is sized to match (24, 22 or 18px): a `c-icon` without `size`, or a
plain `<svg>` or `<img>`. A `c-icon` with its own `size` keeps it, for a
glyph that looks too small or too large at the button's size. An icon drawn
from `path` is always 24px.

## Badge

`badge` shows a count in a bubble at the button's top-right corner. It is
hidden while the value is `null` or an empty string, so `badge="0"` still
shows 0. Put the count in the accessible name as well
(`aria-label="3 notifications"`): the label replaces the button's content,
bubble included.

## Disabled and loading

`disabled` disables the native button: it leaves the tab order, shows the
not-allowed cursor and swallows a press, which reaches nothing behind it
either. `loading` replaces the icon with a spinner and swallows clicks too;
the button stays focusable and is announced as busy and unavailable
(`aria-busy`, `aria-disabled`). Mark the region the wait affects too, with
`aria-busy` or a live-region message.

## Accessibility

The `root` part is a native `<button>`, so focus, keyboard activation and the
button role come from the platform. Its name comes from `aria-label` on the
`c-icon-button` element, which is forwarded to the inner button, as are the
other ARIA attributes (`aria-expanded`, `aria-haspopup`, …). Those holding
element ids (`aria-controls`, `aria-describedby`, …) give the button the
elements the ids name in your page. Without an `aria-label` the button is named only by
the text in its content, which is usually nothing or the badge count; visually
hidden slotted text also names it, and keeps naming it while `loading`.
The element's `focus()` focuses the inner button, as on a native button.

To show the name to sighted users too, put the button in a `c-tooltip`'s
`trigger` slot. The tooltip text is announced as a description, so the
`aria-label` is still required.

## Customization

Restyle via CSS parts: `::part(root)` is the button, `::part(content)` the
wrapper around the icon or spinner, and `::part(badge)` the count bubble.

```css
c-icon-button::part(badge) {
  background-color: var(--c-error);
  color: var(--c-on-error);
}
```
