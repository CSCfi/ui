# CSC UI

A web-component design-system library implemented as Vue SFCs compiled to custom elements, published as `@cscfi/csc-ui` (4.x). Version 3.x and earlier were a Stencil implementation under the same name (ADR-0027); "Stencil-era" in this glossary refers to that line. A version-locked React wrapper (`@cscfi/csc-ui-react`) is the only framework adapter — Angular, Vue, and plain TypeScript consume the elements natively.

## Language

**CSC Design System**:
The design language of CSC's services — the semantic tokens and colour **families**, the **theme modes**, the accessibility rules, the component designs — and the documentation site that presents it (design-system.csc.fi). What the site and its landing page name and pitch; **CSC UI** is how a service gets it.
_Avoid_: csc-ui for the whole system, UI kit, style guide

**CSC UI** (`@cscfi/csc-ui`):
The web-component library implementing the **CSC Design System**: the package a service installs, with its **wrapper package**. Versioned and released; the design system is not.
_Avoid_: the design system (it is the implementation), CSC components

**Component**:
A reusable custom element with a stable tag name (e.g. `<c-button>`). The tag is the canonical identifier and survived the 3.x→4.x rewrite unchanged. Consumers depend on the tag, not the package internals.
_Avoid_: Widget, control, element

**Upgrade** (consumer):
A consumer moving their app from `@cscfi/csc-ui` 3.x (Stencil era) to 4.x. "Migration guide" is the searchable page title, but its body describes an _upgrade_. An upgrade is all-at-once: both majors register the same tags, so they cannot coexist in one app.
_Avoid_: using _migrate_ for the consumer's action (historically, _migration_ was the maintainers' internal Stencil→Vue port of a component)

**Wrapper package**:
A framework-specific adapter that exposes csc-ui custom elements idiomatically. Exactly one exists: `@cscfi/csc-ui-react`, generated from the **manifest** onto `@lit/react` (ADR-0019) and version-locked to the core (ADR-0027) — React is the only framework that needs one; Angular and TypeScript consume the elements natively. Wrappers consume the canonical custom elements; they do **not** re-implement them. The Stencil-era `@cscfi/csc-ui-vue` and `@cscfi/csc-ui-vue2` (just the `v-control` directive) are retired and deprecated on npm.
_Avoid_: Binding, integration, shim

**`v-control`** (retired):
Stencil-era Vue directive that bridged the `changeValue` event to Vue's v-model. Obsolete since 4.x's native Vue v-model contract; its wrapper packages are deprecated. Historical only.

**Heading**:
The visible caption naming a component's content region — a popover panel, an accordion item, an alert. Purely visual hierarchy: unlike a **label**, a heading is not wired to any control for assistive technology. Supplied by the consumer as prose; components accept it under the name `heading`, prop and slot alike.
_Avoid_: Title (`title` is the native tooltip attribute — a global on every element, including hosts), caption, header (a header is a region that may *contain* a heading)

### Menu

**Menu** (`c-menu`):
A **command menu** — a transient panel of actions/navigation choices revealed from a trigger (the WAI-ARIA menu-button pattern). Items are authored declaratively as slotted markup. Activating a leaf item fires a one-off `select` event and closes the menu; the menu holds **no persistent selected value**. An item's `click` fires for the pointer and for Enter/Space alike. A disabled item takes keyboard focus like any other but activates nothing — no `click`, no `select`, no **submenu** — and turning disabled closes its open submenu (ADR-0089). This is **not** the same as `c-dropdown` (below) — different role, different events.
_Avoid_: Dropdown (that is a distinct value-selection component), popup, context menu, listbox

**Dropdown** (`c-dropdown`):
The **internal** **value-selection** surface behind `c-select`: a `role="listbox"` of options that has a current value — or, in **multiple** mode, an array of them — and emits the **value events**. A menu, by contrast, is a list of `role="menuitem"` commands. Keep the two distinct — "the dropdown's select event" is a category error; menus emit `select`, dropdowns emit the value events. (`c-autocomplete` and `c-tree-select` are also value-selection but do **not** sit on `c-dropdown` — they render their own popover panels; see **Autocomplete** and **Tree select**.)
_Avoid_: Menu (a menu is the command-list component; a dropdown is the value picker)

**Autocomplete** (`c-autocomplete`):
A **filterable value-selection** component: like `c-select` it holds a persistent selected value (an array of them in **multiple** mode) and emits the **value events** over `role="listbox"`/`role="option"` rows, but its options can be narrowed with a text **query** — filtered by the component itself, or by the consumer in **external** mode. Its distinguishing trait is a dedicated **search input** living *inside* the open panel (above the options), separate from the readonly value field. It is built on the popover + CSS-anchor pattern (the same visuals as `c-menu`'s panel), **not** on `c-dropdown`, and reuses only those popover visuals — never `c-menu-item` or the menu role/event contract.
_Avoid_: Combobox (reserve for the ARIA role, not the component name), typeahead, suggest, filter menu

**Search input**:
The text `<input role="combobox">` rendered inside `c-autocomplete`'s open panel that filters the options. Distinct from the **value field** (the readonly `c-input` trigger that displays the current selection). DOM focus stays in the search input while the panel is open; option highlighting is virtual (`aria-activedescendant`), never real DOM focus.
_Avoid_: Query field, filter box (use _search input_)

**Option label**:
The text naming one option in `c-select` / `c-autocomplete`: shown in the row, in the closed **value field** and in the option's **tag**, and what the **query** is matched against. Resolved by `optionLabel()` as the option's `name`, else the text of its **label region** (`c-option-value`), else its whole text; for an `items` entry, its `name` (ADR-0045). Distinct from **label**, the form control's own name.
_Avoid_: Option name (the `name` attribute is one source of it, not the concept), option text, display label

**Label region** (`c-option-value`):
The composed child a consumer wraps around the label text inside a `c-option`, so the option can carry more than its label (a description, an icon) without that content joining the **option label**. Its content is plain text; in `c-autocomplete` it is also where **match marking** happens. An option without it is rendered exactly as authored.
_Avoid_: Option value (it is the label, not the `value`; the tag name is historical), wrapper, title

**Query**:
The text narrowing a list — typed into the **search input** of `c-autocomplete` or `c-tree-select`, or set as `c-data-table`'s `query` — the narrowing criterion, distinct from the committed selected value. In the fields it resets to empty whenever the panel opens, and every change (the open-reset included) is announced via the `change:query` event; in **external** mode that event is the consumer's signal to refresh the options.
_Avoid_: Search term, filter string (one word for this concept — _query_), value (the query is never the selected value)

**Match marking**:
The `<mark part="match">` runs `c-autocomplete` draws around every occurrence of the **query** in an **option label** while a query is typed — inside the **label region** of a slotted option, or in an `items` entry's label; never in slotted markup that lacks the region. Matched literally and case-insensitively whatever the `filter` did, so a fuzzy filter can leave a row unmarked.
_Avoid_: Highlighting (that is the virtual active row, `aria-activedescendant`), search-term emphasis, bolding

**External** (mode):
The contract where the consumer owns a component's data operation — filtering, sorting, paging, typically because a server does the work: with the `external` prop set, the component renders the data it is given verbatim and only emits state-change events (`change:query`, `change:sort`, …) for the consumer to act on. Shared vocabulary of `c-data-table` and `c-autocomplete` (ADR-0029).
_Avoid_: Server-side mode (the owner need not be a server), no-filter (foreign Vuetify vocabulary), manual (TanStack's internal word)

**Trigger**:
The consumer-supplied element (typically a `c-button`) that opens an anchored overlay component — `c-menu`, `c-tooltip`, `c-popover`. Supplied by projecting it into the component's `trigger` slot, or by designating an element elsewhere in the document via the `trigger` prop (an ID or an element reference); the two routes are the same concept, not two kinds of trigger, and each component wires its usual opening interaction (click for `c-menu`/`c-popover`, hover/focus for `c-tooltip`) whichever route supplied it. Either way the component mirrors the relevant ARIA attributes (`aria-haspopup` / `aria-expanded` / `aria-description`) onto it but does not own it. A trigger that matches `:disabled` or carries `aria-disabled="true"` is disabled: its click and arrow keys open no `c-menu` or `c-popover`, and one already open closes when its trigger turns disabled, returning focus to it. `open` set by the consumer still opens. `c-tooltip` still shows on a disabled trigger, whose hint may say why it is disabled.
_Avoid_: Activator, anchor (the *anchor* is the internal positioning reference, a separate concept), toggle button, external trigger (*external* is reserved for the consumer-owned data-operation mode)

**Submenu**:
A nested second-level (or deeper) menu owned by a `c-menu-item`, authored via that item's `submenu` slot and revealed beside its parent. Opening a submenu does not select anything; it expands.
_Avoid_: Nested dropdown, flyout, child menu

**Separator** (`c-divider`):
A general-purpose `role="separator"` line dividing groups of content. Used to partition menu sections but not menu-specific. A **menu label** (`c-menu-label`) is the complementary heading for a group of items; a separator is the line between groups. Paints the `divider` semantic token — a translucent ink that reads on every **surface ladder** rung (ADR-0036); the token role deliberately takes the tag's name, not this concept's, and since ADR-0042 it also paints every **load-bearing hairline**.
_Avoid_: Spacer (the Stencil-era `c-spacer` flex-grow filler, removed in 4.x — not a visible rule), rule, hr

### Breadcrumb

**Breadcrumb** (`c-breadcrumb`):
The page-level navigation aid naming where the current page sits in a site's hierarchy: a row of **crumbs** from the top of the hierarchy down to the current page. Distinct from the tree select's **panel breadcrumb**, which climbs **levels** inside a panel.
_Avoid_: Breadcrumbs (the plural, as the component's name), trail, path bar, navigation path

**Crumb** (`c-breadcrumb-item`):
One entry of a **breadcrumb** or a **panel breadcrumb**, naming one step of the hierarchy. The tag name says *item*; the concept is a crumb.
_Avoid_: Breadcrumb item (the tag name, not the term), step, link, node

**Current crumb**:
The last **crumb** of a **breadcrumb**, naming the page the user is on. Always the last one, never a link, and marked as the current page for assistive technology; the consumer sets nothing to make it so.
_Avoid_: Active crumb, selected crumb, disabled crumb (a crumb has no disabled state)

**Crumb separator**:
The fixed decorative chevron (the Material Design `chevron-right` icon) between two crumbs. Not configurable and never announced; not a `c-divider`.
_Avoid_: Separator unqualified (that is `c-divider`), divider, delimiter

**Folded crumbs** / **Fold button** / **Fold panel**:
When a **breadcrumb**'s single row is too narrow, its middle crumbs fold away, the one nearest the first crumb first — the **current crumb** and the first crumb never fold. The **fold button** ("…") stands in their place, and the **fold panel** it opens lists them as links, a **transient list panel** (ADR-0067). Once nothing more can fold, the current crumb's label truncates, then the first crumb's.
_Avoid_: Trigger (that is the consumer-supplied element opening an overlay), overflow menu (it is not a menu), ellipsis, collapsed crumbs, hidden crumbs

### Tree select

**Tree select** (`c-tree-select`):
A single-value **value-selection** field for nested **items** of arbitrary depth, presented as a **stepped listbox**: its panel shows one **level** at a time with a **panel breadcrumb** for climbing back, and a whole-tree **search** while a **query** is typed (ADR-0047). Shares the **autocomplete**'s arrangement (readonly **value field**, in-panel **search input**) and emits the **value events**. Takes its data from the `items` property only.
_Avoid_: Tree view (a different pattern — expand/collapse in place, `role="tree"`), tree picker, cascader, nested select, hierarchical dropdown

**Stepped listbox**:
The arrangement in which a hierarchy is browsed one flat `role="listbox"` **level** at a time — activating a **branch** replaces the list with its children, the **panel breadcrumb** climbs back — rather than expanding items in place. `c-tree-select`'s panel arrangement (ADR-0047).
_Avoid_: Stepper (a form-wizard pattern), drill-down, miller / cascading columns (several levels visible at once)

**Branch** / **Leaf** (tree select):
The two kinds of **item** in a tree: a branch has children and descends when activated in **browse** mode; a leaf has none and commits when activated. A branch can be committed only under `allow-branch`, via the **select-branch row**. "Leaf" means no `children` array or an empty one.
_Avoid_: Node (the DOM sense everywhere else in this codebase), folder, parent/child as kinds (those are relations), category

**Heading level** (card titles):
The outline level, 1 to 6, at which a card's title is a heading (`heading-level`, 2 by default). The page chooses it, so cards nest in its heading outline.
_Avoid_: Level alone (the **Level** of a tree select is its depth)

**Level** (tree select):
The depth of an **item** in the tree, counted from 1 at the top. The **level list** is the panel's list of one level's items in **browse** mode. A consumer may name levels (`level-labels` — "Primary field", "Secondary field"); the names appear in the panel header.
_Avoid_: Depth (zero-based implementation word), tier, step, layer

**Path** (tree select):
An **item**'s chain of ancestors, root-first. Shown under each search result and above the label in the closed **value field**; carried on the emitted selection under `return-object`. Distinct from the **query**.
_Avoid_: Ancestry, trail, hierarchy, parents

**Panel breadcrumb** (tree select):
The row of **crumbs** at the top of the tree select's panel naming the current **path** — a **root crumb** ("All") followed by one crumb per ancestor — each of which climbs back to that **level**. A navigation aid inside the panel, separate from the page-level **breadcrumb** component; its parts keep the names `breadcrumb` and `crumb`.
_Avoid_: Breadcrumb unqualified (that is `c-breadcrumb`), back button (there is none), path bar, trail

**Browse** / **Search** (modes, tree select):
The two panel modes: **browse** while the **query** is empty (the **level list** under the **panel breadcrumb**), **search** while a query is typed (a flat list of matches from the whole tree, each with its **path**). Clearing the query returns to the remembered level.
_Avoid_: Stepper mode, navigate, filter mode (the query narrows nothing in browse mode)

**Select-branch row** (tree select):
The pinned first row of a **level list** inside a **branch**, present only under `allow-branch`, that commits the branch itself ("Select Natural sciences"). Like the **select-all row** it carries no value of its own and is not an item; it is the only way to commit a branch while browsing.
_Avoid_: Select affordance, "select this level" button, row action

### Date picker

**Date picker** (`c-date-picker`):
A **value control** for a calendar date — or, under `range`, a start and an end — whose **value field** is typeable — typing follows an **input mask** derived from its `format` — while the calendar panel is an aid, opened by its calendar button or Alt+↓ and never by typing (ADR-0058, ADR-0059). The value is an ISO `YYYY-MM-DD` string, whatever the displayed `format` (ADR-0057); under `type="month"` it is an ISO `YYYY-MM` month and the panel holds no **day grid** (ADR-0063). Emits the **value events**. Distinct from `c-text-field type="date"`, the native browser input.
_Avoid_: Datepicker, calendar (the grid inside it), date field, date input (the native one)

**Day grid**:
The date picker's `role="grid"` of one **displayed month**'s days, a week per row starting on `first-day-of-week`. Real DOM focus lives on one day at a time; arrows move by day and week.
_Avoid_: Calendar (the whole panel), month view, cells

**Displayed month**:
The month the **day grid** currently shows — not the selected date; paging changes it and picks do not. Announced to consumers as `change:month` (`'YYYY-MM'`), including when the panel opens.
_Avoid_: Current month (that is today's), view month, page

**Month list** / **Year list**:
The in-panel listboxes the date picker swaps in for the **day grid** when its month or year control is pressed; picking returns to the grid. They replace the panel body — no nested popover opens. Under `type="month"` the panel holds neither: it runs the **month step** and **year step** instead.
_Avoid_: Month/year dropdown, picker, menu

**Month step** / **Year step**:
The two labelled lists of the date picker under `type="month"`: the month first, then the year — twice under `range`, as the start's and then the end's. A finished step collapses to a summary row that returns to it.
_Avoid_: Wizard, stage, page

**Pending start**:
In `range` mode, the first day (or, under `type="month"`, the start's month and year) picked in the panel before the second completes the range: shown and announced, never emitted, discarded if the panel is dismissed. In the **fullscreen panel** it is the first half of a **pending value**.
_Avoid_: Half range (that is a committed `{ start, end: null }`, which only typing produces), anchor date, first click

**Pending value**:
What a date, time or colour picker's **fullscreen panel** holds between its picks and the **Done button** — a date, a range, a month, a time or a colour: shown selected in the panel, never emitted, and discarded by every other way out (the close control, Escape, crossing the **narrow viewport** threshold). A range's **pending start** is its first half. The anchored panel has none: there a pick commits.
_Avoid_: Draft (nothing is kept for later), selection, staged value

**Range band**:
The `primary-subtle` strip joining the start and end days in the **day grid** — the committed range, or the preview from a **pending start** to the hovered or focused day. Disabled days inside it keep their disabled look.
_Avoid_: Highlight (the virtual active row elsewhere), selection, span

**Today button** (date picker):
The opt-in (`show-today`) button in a row under the date picker's calendar body that picks today, exactly as pressing today's cell would — committing and closing, or under `range` becoming the **pending start** or completing the range. Under `type="month"` it reads "This month" and picks the current month. Shown disabled when today cannot be picked. In the **fullscreen panel**, where a press on a cell only selects, it makes today the **pending value**.
_Avoid_: Reset (that is a form reset to the default value), go-to-today (it commits, not navigates), shortcut

**Done button** (date, time and colour picker):
The filled button ending the row under the body of a date, time or colour picker's **fullscreen panel**: it commits the **pending value** and closes — the panel's only commit. A **swatch-only** colour picker has none. Disabled while a pick is half done (a **pending start**, a month without its year); with no pick it changes nothing.
_Avoid_: OK, Save, Apply, confirm button, submit

**Bad input**:
The state of a **date picker**, **time picker** or **colour picker** after committing text that names no enabled value — unparseable, disabled or out of range: the text stays as typed, the value is `null`, and the host exposes `:state(bad-input)` and `badInput`. A colour picker reaches it only through unparseable text: a colour outside sRGB is mapped into it, not rejected. A fact the component reports, not a verdict — the consumer decides whether it is an error and writes the **error message**; only a **validating form** counts it against a submit. Only typing produces it; a pick in a panel never does.
_Avoid_: Invalid date / invalid time (validity is the consumer's judgement), parse error

### Time picker

**Time picker** (`c-time-picker`):
A **value control** for a time of day — or, under `range`, a start and an end — built like the **date picker**: a typeable **value field** masked from its `format`, and a clock panel opened by its clock button or Alt+↓, never by typing. The value is an ISO `HH:mm` string on a 24-hour clock whatever the displayed `format` (`HH.mm`, `h:mm a`); no seconds, no date, no timezone.
_Avoid_: Timepicker, clock (the panel), time field, time input (the native `<input type="time">`)

**Time column**:
One of the time picker panel's side-by-side `role="listbox"` columns — hour, minute, and the AM/PM **period** in a 12-hour `format`. Each is one tab stop; selection follows focus, so moving in a column picks — a commit in the anchored panel, a change to the **pending value** in the **fullscreen panel**.
_Avoid_: Wheel, spinner, drum, list

**Period** (time picker):
AM or PM in a 12-hour `format` — the `a` token and the third **time column**.
_Avoid_: Meridiem, day period (that is `Intl`'s name), suffix

**Minute step**:
The spacing of the minute **time column**'s rows (`minute-step`). It shapes the column only: a typed minute off the step commits as typed and shows as an extra row — never **bad input**.
_Avoid_: Interval, increment, granularity

**End switch** (time picker):
In `range` mode, the Start | End toggle above the **time columns** choosing which end the columns edit. Each end commits on its own — the time picker has no **pending start** — except in the **fullscreen panel**, where both ends wait in the **pending value** for the **Done button**.
_Avoid_: Tabs, range toggle

**Now button** (time picker):
The opt-in (`show-now`) button in a row under the **time columns** that commits the current time, to the exact minute whatever the **minute step**, and closes the panel — the anchored time panel's one commit that closes. In the **fullscreen panel** it sets the **pending value** instead. Under `range` it sets the end the **end switch** selects. Shown disabled when now is outside `min`/`max`.
_Avoid_: Reset, current time button, shortcut

**Overnight range**:
A time-picker range whose end is earlier than its start (`22:00`–`06:00`): a valid value spanning midnight, not **bad input** and never reordered. Distinct from `min` > `max`, which is an invalid constraint, not a wrap.
_Avoid_: Reversed range, negative range, wrap-around

### Colour picker

**Colour picker** (`c-color-picker`):
A **value control** for one colour, built like the **date picker**: a typeable **value field** that takes any CSS colour and commits it in the picker's **notation**, and a panel opened by its **colour button** or Alt+↓, never by typing (ADR-0070). The value is a string in that notation, `null` when empty; every colour it holds is 8-bit sRGB, with alpha only under `alpha` (ADR-0069). Distinct from the native `<input type="color">`.
_Avoid_: Colorpicker, colour input / colour field (the native one), colour well

**Notation**:
The CSS syntax a **colour picker**'s value and field text are written in — `hex`, `rgb` or `oklch`, set by its `format`. Each notation spells the same 8-bit colour at the fewest decimals that round-trip, so changing notation never moves the colour.
_Avoid_: Format (the prop's name, and the date and time pickers' display pattern), colour space (every colour here is sRGB; oklch is a spelling), rgba (the legacy alias of `rgb`)

**Notation switch**:
The HEX | RGB | OKLCH toggle row in the colour picker's panel choosing which **channel editor** shows. A view only — it never changes the value or its notation.
_Avoid_: Format toggle, mode switch, tabs

**Channel editor**:
The panel's labelled inputs for one **notation** — a single hex box, R G B, or L C H — plus A under `alpha`. The **fullscreen panel**'s only text entry.
_Avoid_: Inputs (unqualified), sliders

**Colour area**:
The panel's saturation × brightness square at the current hue — one Tab stop whose arrow keys move both axes.
_Avoid_: Canvas, palette, gradient, 2D slider, colour field

**Colour comparison**:
The strip in the colour picker's panel showing its **original colour** — the value it held when the panel opened — beside the colour the panel holds now: the value, or the fullscreen panel's **pending value**. A click on the original restores it. Absent when the panel opened empty, and under **swatch-only**.
_Avoid_: Preview, before/after, old/new swatch (a **swatch** is a predefined colour)

**Colour button**:
The trailing button of the colour picker's field, painted with the current colour, that opens the panel.
_Avoid_: Swatch (a swatch is a predefined colour), chip, preview, trigger (the consumer-supplied element)

**Swatch**:
One predefined colour a consumer offers through `swatches`, named by its `name` — else its spelled value — for assistive technology and in a **swatch-only** field. Suggestions beside the free picker by default.
_Avoid_: Preset, palette (the design system's whole ramp set), sample, chip

**Swatch-only** (mode):
The colour picker under `swatches-only`: the field is readonly and opens the panel like `c-select`'s, the panel holds only the swatch grid, and a pick commits and closes in every layout — no **Done button**.
_Avoid_: Restricted mode, preset mode, palette mode

### File upload

**File upload** (`c-file-upload`):
A **value control** holding a list of **file entries** — files the user adds by dropping them on it or choosing them through its **drop zone**, and server files the consumer supplies. It never sends a byte itself: with an **upload function** it uploads each added file through it and shows the progress; without one it only holds the files (ADR-0071).
_Avoid_: Uploader, file input (the native `<input type="file">`), dropzone

**File entry**:
One file a **file upload** holds — picked by the user, or a server file the consumer supplies — with its name, size, **upload status** and, once uploaded, the upload function's result. Identified by its `id`, which the component generates for a picked file and the consumer supplies for a server file.
_Avoid_: Item (an `items` entry), attachment, upload, file (the browser's `File`, which an entry may carry)

**Upload status**:
Where a **file entry** stands: `local` (held, not sent: no **upload function**, or a `manual` field not yet started), `queued` (waiting for one of three upload slots), `uploading`, `done` (sent, or a server file) or `error` (the upload function rejected).
_Avoid_: State (custom states are host-level), pending (that is the **pending value**)

**Upload function**:
The consumer's `upload` property, which a **file upload** calls once per file with a progress callback and an abort signal. It owns the transport; the file upload owns the queue, cancel and retry. Assigning one queues every `local` entry — unless the field is `manual`, which holds added files until the consumer starts them, and holds the files added after that start again.
_Avoid_: Handler, custom request, action (a URL prop this library deliberately lacks)

**Drop zone**:
The **file upload**'s dashed target, which is also the button that opens the file dialog — a large zone, or a **control height** row under `compact`. The whole component accepts a drop; the zone shows it.
_Avoid_: Dropzone, drop area, drag area

**Rejected file**:
A file a **file upload** refuses — it breaks `accept`, `max-size` or `max-files`, is a folder, or is a file the upload already holds. Shown as a closeable row with its reason until the list next changes, announced, and reported by the `reject` event; never a **file entry**.
_Avoid_: Invalid file (validity is the consumer's judgement), error entry (an entry whose upload failed)

### Layout

**Dashboard layout** (`c-main`):
The default arrangement `c-main` gives its slotted layout components: the **toolbar** spanning the top, the **side navigation** down the left, the **page** filling the rest. The document is the scroll container; the toolbar and the desktop side navigation are **pinned** by default, and the layout grows with the page's content (ADR-0051). `disable-layout` opts out and leaves `c-main` a plain column.
_Avoid_: App shell, frame, chrome, grid (the mechanism, not the concept)

**Toolbar** (`c-toolbar`):
The app-wide bar at the top of the **dashboard layout** holding the logo, service name and global actions. **Pinned** by default; **static** puts it in flow so it leaves with the page.
_Avoid_: App bar, header, navbar, fixed toolbar (it is no longer CSS-fixed)

**Banner** (dashboard layout):
A full-width message strip the consumer slots above the **toolbar** (`slot="banner"`): a service notice, an environment warning. It scrolls away with the page and the toolbar pins in its place. The same sense as `c-data-table`'s select-all banner: a strip carrying a message and, at most, an action. Not a landmark.
_Avoid_: the ARIA `banner` landmark (that is the site header region, i.e. the toolbar), header, notification (transient; that is a toast), alert (the component that may fill the slot)

**Page** (`c-page`):
The routed-content region of the **dashboard layout**, with an optional footer slot at its bottom edge. It grows with its content and never scrolls on its own; the document does.
_Avoid_: Content area, view, scroll container (the Stencil-era and early-4.0 behaviour)

**Side navigation** (`c-side-navigation`):
The **dashboard layout**'s left-hand menu — section titles, items and their sub-items. Its box is the **drawer**; below the items sits the **bottom slot**. On desktop `c-main` pins it beneath the **toolbar**; on mobile it is a slide-in panel over the page.
_Avoid_: Sidebar, side menu, nav bar, menu (the command-menu component)

**Current** (side navigation):
The mark on the item, or sub-item, of the page shown (`current`, announced as `aria-current="page"`). The page sets it from the route it shows — the navigation never moves it on a click, since a router can cancel the navigation. Until 5.0 the 3.x `active` still sets it on an item without sub-items (**deprecated**).
_Avoid_: Active (the 3.x prop, which also meant expanded on a parent; **active** is a button's pressed state), selected

**Expanded** (side navigation):
A parent item's open state (`expanded`, `aria-expanded`): its sub-items show and join the Tab order. The navigation writes it as parents open and close, one top-level parent at a time; a page sets it only to open one initially, or to open the parent of the **current** sub-item. Until 5.0 the 3.x `active` still sets it on a parent (**deprecated**).
_Avoid_: Active, open (the drawer's state on mobile)

**Drawer** (side navigation):
The side navigation's box: on desktop a **pinned** column whose item list scrolls on its own, on mobile the slide-in panel. `autoheight` is its standalone viewport-high state, inert inside `c-main`.
_Avoid_: Panel (transient surfaces), sidebar

**Bottom slot** (side navigation):
The region below the items (`slot="bottom"`) for a trailing action such as sign-out. It stays at the drawer's bottom edge — the viewport's on desktop, the panel's on mobile — while the items scroll above it; it is not a menu item and never needs the menu scrolled to be reached.
_Avoid_: Footer (that is `c-page`'s slot), drawer footer, sticky button

**Pinned**:
Stuck to an edge of the scroll viewport while the surrounding content scrolls: the **toolbar** and the desktop **side navigation** in the dashboard layout, a **pinned column**, the **select-all row**. The concept; CSS `position: sticky` is one way to implement it.
_Avoid_: Sticky (the mechanism; as a term reserved for data-table header/footer rows), fixed (a different mechanism the toolbar no longer uses), frozen

**Static** (toolbar):
The **toolbar**'s opt-in in-flow state (`static`): the bar is ordinary content at the top of the page and leaves the viewport as the page scrolls. The opposite of **pinned**. Named for the behaviour, not the CSS keyword (the bar is positioned `relative` to keep its stacking).
_Avoid_: Relative (the retired 3.x host-class switch), in-flow, unpinned, hidden (nothing hides it)

### Overlays

**Tooltip** (`c-tooltip`):
A non-interactive text hint shown on hover or keyboard focus of its **trigger**, painting the **inverted surface** (ADR-0032). It never contains focusable content — interactive floating content is a **popover**'s job (ADR-0033). Its content reaches assistive tech as an `aria-description` mirrored onto the trigger, not via `aria-describedby` (ID references cannot cross the shadow boundary, ADR-0033).
_Avoid_: Hint, title (the native attribute), popup

**Popover** (`c-popover`):
The click-opened, **non-modal** interactive surface component anchored to its **trigger** — light-dismissed, never trapping focus (ADR-0033); blocking flows go to `c-modal`, plain hints to `c-tooltip`. Distinct from the lowercase *native popover*, which is the browser mechanism: any element put in the **top layer** via the Popover API (menu panels, autocomplete panels, and tooltips are all native popovers; only `c-popover` is the Popover *component*).
_Avoid_: Flyout, popup, overlay (as a name for this component)

**Toast** (`c-toast`, an **internal** tag):
A passive, transient notification — an operation result, background progress — that the `c-toasts` container creates from a message and shows against one edge of the viewport, painting the **inverted surface** (ADR-0032). It closes itself when its timer runs out unless it is *persistent*, and the timer waits while a pointer hovers or presses it. The user closes it with its close button or a **swipe dismiss**; a *custom* toast (slotted content) and an *indeterminate* one (ongoing work) have no close button. When a toast arrives or leaves, the toasts around it glide into their new places (ADR-0073).
_Avoid_: Notification (the general idea), snackbar (Material's name), alert (that is `c-alert`, the in-page message)

**Contained** (`c-toasts`):
The toast stack's in-container state (`contained`): it sits in its nearest positioned ancestor instead of the viewport, and so loses the guarantee to paint above an open modal. `position` places the stack either way. Named for the behaviour, not the CSS keyword, as **static** is; until 5.0 the 3.x `absolute` still sets it (**deprecated**).
_Avoid_: Absolute (the 3.x prop and the CSS keyword), inline, embedded

**Light dismiss**:
Closing a transient surface — a **transient list panel**, `c-popover`, a **fullscreen panel** never — because the user pressed *and released* the pointer outside it, mirroring the native Popover API's rule. A press alone is not a dismissal: a scroll or drag that starts outside the surface leaves it open. Escape is a separate close path, not light dismiss. Modals have their own **dismissable** contract (backdrop click and Escape together) and are not light-dismissed.
_Avoid_: Click-outside / outside click (the trigger is the press-release pair, and it works for touch), auto-close, blur-close

**Swipe dismiss**:
Closing a **toast** by dragging it sideways, with any pointer, and letting go past a third of its width or with a quick flick; anything less springs it back (ADR-0073). It is a second path to the close button, never the only one, so only a toast with a close button takes it. A vertical drag stays with the page.
_Avoid_: Dismissable (the modal property), drag to dismiss, flick, light dismiss (a press and release outside a surface)

**Popover chain**:
The ordered set of currently open `c-popover`s, each logically nested in the one before it — a popover joins the chain when its **trigger** sits inside an open popover's panel, and replaces the chain otherwise, so siblings never coexist. Escape peels the innermost popover, one per press; light dismiss closes every popover that does not logically contain the pointer event; closing a popover closes its descendants. Containment is logical (the trigger relationship), not DOM ancestry — a popover whose host lives elsewhere still chains under the popover holding its trigger. Distinct from the **modal stack**: chain members below the innermost stay interactive, nothing goes inert.
_Avoid_: Popover stack (reserve _stack_ for the modal stack's inert-lower-layers contract), nested popups

**Top layer**:
The browser-managed paint layer above every author stacking context — nothing an author z-indexes can paint above it, and while a *modal dialog* occupies it the rest of the document is inert. In this library only **transient** surfaces live there, as native popovers: the menu family, the autocomplete, tree-select, date-picker, time-picker and colour-picker panels, `c-tooltip`, and `c-popover` (ADR-0008). Modals deliberately do **not** (ADR-0014) — a top-layer modal would paint over and inert the toasts.
_Avoid_: Overlay (an overlay is any floating surface; the top layer is a specific browser mechanism), portal

**Transient list panel**:
The floating list surface a component reveals on demand and closes on dismissal — a `c-menu` or **submenu** panel, `c-dropdown`'s listbox behind `c-select`, `c-autocomplete`'s options list, `c-tree-select`'s level and results lists, `c-date-picker`'s **month list** and **year list**, `c-breadcrumb`'s **fold panel**, `c-color-picker`'s swatch grid. It lives in the **top layer**, hides its scrollbar and shows a **peek** (ADR-0043). Persistent scroll containers (data table, side navigation, page, card) are not transient list panels; `c-popover`'s panel is transient but carries no list.
_Avoid_: Dropdown (the component), menu (the component), popup, overlay, flyout

**Peek**:
The half-visible last row of an overflowing **transient list panel** — a `c-menu` or **submenu** panel, `c-dropdown`'s listbox behind `c-select`, `c-autocomplete`'s options list, `c-tree-select`'s level and results lists, `c-date-picker`'s **month list** and **year list**, `c-breadcrumb`'s **fold panel**, or `c-color-picker`'s swatch grid. Those panels hide their scrollbar, so the peek is the sole cue that more rows follow: an overflowing panel always ends at a row's midpoint (the `itemsPerPage`-th row where that prop caps the list, otherwise the last row under the panel's ceiling), never on a row boundary. Persistent scroll containers (data table, side navigation, page, card) keep native scrollbars and have no peek; `c-popover` has no scroll container at all.
_Avoid_: Scroll hint, teaser, fade / scroll shadow (a peek is never a gradient), affordance

**Fullscreen panel**:
The viewport-filling layout a value-selection field's **transient list panel** — `c-dropdown`'s listbox behind `c-select`, `c-autocomplete`'s panel, `c-tree-select`'s panel, `c-date-picker`'s calendar panel, `c-time-picker`'s and `c-color-picker`'s panels — adopts on a **narrow viewport**: instead of anchoring under the **value field**, the panel covers the whole viewport — and keeps covering it while the on-screen keyboard is up, only its content shrinking to the part of the screen the keyboard leaves — opening with a **heading row** — the field's label as the panel's **heading** plus a close control — above the **search input** (where the component has one) and the list — or, in `c-date-picker`, the **day grid**. The anchored layout and the fullscreen panel are one panel in two layouts, never two components; menus, tooltips and `c-popover` have no fullscreen panel.
In the date, time and colour pickers the panel ends in a row holding the **Done button**, and the close control discards the **pending value**; elsewhere — a **swatch-only** colour picker included — the close control only closes.
While it is open the page behind it is inert and scroll-locked (toasts excepted), yet it is not a `c-modal`: it joins no **modal stack** and paints no backdrop. Its list is bounded by the viewport, not a ceiling, so it has no **peek** — the screen edge is the cue that more rows follow.
_Avoid_: Mobile mode / mobile menu, sheet (a partial-height bottom surface), modal / dialog (see above), takeover

**Control height**:
The one resting height every operable row-level control shares so they line up in a form row and a toolbar: the `default` **field box** of `c-input` (behind `c-text-field`, `c-select`, `c-autocomplete`, `c-tree-select`, `c-date-picker`, `c-time-picker`, `c-color-picker`), the `default` `c-button`, the `c-button-group` frame, a `c-tab` and the `compact` **drop zone** — 52px, tall enough for `c-tree-select`'s two-line **path** + label value without the field growing on selection. It is a single shared spacing value, never a per-component literal; `small` (36px field, 28px button) and `large` (60px button, the **toolbar** height) are the steps around it.
_Avoid_: Field height (only one of the four users), input height, row height (a table's)

**Narrow viewport**:
The state of the *window* being narrower than the library's single shared threshold — the one condition under which a value-selection field opens a **fullscreen panel**. Measured on the viewport, never on a component's own box: the `mobile-breakpoint` widths of `c-table`, `c-tabs` and `c-login-card`, `c-side-navigation`'s consumer-set `mobile` switch and `c-table`'s `updateMobileLabels()` concern compact *component* layouts, a different concept, and keep their grandfathered names.
_Avoid_: Mobile (names the device, not the state; grandfathered only as those prop and method names), phone, small screen, breakpoint (the threshold is one value, not a scale of them)

**Stacking band**:
A library-owned paint-order range that overlay surfaces are assigned to: page content sits below the **modal stack**'s band, toasts sit in a band above it, and the **top layer** sits above everything. Bands are internal — consumers do not interleave with them. Distinct from the **surface ladder**, which is the *colour* elevation model: a modal paints `surface-overlay` regardless of which band it occupies.
_Avoid_: z-index scale (the band is the concept; a z-index is its implementation), layer

**Modal stack**:
The ordered set of currently open `c-modal`s. Only the topmost — the **active modal** — is interactive; it owns the **backdrop** and receives Escape. Everything below it (page and lower modals alike) is inert. Toasts are exempt: they stay above and interactive regardless of the stack.
_Avoid_: dialog stack, open modals (use _modal stack_ when the ordering/activeness matters)

**Active modal**:
The topmost member of the **modal stack** — the only modal the user can interact with at any moment. Opening a new modal makes it the active one; closing it re-activates the one beneath.
_Avoid_: current modal, focused modal (focus is a consequence, not the definition)

**Backdrop**:
The single dimming overlay rendered directly beneath the **active modal**, painting the `scrim` colour role. There is exactly one visible backdrop no matter how deep the modal stack is. The `scrim` token is the colour it paints with, not the element.
_Avoid_: Scrim (that is the colour token), dimmer, overlay, `::backdrop` (the retired native pseudo-element)

**Dismissable**:
A modal property governing the backdrop click: a dismissable modal closes on a click outside its dialog, a non-dismissable one responds with a nudge animation instead. Escape is not part of it — Escape closes every modal, as it closes a native dialog. A **toast** is not dismissable in this sense: it closes by its button or a **swipe dismiss**.
_Avoid_: persistent (the inverse framing; canonical axis is _dismissable_), closable

**Closeable**:
Showing a close button of its own that removes or hides the surface: a `c-tag` and a `c-alert` fire `close` when it is pressed, and `c-toasts` fires it for a toast; a **rejected file** row just leaves the list. A different concept from **dismissable** — a modal's light-dismiss gestures — so a non-dismissable modal can still hold a close button.
_Avoid_: Dismissible (the alert's former prop), removable, closable (one spelling: _closeable_)

### Progress & loading

**Progress bar** (`c-progress-bar`):
The linear progress indicator: a **bar** along a **progress track**, with an optional details line. **Determinate**, or **indeterminate** with a looping sweep for work of unknown duration.
_Avoid_: Linear progress, progress line, bar (that is its value-showing part)

**Progress track**:
The ground a progress indicator's **bar** grows along: the recessed `surface-muted` pill of a **progress bar** or ring of a **progress circle**, with no edge of its own. Stamped as the `track` part; a `c-file-upload` row's is its `progress` part. Not a **track**: it holds no choices and carries no hairline.
_Avoid_: Track (unqualified — that is the button group's well), rail, background, well

**Bar** (progress):
The element of a progress indicator that shows the value — the fill along a **progress track**, the arc of a **progress circle**, and while indeterminate the looping sweep. Stamped as the `bar` part; a `c-file-upload` row's is its `progress-bar` part.
_Avoid_: Fill (a role's painted background — the bar paints the `primary` one), indicator (selection controls, and the tabs' **sliding indicator**), value (the number), progress (the whole component)

**Progress circle** (`c-progress-circle`):
The circular counterpart of `c-progress-bar`, for **determinate** progress only — it always renders a known value and has no indeterminate mode. Unknown-duration waiting is the **spinner**'s job; the boundary is the axis (known value vs pure activity), not the shape.
_Avoid_: Progress circular (Vuetify vocabulary), progress ring, spinner (that is the indeterminate indicator), donut (dataviz vocabulary)

**Spinner** (`c-spinner`):
The circular **indeterminate** activity indicator — motion with no value. The only circular unknown-progress surface (a **progress circle** never spins); also the primitive other components embed for their busy states.
_Avoid_: Loader (that is the overlay component), circular progress, indeterminate progress circle

**Loader** (`c-loader`):
The container-covering overlay (scrim + **spinner** + optional message) that blocks a region while it loads. Not a synonym for the spinner it contains, nor for a progress component.
_Avoid_: Spinner (the primitive inside it), overlay (any floating surface), progress (a loader shows no value)

### Styling

**Part**:
A named, publicly overridable region of a migrated component's shadow DOM (e.g. `root`, `content`, `description`). The curated public set per component — not every internal node; purely internal regions (loader, spinner, ripple) are styled via the component's own `tailwind-variants` slots but are **not** parts and carry no `part=` attribute. Identified by a flat, logical name (not BEM) stamped as the element's `part="<name>"` attribute; `::part()` against these names is the **sole** consumer customization API (ADR-0006), so a component's part set is its customization contract.
_Avoid_: Slot (a slot is a content-projection hole, a part is a stylable element), element, node, section

**Custom state**:
A host-exposed `ElementInternals` state (`checked`, `indeterminate`, `disabled`, an accordion item's `expanded`, the date picker's `bad-input`, a masked text field's `incomplete`, a number field's `out-of-range`, a file upload's `drag-over`) a consumer selects with `:state(...)` to write per-state `::part()` rules (ADR-0035). The selector-side counterpart of **parts**: parts name *where* a rule applies, custom states name *when*. Curated public API like the part set, documented per component with `@cssstate` and listed in the **manifest**. Only otherwise-invisible internal state is exposed — consumer-set props (`invalid`, a standalone `disabled`… ) are not mirrored.
_Avoid_: Attribute (nothing is stamped on the host), state class (no class exists), reflected prop

**Indicator** (selection controls):
The state-showing visual control of a selection control — the checkbox box, the radio ring with its dot — stamped as the `indicator` part. NOT the circular hover/ripple surface around it (that is purely internal, carries no part). Distinct from the **sliding indicator**, which is tabs-only.
_Avoid_: Box/ring (implementation shapes; indicator is the concept), ripple surface (internal), icon

**Mark** (`c-checkbox`):
The glyph revealed inside an **indicator** when it has something to show — the check or the indeterminate bar — stamped as the `mark` part. Draws with `currentColor`, so one `color` recolours it. The radio's dot is not a mark: it is part of the indicator itself (its `::after`).
_Avoid_: Check(mark) only (it also renders the indeterminate bar), icon (not slottable, not an icon component)

**Focus ring** (selection controls):
The 2px keyboard-focus halo around a selection control's **indicator**, drawn by the indicator's own `::before` with `currentColor`, so it always matches the indicator's colour — including a consumer's `::part(indicator) { color }` (ADR-0039). Circular and 42px-scale like the ripple surface it visually encloses, but it belongs to the indicator, not the surface; hover tint and ripple stay on the internal colour. Not a **part**.
_Avoid_: Outline (the CSS property, not the concept), ring (the semantic token role / the radio indicator's shape), focus outline

**Keyboard modality**:
Whether the latest press a component saw was a key — any key, Alt, Ctrl and Meta chords included — rather than a pointer press. A panel that moves focus by script (the **day grid**, a **time column**, the colour picker's swatch grid) rings the new focus under keyboard modality and otherwise leaves the browser's own `:focus-visible` heuristic to decide.
_Avoid_: Focus-visible (the CSS pseudo-class, whose browser heuristics ignore chords and carry a mouse focus through script focus), keyboard mode

**Reduced motion**:
The OS-level `prefers-reduced-motion: reduce` preference, which every component honours without an opt-in (ADR-0057). CSS transitions go instant through one rule in the shared utility sheet; decorative keyframes (panel drop-ins, the loader message's rise, the modal's open and close) stop; scripted motion (the ripple, smooth strip scrolling, the tabs indicator) reads `prefersReducedMotion()` at the moment it runs. Activity indicators — the spinner, indeterminate progress, the toast timer — keep moving because the motion is the information. A fade is not movement, so the toast's short cross-fade stays.
_Avoid_: Animations off, disable-animation (that is c-tabs' own prop, one input to the same decision), motion-safe

**Accordion frame** (`c-accordion`):
The single hairline outline that collapsed accordion items stack into: the items sit flush with no gap, share one border line per edge, and only the ends of a run round off. An expanded item lifts out of the frame — its own primary outline, a faint primary wash, an inset accent bar on the leading edge and 8px of space above and below — splitting the frame into two runs whose facing ends round off (ADR-0058). Each item works out its place in the frame from its light-DOM siblings, so a hand-placed run of items frames itself too.
_Avoid_: Accordion border, card stack, outlined (that is the separate `outlined` prop's inset ring)

**Root element**:
The single styled element a migrated component renders directly inside its shadow root, carrying all visual Tailwind utilities. The host (`<c-button>`) itself is layout-only (one shared `:host` rule) and passes the **page typography** through untouched; visual styling lives on the root element, which is the `root` part.
_Avoid_: Host (the host is the custom element; the root element is its first child), container, wrapper

**Page typography**:
The typeface, line height and font features the consumer's page sets, which every component and the content slotted into it inherit, as native elements do. A component pins typography only where its design calls for it (a button label's size, an alert message's size and leading). A consumer retypes a component by setting the property on the `c-*` element itself. The library ships no font and no font token.
_Avoid_: Brand font, system font, `--c-font-family` (removed), font reset

**Icon slot** (`c-button`, `c-icon-button`, `c-menu-item`, `c-accordion-item`, `c-breadcrumb-item`, `c-status`):
The place a component takes an icon from the consumer: the `icon` slot, or `c-icon-button`'s own content. The component sizes the icon to its own design (a small button's icon is smaller than a default one's), so a `c-icon` there leaves `size` unset. A `c-icon` that does set `size` keeps it, for a glyph that looks too small or too large at the component's size. The exception is a **status pill**, whose **marker** halo is a fixed box and sizes any icon in it. A plain `<svg>` or `<img>` is sized the same.
_Avoid_: Prefix, leading slot, icon prop (there is none; `c-icon-button`'s `path` draws its own fixed-size icon)

**`override` prop** (retired):
A removed customization prop (ADR-0006). Historical only — consumer restyling goes through `::part()`; do not reintroduce per-component class props.
_Avoid_: using this term for anything current

**Pre-upgrade window**:
The period between HTML paint and a component's custom-element registration, during which the tag is an inert unknown element and only its slotted light DOM can render. Exists in any server-rendered or static page; ends when the consumer's JS registers the tags.
_Avoid_: FOUC (names the symptom, not the period), hydration gap (nothing hydrates — elements upgrade)

**Pre-upgrade placeholder**:
The document-level CSS shipped with the design tokens that hides a component's raw light DOM during the **pre-upgrade window**. Generic for every component tag; a small set of components with a fixed resting geometry (the form-field shells, `c-radio`) additionally reserve it as explicit exceptions.
_Avoid_: Skeleton (implies a painted stand-in; the placeholder paints nothing), loading state (that is a component's own post-upgrade concern)

**Fail-open reveal**:
The safety valve on the **pre-upgrade placeholder**: a component still unregistered after a fixed delay becomes visible again in its raw form, so a page whose JS never arrives degrades to readable unstyled content instead of staying blank. Purely CSS-driven — it must work precisely when JS is what's missing.
_Avoid_: Timeout fallback (vague), graceful degradation (the general principle, not this mechanism)

### Theming & dark mode

**Palette token**:
A raw brand-ramp custom property — one hue at one fixed step, e.g. `--c-primary-600`, `--c-white`. Mode-independent: its value is a brand constant that does **not** change between light and dark. Components must **not** author directly against palette tokens for any colour that flips between modes; those go through a **semantic token**. (Source of truth is the library's own style-dictionary token pipeline.)
_Avoid_: Colour token, theme token (a palette token is the mode-independent ramp value; a semantic token is the mode-dependent role)

**Semantic token**:
A role-named custom property whose value **resolves to a different palette token in light vs dark mode** — e.g. `--c-surface`, `--c-on-surface`, `--c-primary`. The CSS variable carries the `--c-` namespace prefix (like palette tokens, to avoid clobbering consumer custom properties); the Tailwind utility drops it (`bg-surface`, `text-on-surface`, `bg-primary`). This is the layer dark mode switches; components author against the semantic utilities so a mode change re-themes them with no per-component dark variants. Declared at the document root and re-declared at every **mode scope** (so it inherits across shadow boundaries) and mapped into Tailwind via `@theme inline` (`--color-surface: var(--c-surface)`) so the utility resolves inside shadow roots. The role set keeps the existing CSC brand/status names (`primary`, `secondary`, `accent`, `success`, `info`, `warning`, `error`, `link`) — now mode-aware — and **adds** neutral roles (the **surface ladder**, `on-*` foregrounds, `border`, `divider`, `ring`). Error text on a surface is its own foreground, `on-surface-error`, apart from the `error` fill: in dark mode the fill is a red too vivid to read as text. Text on a role's tint takes that tint's `on-<role>-subtle`, never the role itself, and a filled role's hover moves away from its label: darker under a white label, lighter under a dark one. **Direct palette-step utilities (`bg-primary-600`, `text-white`) are forbidden in component SFCs** (CI-guarded); every component colour flows through a semantic token, so a stray palette-step utility is a build failure rather than a latent dark-mode bug.
_Avoid_: Role token, alias token, palette token (a semantic token points *at* a palette token; it is not itself a ramp value)

**Surface ladder**:
The mode-aware neutral background roles ordered by elevation: `surface` (page background), `surface-raised` (cards/panels), `surface-overlay` (floating layers — popovers, menus, modals), and the **inverted surface** (`surface-inverted`, maximum-emphasis transient layers — toasts, tooltips). In light mode the first three are all near-white and depth reads from shadow; in dark mode each step is progressively lighter so elevation reads **without** relying on shadows. The inverted tier flips instead of climbing — see **Inverted surface**. Below `surface` sit two recessed rungs — `surface-muted` (subdued in-component fills: disabled controls, **progress tracks**) and, lowest, `surface-sunken` (the page canvas `c-main` paints, and the **track** fill). Each rung pairs with an **`on-` token** for its foreground.
_Avoid_: Layer, z-level, elevation token (the ladder *is* the elevation model; don't introduce a parallel term)

**Paired ink**:
The `on-` role a component declares on the element that paints an opaque **surface ladder** rung, so content projected into it — slotted light DOM included — takes that surface's foreground instead of a `color` resolved outside the component. A **mode scope** re-points tokens and paints nothing (ADR-0053), so an unpaired surface carries whatever ink the page had: `<c-card data-theme="light">` on a dark page flipped its background and kept the page's dark text. Inheritance reaches slotted content through the `<slot>`, its flat-tree parent, so the ink belongs on the painting box — not on the transparent sections inside it, which would cost consumers the single `::part()` lever. Guarded by the *projected ink* **conformance suite**.
_Avoid_: Ink anchor (*anchor* is reserved for **trigger** positioning), text colour pairing, on-token (the token; this is the act of declaring it)

**Load-bearing hairline**:
A 1px edge that is the *only* cue separating a component from what it sits on — no shadow, no fill that already reads. It paints the translucent `divider` ink over the parent surface, the one ink audited to read on every **surface ladder** rung (ADR-0036, ADR-0042); an edge with another cue (a card's shadow) stays on the opaque `border` role. The **track**'s frame is one; a card's border is not.
_Avoid_: Border (the opaque role), outline (the CSS property / focus concept), divider (the token, not this use of it)

**Inverted surface**:
The top rung of the **surface ladder** (`surface-inverted`): a background that takes the *opposite* mode's ground — near-black in light mode, near-white in dark mode — so a maximum-emphasis transient layer stands apart from every other surface instead of blending one shade above it. Content on it uses the matching inverted roles (`on-surface-inverted`, the `*-inverted` status roles), which likewise borrow the opposite mode's look. Mode-**aware** (it flips with the mode) — not to be confused with the mode-**invariant** `inverse-*` family, which keeps one fixed look on a fixed brand/dark backdrop regardless of mode.
_Avoid_: Inverse surface (collides with the invariant `inverse-*` family), dark surface (only true in light mode), contrast surface

**Tint**:
An opaque, translucent-looking *fill* of a page role on the **surface ladder**, in one of two forms. The token pair, `primary-subtle` with its hover step `primary-subtle-hover` and the status `*-subtle` roles, is used for a selected or active row, tab or option and the hover that leads to it. In both **theme modes** the pair's hover step is *fainter* than the fill, so a hovered row never outshines the selected one (light: primary-50 under primary-100; dark: a step below the primary-700 fill). The other form is the role mixed a set share into the page `surface`, as a ghost button, an alert box or a hovered text button paints it. A tint is never see-through, so it reads the same on a card, a popover or the page canvas; on a tinted container (an alert's message, a selected table row) it mixes into the container instead, at half the share. Text on any tint takes that tint's ink, `on-<role>-subtle`. Painted only on page surfaces; the nav paints **washes**.
_Avoid_: Highlight, wash (the nav's translucent ink), subtle (the token suffix, not a concept)

**Wash** (nav chrome):
A translucent tint of a surface's own foreground ink — `on-nav` on `nav-surface`, `on-nav-active` on `nav-active` — used for the side navigation's hover, indicator and focus states, so they stay legible in both **theme modes** without a per-mode value (ADR-0052). The active sub-item's fill is the one nav state with a per-mode value (the `nav-sub-active` role: a white pill in light, a wash in dark). Page roles (the **surface ladder**, the primary tint pair) are never painted inside the nav.
_Avoid_: Overlay (a floating surface), tint (reserve for the `*-subtle` roles), highlight

**`on-` token** (foreground role):
A semantic token naming the **content colour that sits on** a given surface or fill — `on-surface` (text/icons on `surface`), `on-primary` (label on a `primary` fill), etc. Its light/dark values flip to preserve contrast (e.g. `on-primary` is white on the light-mode `primary` fill but dark on the lighter dark-mode `primary` fill). The reason a single mode-independent text colour is insufficient and the semantic layer is required.
_Avoid_: Foreground, contrast colour, text token (use `on-<role>`)

**Theme mode**:
The light-or-dark state that selects which palette tokens the **semantic tokens** resolve to. Pinned by the consumer on the document root, or on any element to cover just that subtree — see **mode scope** — or derived from the surrounding mode by an **inverting scope**; read by the component tree through token inheritance, an explicit consumer choice wins over the user's OS preference, which is the fallback when no mode is pinned. _Light_ is the default/unset state.
_Avoid_: Theme (a "theme" implies a full named palette swap; a mode is specifically the light/dark axis), colour scheme, skin

**Mode scope**:
An element that re-declares the **semantic tokens** for itself and everything inside it, fixing the **theme mode** for that region. Two kinds: one that *pins* a mode (`data-theme="light"` or `"dark"`, ADR-0053) and an **inverting scope** (`data-theme-invert`, ADR-0054). A pinned scope is an element carrying one of those two values, together with everything inside it — the region whose **semantic tokens** resolve in that pinned **theme mode** (ADR-0053). The document root is the outermost mode scope; scopes nest, and the nearest enclosing one wins, because a scope re-declares the role tokens on itself and inheritance carries them inward — through shadow boundaries and into the **top layer**, since a native popover stays in the DOM tree. Only those two values pin a mode; any other is inert, so a consumer's own `data-theme` system cannot knock components out of the surrounding mode. A scope re-points colour and paints nothing of its own: a container opts into paint with `bg-surface text-on-surface`, and a `color` resolved outside the scope inherits in unchanged. Every scope publishes the mode it resolved as `--c-mode` (`light` or `dark`) — that is how an **inverting scope** reads its surroundings and how `themeMode()` answers.
_Avoid_: Theme scope / theme island ("theme" is the banned word for this axis, and a scope paints no box), forced dark, local theme

**Inverting scope**:
An element carrying `data-theme-invert`, together with everything inside it — a **mode scope** whose **theme mode** is the *opposite* of the one the element sits in (ADR-0054). Relative where `data-theme` is absolute: the same markup reads dark on a light page and light on a dark one, so a region that must always stand apart from its surroundings needs no per-page variant. Inverting scopes nest like pinned ones and the nearest wins, so an inverting scope inside an inverting scope is back in the surrounding mode; a pin on the same element wins over the inversion. At the document root it means the opposite of the OS preference. Presence-only, like `hidden`: `data-theme-invert="false"` still inverts — remove the attribute to stop. Like any mode scope it re-points colour and paints nothing.
_Avoid_: Inverted scope (the scope inverts its surroundings; it is not itself inverted), inverse scope (`inverse-*` is the mode-**invariant** token family), inverted surface (one rung of the **surface ladder**, not a mode), contrast scope, auto dark

**Family**:
One of the eight chromatic brand/status ramps a consumer may re-brand — `primary`, `secondary`, `accent`, `success`, `info`, `warning`, `error`, `link`. A family spans the full step ramp (`50`–`950`) whose steps are **palette tokens**. The neutral ladders (`tertiary`, `slate`) and `white`/`black` are not families (they are hand-tuned, not consumer-overridable). See **Seed** and ADR-0011.
_Avoid_: Colour, type (the consumer-facing word for these was "type" — prefer _family_), palette (one step of a family is a palette token; the family is the whole ramp)

**Seed**:
The single step-`500` colour value that anchors a **family**'s generated ramp. Step 500 reproduces the seed exactly; steps `50`–`950` are derived from it perceptually (OKLCH). Consumers supply one seed per family they override (via `applyTheme` / `themeToCss`) and the whole ramp — and every **semantic token** that resolves to it, in both modes — regenerates. See ADR-0011.
_Avoid_: Base colour, brand colour (ambiguous — a "brand colour" could mean any step; the seed is specifically step 500)

**Tailwind theme export**:
The consumer-facing `@theme` mapping the library publishes (`@cscfi/csc-ui/css/tailwind-theme.css`) so a consumer's own Tailwind build gains utilities for the **semantic tokens**. Semantic roles **only**, by design — **palette tokens** are excluded because a palette-step utility cannot be mode-aware (ADR-0018). It is a mapping, not a stylesheet: it must be paired with the token definitions (`tokens.css`) to resolve.
_Avoid_: Tailwind preset/config (Tailwind-v3 vocabulary), theme file (ambiguous with **theme mode** and `applyTheme`)

### App defaults

**App default**:
A prop value a consumer sets once for every instance of a tag through `applyDefaults({ 'c-text-field': { labelOnTop: true } })` — `labelOnTop` on every text field, one `texts` translation per list field. Live: mounted elements re-render when it changes. It sits between the instance and the **built-in default**: an explicit attribute or property on an element always wins over it. Cleared with `resetDefaults` or by setting the key to `undefined`. See ADR-0048.
_Avoid_: Global prop / global default (nothing is global — it is per tag and per-instance overridable), preset, config/configuration (collides with Nuxt/Vite config), theme (colour only)

**Built-in default**:
The value a **defaultable prop** falls back to when neither an explicit instance value nor an **app default** exists — the library's own choice (`labelOnTop` `false`, `size` `'default'`, `itemsPerPage` `6`). It lives in the prop's `@defaultable <built-in>` tag (the documented default in the props table) and in the component's `appDefault('<name>', <built-in>)` call — never in `withDefaults`, which is `undefined` for these props so that "unset" stays observable.
_Avoid_: Factory default, fallback (too generic), hard-coded default, `withDefaults` value (for a defaultable prop that value is `undefined`)

**Defaultable prop**:
A preference prop on the allow-list that accepts an **app default**: it carries the `@defaultable` tag in its SFC, appears in the generated `CAppDefaults` type and `DEFAULTABLE_PROPS` list, and is badged "app default" in the props table. Preferences qualify (`labelOnTop`, `hideDetails`, `shadow`, `size`, `itemsPerPage`, `texts`); per-instance data (`value`, `label`, `items`) does not. Every defaultable prop resolves through `useAppDefault`: host attribute → own property → app default → built-in.
_Avoid_: Configurable prop, overridable prop (every prop is overridable per instance), global prop

### Data visualization

**Chart token**:
The dataviz subset of the semantic tokens: twelve **series slots** plus the chart anatomy roles (`chart-surface`, `chart-grid`, `chart-axis`). Mode-aware like every semantic token, but the series slots are **frozen** — consumer re-seeding re-themes components, never charts, because the slots are validated as a set (ADR-0030) and a silent shift would void that guarantee. The chart surface equals the raised card surface, which is the background the slots are validated against.
_Avoid_: Chart color (a color is a slot's current value; the token is the role), viz palette, dataviz token

**Series slot**:
One of the twelve ordered positions (`chart-1` … `chart-12`) a chart series wears. Assignment is by sequence — series *n* wears slot *n* — never cycled, never skipped, and never re-assigned when filtering changes the series count: color follows the entity, not its rank. The order itself is the accessibility mechanism (adjacent slots are the validated pairs), and a slot keeps the same hue in both theme modes. Beyond six visible series, fold into "Other" or facet rather than reaching for the tail slots.
_Avoid_: Series color (the value, not the position), palette index, color 1–12

**Relief channel**:
An alternative way to read a mark's value — direct labels, tooltips, or an accompanying table view — required wherever a series slot sits below 3:1 contrast on the chart surface. The shipped slots all clear 3:1 in both modes (since the 2026-09-03 retune), so this applies to consumer overrides of `--c-chart-*`, and to any future slot that trades contrast for chroma. A sub-3:1 mark with no relief channel is an accessibility failure, not a stylistic choice.
_Avoid_: Fallback (relief supplements the mark; nothing replaces it), workaround

### Form fields

**Label**:
The consumer-supplied name of a form control, rendered by the component itself (never authored as a sibling by the consumer). Every component a user operates inside a form is labelable — holding a submittable value is not a prerequisite (`c-tags` is labelable; it holds no value). Comes in exactly two association modes: **field label** and **group label**.
_Avoid_: Title, caption, heading (a label is wired to the control for assistive technology; a heading is not)

**Field label**:
A **label** naming a *single* input, associated with it directly (the `for`/`id` pairing). The mode used by `c-input` and its text family, and by the inline controls `c-checkbox` and `c-switch`.
_Avoid_: Inline label (placement, not association, is what defines it)

**Group label**:
A **label** naming a *set* of controls operated as one field — `c-radio-group`, `c-otp-input`, `c-button-group`, `c-tags`. Associated with the group container (`aria-labelledby`), not any single input inside it. Sourced from the `label` prop; where the default slot is the children's home (`c-radio-group`), a named `slot="label"` is the fallback for rich label content (ADR-0031, prop wins).
_Avoid_: Legend (the native `<fieldset>` mechanism this library does not use), group title

**Button group** (`c-button-group`):
A standalone **labelable value control**: a segmented set of plain `c-button` children — one row that wraps onto further rows when the track is narrower than its buttons — where activation carries the value — exclusive by default, cumulative in **multiple** mode. The form-facing component; it knows nothing about tabs. The group drives each child's **active** state; every active child paints its own active look — the **sliding indicator** never appears here (ADR-0025).
_Avoid_: Tab buttons (that is the `c-tabs` adapter, not a value control), toggle group (foreign vocabulary for this same component), segmented control as the component's *name* (fine as a description of its shape — the usage doc's "a button group is a segmented control" — never as a synonym in API names or headings), toolbar (a button group holds a value; a toolbar merely groups actions)

**Tab buttons** (`c-tab-buttons`):
The tab-strip adapter — a **composed child** of `c-tabs` that presents the tab list as a button group with the **sliding indicator**. Always a single row: an overflowing strip scrolls sideways — by touch, mouse drag, the wheel or its edge arrows (the `c-tabs` row takes touch and its arrows only) — and never wraps (the indicator's geometry assumes one row). Carries no form semantics (no label, no required, no **mandatory**) and cannot deselect: a tab strip inherently has an active tab. Standalone value-picking under this tag is Stencil-era usage; since 4.x that job belongs to **button group**.
_Avoid_: using it standalone as a value picker (that is `c-button-group`)

**Sliding indicator** (`c-tab-buttons`):
The single moving fill that glides to the active tab in a tab strip. A tab-switching affordance owned by **tab buttons** (ADR-0025) — a **button group** never shows it; there, each active button paints its own **active** look.
_Avoid_: Pill (informal), active fill (that is a button's own selected look, not the shared moving one)

**Track** (`c-button-group`, `c-tab-buttons`):
The recessed ground a control's choices sit on — the framed well the buttons of a **button group** or **tab buttons** sit in, stamped as that component's `root` part. It paints an opaque fill, so the labels on it keep one ground wherever the control is placed, and a **load-bearing hairline**, so its boundary reads on every **surface ladder** rung. In a tab strip the **sliding indicator** glides inside it.
_Avoid_: Well, rail, background, box ("segmented-control box" describes its shape; the track is the concept), progress track (a progress indicator's ground)

**Appearance** (`c-button`, `c-icon-button`, `c-status`):
How strongly a button reads, set by `appearance`: `filled` (the default) for the main action of a view, then `outlined`, `ghost` and `text`, each lighter than the last. The **variant** and `inverted` are separate axes that combine with it. Until 5.0 the 3.x `outlined` / `ghost` / `text` booleans still choose one while `appearance` is unset (**deprecated**). A **status pill** has two: `filled` (the default) and `outlined`, which keeps the ground behind it and leaves the colour to its **marker**.
_Avoid_: Variant (the colour, a separate axis), type, kind, style

**Variant** (`c-button`, `c-icon-button`):
The colour a button takes, set by `variant`, in every **appearance**: `primary` (the **built-in default**, which an **app default** can change) and `secondary`, the two brand **families**, then `success`, `info` and `warning`, and `danger` for a destructive action, drawn in the `error` family. A colour, not an emphasis level: a less important action takes a lighter **appearance**, not `secondary`. Inverted, only the filled look shows it. The buttons the library draws inside its own components are always `primary`, whatever the app default. Until 5.0 the `danger` boolean still chooses `danger` while `variant` is unset (**deprecated**).
_Avoid_: Color (c-icon's free CSS colour), intent, tone, type (the native button type; c-alert's status type), error (the token family and a status; a button's action is `danger`)

**Active** (`c-button`):
The public pressed state of a button — the selected look plus `aria-pressed`. Set by consumers for standalone toggle buttons, or driven by `c-button-group` on its children.
_Avoid_: Selected, pressed (canonical prop name is `active`; _pressed_ is only the ARIA mechanism)

**Form-associated**:
A **value control** that takes part in a native `<form>` the way a built-in control does: its value submits under its `name`, `form.reset()` returns it to its `value` attribute, a disabled `<fieldset>` disables it, and a **validating form** checks it. Every form-facing value control is form-associated except the **file upload**, whose files travel through its **upload function**; `c-tabs`, `c-accordion`, `c-modal` and `c-pagination` hold values but are not form fields. `c-button` and `c-icon-button` are form-associated without a value: a disabled fieldset disables them, and `c-button` submits or resets its form.
_Avoid_: Submittable, form control (a `c-button` is a form control and holds no value), form-aware

**Validating form**:
A native `<form>` without `novalidate` around **form-associated** controls. Its submit stops at a control that is **required** and empty, in **bad input**, **out of range** or **incomplete**, or a `c-otp-input` short of its `length`, and the browser shows its own bubble there; the field's look still follows only its `invalid` prop, and a consumer's `invalid` never stops a submit. Under `novalidate` nothing stops the submit and validity is wholly the consumer's.
_Avoid_: Native validation (unqualified), HTML5 validation, constraint validation (fine for the browser mechanism, not for the form)

**Required**:
A field-level demand from the *form*: this field must be answered before submission. Surfaces as the asterisk on the **label** and `aria-required`. On the component it is declarative: only a **validating form** enforces it, and everywhere else enforcement is the consumer's validation logic. Distinct from **mandatory**.
_Avoid_: Mandatory (see below), obligatory

**Mandatory** (`c-button-group`):
A selection-behavior rule on the *control*: the selection can never become empty — the active choice (or, with `multiple`, the last active button) cannot be toggled off. Says nothing about whether the form demands an answer — a button group can be mandatory yet not **required**, or vice versa. Not a tab concept: tabs forbid deselection inherently, so `c-tab-buttons` has no such prop.
_Avoid_: Required (the form-demand concept), forced

**Multiple** (mode):
The selection mode in which a value control holds *several* values at once — `c-button-group`, `c-select` and `c-autocomplete` with the `multiple` prop set. The `value` becomes an array (`[]` when empty), bound as a DOM property since arrays have no attribute form, and the same value events carry the whole array. The two fields keep it in selection order and show each pick as a **tag**; `c-button-group` keeps DOM order (ADR-0044). Picking a selected option unselects it and the panel stays open; an opt-in **select-all row** toggles every listed option at once. On a **file upload** the value is a list either way; `multiple` lets a pick add files, where without it a pick replaces the one **file entry**. Says nothing about how many are demanded (**required**) or whether it may empty out (**mandatory**).
_Avoid_: multi, multiselect / multi-select (as a prop or mode name — fine as an adjective in prose), checkbox mode (the row indicator is decorative, never a `c-checkbox`), selection mode (that is `c-data-table`'s separate `selection` prop, which keeps its value in `selected`)

**Tag** (`c-tag`):
The pill-shaped chip component naming one item in a set — authored by the consumer, usually inside `c-tags` (it also stands alone, e.g. in a table cell), or rendered by `c-select` / `c-autocomplete` inside their field for each selected option in **multiple** mode. A **closeable** tag carries a × that removes it and is the tag's only interactive control. Not to be confused with an element's *tag name* (see Flagged ambiguities).
_Avoid_: Chip (Material vocabulary), token, pill (its shape, not its name), badge (that is `c-badge` / the tag's own `badge` prop)

**Overflow tag**:
The single non-interactive tag ending a folded tag row in a **multiple** field — "+3 more" — standing in for the selections that `max-tags` hides. Rendered only when the cap is exceeded; with `max-tags="0"` no tags render at all and the field shows the summary text ("5 selected") instead.
_Avoid_: More tag, counter, badge, "+N chip"

**Status pill** (`c-status`):
A short word naming the state of a record — Active, Pending, Failed — coloured by its status `type`, drawn in one **appearance** and optionally led by a **marker**. Not interactive, and its colour never carries the state alone: the text names it.
_Avoid_: Badge (that is `c-badge`), tag (a **tag** names an item in a set), chip, status badge

**Marker** (`c-status`):
The small decorative symbol before a **status pill**'s text, set by `marker`: `icon`, the status's icon on a tinted halo (the icon `c-alert` and `c-toast` draw), or `dot`; `none` leaves the text alone. An icon the consumer puts in the `icon` slot is the marker whatever `marker` says. A neutral pill's icon marker is a dot in the halo.
_Avoid_: Indicator and mark (the selection controls' parts), icon (one of its shapes), badge (c-toast's icon circle)

**Select-all row**:
The pinned first row of a **multiple** field's list that toggles every *listed* enabled option at once — the **query**'s matches in `c-autocomplete`, the given items in **external** mode — and whose **indicator** reads none, some or all. Opt-in per field; it carries no value, so it is not an option, and the arrow keys reach it but never land on it by default.
_Avoid_: Select-all item (an item is an `items` entry), select-all option (it holds no `value`), header checkbox (the data table's select-all affordance), check all

**Hint**:
Neutral helper text under a form control, present regardless of validity. It describes how to answer, not what went wrong. When the control is invalid but no **error message** is supplied, the hint keeps rendering *as a hint* — it never inherits error presentation.
_Avoid_: Helper text, description

**Error message**:
Consumer-supplied text explaining why a control is invalid, shown in place of the **hint** while the control is invalid. The component only *displays* it — validation itself (deciding validity, choosing the wording) is the consumer's job, which is why the prop is named for the message, not the process. Has no default: an invalid control without one shows error styling on the field but keeps its hint.
_Avoid_: Validation (the Stencil-era prop name; validation is the consumer's activity, not this text), validation message

**Message line**:
The line under a form control where its **hint** or **error message** shows, stamped as the `message` part. It keeps its room while empty, so an error appearing at runtime doesn't push the content below it down; `hide-message` removes it and its room. Until 5.0 the 3.x `hide-details` still hides it while `hide-message` is unset (**deprecated**). On `c-pagination` and `c-progress-bar`, `hide-details` is not this: it hides their own `details` part, by the rule that `hide-<part>` hides that part.
_Avoid_: Details (the 3.x name; on a field there is nothing else under the control), message area, helper line

**Slotted input**:
A native `<input>` the consumer writes inside a `c-text-field`, which the field frames with its **label**, **message line** and password toggle instead of rendering an input of its own. It stays in the page, so every browser's and extension's password manager can fill it, and it submits and validates itself in a native form. Its native attributes are the consumer's and the field reads them; the field's `value` passes through to it. The way to a field a password manager fills; masks, `rows` and `trim-whitespace` don't apply to it.
_Avoid_: Open input, light-DOM input, autofill input, credential input (it serves any autofill and plain native submission), `c-text-field-open` (the removed 3.x tag)

**Slotted button**:
A native `<button>` the consumer writes inside a `c-button`, which the button frames with its **appearance**, **variant**, size, ripple and loading state instead of rendering a button of its own. It fills the button's whole box and stays in the page, so a password manager that reads a form's submit button finds it and its text. Its native attributes (`type`, `disabled`, `name`, `value`, `form`) are the consumer's; an icon goes inside it. The submit button of a form a password manager reads.
_Avoid_: Native button mode, light-DOM button, open button

**Number field** (`c-number-field`):
A **value control** for a number — an integer, or one with up to `decimals` fraction digits — whose value is a JS `number` (`null` when it holds no digit) while it shows grouped text (`1 234 567,89`), regrouped on every keystroke (ADR-0060). Emits `update:value` and `input` on every keystroke and every **step** that changes the number; `change` on **commit** (a step is one). Distinct from `c-text-field type="number"`, the native number input, and from an **input mask**, which shapes text into fixed slots.
_Avoid_: Numeric input, number input (the native one), amount field

**Step** (number field):
The spacing of the grid a **number field**'s **step buttons** and arrow keys move along (`step`, `1` by default), counted from `min` or `0`. Stepping lands on the next point of the grid and never leaves `min`–`max`; a typed number off the grid or out of range is kept as typed (ADR-0064). The same sense as the **minute step**.
_Avoid_: Increment, interval, granularity

**Step buttons**:
The up and down pair at the end of every **number field** that moves its number one **step**; holding one repeats. They never take focus.
_Avoid_: Spinner (the loading indicator), stepper (a form-wizard pattern), spin buttons, increment buttons

**Group separator**:
The thousands separator a **number field** inserts between groups of three integer digits — a space under `lang="fi"`, `,` under `lang="en"` — beside its decimal separator. Both follow the page's `lang` unless set. Never typed: typed or pasted ones are ignored and re-inserted.
_Avoid_: Thousands separator (fine in prose), delimiter, grouping character

**Out of range**:
A **number field**'s state while its number is below `min` or above `max`: the number is kept and emitted, and the host exposes `:state(out-of-range)` and `outOfRange`. A fact the component reports, like **bad input** — never clamped; the consumer writes the **error message**, and only a **validating form** counts it against a submit.
_Avoid_: Invalid (validity is the consumer's judgement), overflow, clamped

**Input mask**:
A pattern the typed text of a `c-text-field` (its `mask`) or a **date picker** (its `format`) follows as it is typed: characters no **mask token** takes are dropped, and **literals** are filled in by the field itself. The value is the text as shown, literals included; the characters filling the tokens alone are the **unmasked value** (ADR-0059). Shapes typing only — it never judges what was typed (see **Complete**).
_Avoid_: Format (the date picker's display-and-parse pattern, which its mask is derived from), template, input pattern (the native `pattern` attribute validates, it does not shape)

**Mask guide**:
The faint remainder of an **input mask** drawn behind a masked `c-text-field`'s typed text — the required remainder: unfilled required **mask tokens** as `_`, **literals** as themselves (`+358 __ ___ ____`), nothing of an **optional section** — wherever a placeholder would show. Never part of the value, never announced; a consumer placeholder replaces it.
_Avoid_: Placeholder (the consumer's native text, which replaces the guide), mask preview, ghost text (fine informally)

**Mask token**:
A placeholder in an **input mask** for a character the user types: `#` a digit, `A` a letter, `*` either; in a date picker, a day, month or year part.
_Avoid_: Slot (a content-projection hole), placeholder (the native attribute), wildcard

**Literal** (mask):
A fixed character of an **input mask** — a separator, a prefix like `+358 ` — that the field inserts itself, only once the next **mask token** character arrives, so an empty field stays empty. Typing it is accepted as the literal.
_Avoid_: Separator (one kind of literal), mask character, delimiter

**Unmasked value**:
The characters of a masked field's text that fill its **mask tokens** — `401234567` for `+358 40 123 4567`. A read-only view (`unmaskedValue`), never the value itself.
_Avoid_: Raw value, clean value

**Optional section**:
A bracketed trailing part of an **input mask** (`#####[-####]`, `+358 #####[#######]`) whose **mask tokens** may each be left unfilled — a started section needn't be finished — and whose **literals** appear only when a character after them is typed. Only further sections may follow one; they do not nest.
_Avoid_: Optional token (each token of a section is optional, but the section is the concept), optional group, repeat

**Complete** (mask):
A masked field's text fills every *required* **mask token** — those outside **optional sections**. Text short of that stays as typed and is **incomplete** — `maskComplete` false and the `incomplete` **custom state** (an empty field is neither incomplete nor complete). A fact the component reports, like **bad input**; whether an incomplete value is an error is the consumer's validation, and only a **validating form** counts it against a submit.
_Avoid_: Valid (validity is the consumer's judgement), filled (a field holding any text)

### Data table

**Column**:
A consumer-authored definition in `c-data-table`'s `columns` prop (a `CDataTableColumn`): key/accessor, header content, renderers, and behavioral flags. The old Stencil API called these "headers" (`CDataTableHeader`) — in the new vocabulary the column is the definition; the **header** is only the rendered top cell.
_Avoid_: Header (that is the rendered cell at the top of a column, not the definition), field

**Pinned column**:
A column stuck to the left or right edge of the scroll viewport during horizontal scroll (the TanStack sense). A pinned column is never autohidden. **This is not the old Stencil meaning** — old `pinned` meant "exempt from autohide", which is now the column's expansion policy `'never'`. The selection utility column is always pinned left, the expander column right.
_Avoid_: Frozen, fixed, sticky column (sticky is reserved for the header/footer rows), the old autohide-exemption sense

**Expansion row**:
The extra full-width row revealed beneath a data row, holding (in order) the auto-rendered cells of columns currently in the expansion row, then the consumer's custom expanded content. During horizontal scroll its content stays sticky at the width of the visible table area.
_Avoid_: Detail row, child row, expandable (a row is expandable; the revealed thing is the expansion row)

**Expansion policy**:
A column's tri-state answer to "when do this column's cells live in the expansion row": `auto` (moved there only when **autohide** overflows, the default), `never` (always a real column), `always` (never a real column — replaces the old `hidden` flag). One axis, so contradictory flag combinations are unrepresentable.
_Avoid_: hidden/hideable (the old two-boolean shape), visibility (CSS connotation)

**Autohide**:
The opt-in overflow strategy where columns whose policy is `auto` move, rightmost first, into the **expansion row** until the table fits its container. The alternative (default) strategy is horizontal scrolling. A table-level mode, not a per-column property.
_Avoid_: Responsive mode, collapse

### Documentation

**Manifest**:
The machine-readable API description of the component library — a `custom-elements.json` in the Custom Elements Manifest (CEM) schema, generated from component source at build time: props/attributes, events, slots, methods, CSS **parts**, CSS custom properties. Consumed by the docs site and IDE integrations; generated, never hand-edited.
_Avoid_: docs.json / components.json (the Stencil-era artifacts), schema, metadata file

**Event map**:
The JSDoc-annotated TypeScript interface each component declares listing every event it dispatches on its host (name → `detail` type). The single source of truth for runtime emission (via the typed emit helper), consumer typings, and the **manifest**'s event section. An event not in the map cannot be dispatched.
_Avoid_: emits (Vue `defineEmits` is not used in this library), event list

**Kebab-case twin** (retired):
The hyphenated duplicate (`item-change`, `change-value`) the alphas dispatched alongside each grandfathered camelCase Stencil-era event (ADR-0021), because Vue can never hear a camelCase `CustomEvent`. Retired in 4.0.0 with the camelCase events themselves: every event name is all-lowercase (ADR-0017), so none needs a twin. Historical only.

**Internal** (API):
A tag, prop, event, slot or method marked internal in its source because it exists only to wire one component to another: `c-dropdown` and `c-input` behind the fields, a prop only `c-tabs` sets on its tabs, a slot a component assigns its own children to. It stays out of the **manifest**, the **wrapper package** and the **public API**, and may change in any release. An **internal event** is the event case — a **composed child** telling its parent it was activated, an option telling `c-select` it was picked; it is an ordinary DOM event that stops at the parent, and no release promises anything about it. Anything a consumer is meant to use is never internal.
_Avoid_: private (it is reachable — only the promise differs), protocol event, hidden

**Component-owned type**:
A public TypeScript type that belongs to exactly one component (its prop unions, option shapes, filter predicates). Declared in that component and exported from the package entry for consumers, named `C<Component><Concept>` (`CButtonSize`, `CAlertType`). Two components' types looking alike does **not** make the type shared — coincidentally equal value sets stay component-owned so they can diverge (see **Shared type**).
_Avoid_: local type (it is public, not local), component type (too easily read as "the type of the component")

**Shared type**:
A public TypeScript type whose **value crosses a component boundary** — one component emits or accepts what another produces (e.g. `CSelectItem`, accepted by both `c-select` and `c-autocomplete`). Lives centrally in `src/types.ts`, which holds *only* these. Textual equality is not sharing: two components declaring the same union is heritage, not contract, and each keeps its own **component-owned type**.
_Avoid_: common type, global type, public type (both shared and component-owned types are public; shared is specifically the crosses-a-boundary case)

**Usage doc**:
The hand-written markdown file colocated with a component (`usage.md` beside the SFC) holding consumer-facing prose — purpose, guidelines, accessibility notes. The *only* place a component is described: its first paragraph is the component's description everywhere the tag is described (docs-page intro, IDE hover, tag-map JSDoc — ADR-0026); the SFC docblock carries tags only, no prose. Flows to the docs site at build time; complements, never duplicates, the generated API tables.
_Avoid_: readme (GitHub-facing), description (a description is the one-liner on a single API member; the *component* description is this file's first paragraph, not a separate text)

**Composed child**:
A component the consumer authors only inside a specific parent's markup (`c-card-title` inside `c-card`, `c-option-value` inside a `c-option`; `c-tag` is listed under `c-tags` but also stands alone). Declared by the parent via a `@subcomponents` docblock tag, emitted into the **manifest**, and folded into the parent on the docs site — no top-level nav entry or standalone page of its own; its examples and API tables live under the parent, **grouped by component**. Distinct from an _internal-only element_ (e.g. `c-dropdown`), which the consumer never authors at all and which is documented nowhere.
_Avoid_: sub-component (imprecise — conflates composed children with internal-only elements), nested component

**Standalone component**:
A component the consumer uses on its own — it keeps a top-level nav entry and its own page. The complement of a **composed child**. A standalone can still be a parent that owns composed children.
_Avoid_: top-level component, root component, main component

**Component group**:
One of the docs site's groupings of **standalone components** — Forms, Overlays, Feedback & status… — by which the landing page's overview, the components overview page and the side navigation list them, every standalone component in exactly one. A presentation choice of the docs, kept out of the **manifest**: nothing about a component's API depends on its group.
_Avoid_: Category (implies a manifest field), section, group alone (a **group label** names a set of form controls)

**Component preview**:
The picture of a **standalone component** on its card on the components overview page, one per **theme mode**. A preview is site content, re-taken from the component's live example whenever the component's look changes; CI fails while a preview no longer matches the component's render.
_Avoid_: Visual baseline (a test fixture of the component's own spec), thumbnail, screenshot (unqualified)

**Flavor**:
The reader's consumption dialect on the docs site: `vue | react | angular | typescript` (TypeScript = framework-free typed custom-element usage). One documentation-wide selection — clicking any example tab or the header switcher changes every example, and the getting-started code blocks, everywhere; persisted per reader (ADR-0020). Also the naming axis for **example variants** (`basic.react.tsx`).
_Avoid_: Framework (TypeScript is not one), consumer (that is the person/app using the library), language, target

**Example variant**:
A checked-in per-**flavor** sibling of a canon example — `<name>.<flavor>.<ext>` beside `<name>.vue`. The Vue SFC stays the canon (ADR-0012): it alone renders as the live demo; variants differ in the source shown, not behavior. Generated from the canon and kept complete by the docs' example-parity check. A canon missing a variant falls back to showing the Vue tab. A variant is usually one file; the TypeScript flavor's is a markup part plus an optional script part shown as stacked panes (ADR-0024).
_Avoid_: Override (the variant adds a tab; it replaces nothing), translation, port

### Verification

**Behaviour spec**:
A browser test colocated with one component (`C<Name>.spec.ts` beside the SFC) asserting that component's interaction contract — keyboard, focus, value events, ARIA, upgrade timing — against the registered custom element, never a mounted SFC (ADR-0049).
_Avoid_: unit test, e2e test, component test (ambiguous between the two)

**Supported browsers**:
The browsers a release promises to work in: the current and previous Chrome/Edge, Firefox and Safari (iOS included), plus the Firefox ESR that RHEL ships. Every **behaviour spec** runs on all three engines; a **visual baseline** is compared on Chromium only. A failure on a supported engine is a bug, never a known issue.
_Avoid_: Browser matrix (unqualified), target browsers (the build target is a different setting)

**Chromium-only spec**:
A **behaviour spec** marked to skip Firefox and WebKit because its *test tooling* exists only in Chromium (CDP-driven touch input, for one), with the reason stated where it is marked. Never a way to skip a component bug on another engine, and never applied to a **conformance suite**.
_Avoid_: Skipped spec, flaky spec, known failure

**Conformance suite**:
A parametrised browser test that runs the shared contract of one component *kind* over every tag of that kind, enrolling tags automatically from generated data rather than a hand-kept list. Kinds: all components, **value controls**, anchored overlay components, **mode scope**, **paired ink**.
_Avoid_: contract test, shared spec, generic test

**Value control**:
A component that holds a persistent `value` and reports changes through the **value events** — the population a plain Vue `v-model` binds to. Emission happens only on user interaction, never when `value` is set programmatically — except that a form reset of a **form-associated** control emits `update:value` and `input` (never `change`), so a bound model follows it. A pointer drag (the **colour picker**'s **colour area** and sliders, `c-slider`) fires `update:value` and `input` on each move and `change` once, on release. The **file upload** also emits once when an upload settles, done or failed, and when `startUploads()` starts files (ADR-0071). Includes the **value-selection** fields, the **date picker**, the **time picker**, the **colour picker**, the **file upload**, the selection controls, `c-text-field`, `c-slider`, `c-tabs`, `c-button-group`, `c-accordion`, `c-modal`, `c-pagination`, `c-otp-input`.
_Avoid_: value component, form control (a `c-button` is a control but holds no value), input

**Value events**:
The one event vocabulary every **value control** reports through, with native `<input>` timing: `input` (no `detail`) and `update:value` (the value as `detail`) on every value change, and `change` (the value as `detail`) on every **commit**. There is no other value event — the Stencil-era `changeValue` is gone in 4.0.0. A Vue template can never hear `update:value` (Vue skips `onUpdate:` listeners on elements, ADR-0017): it binds `v-model`, `@input` reading the host's `value`, or `@change` (ADR-0075).
_Avoid_: changeValue (removed), change event (unqualified, when the native one is meant), model event

**Commit**:
The moment a **value control**'s change counts as the user's decision and fires `change`: Enter or leaving the field for typed text, each pick in a list or panel, each arrow-key step, the release that ends a drag. A commit with nothing changed since the last one fires nothing. Every commit is also a value change, so `update:value` and `input` fire with it; keystrokes and drag moves are value changes but not commits.
_Avoid_: Confirm, submit (a form's act), apply

**Example smoke**:
The browser run that mounts every canon example from the docs site once — the Vue, React and plain-TypeScript flavors — and asserts a clean upgrade (no console error or warning, every `c-*` descendant defined) and no axe accessibility violation in either **theme mode** (ADR-0077). It asserts nothing about behaviour; the canons are fixtures, not specs.
_Avoid_: docs test, example test, smoke test (unqualified)

**Public API**:
What a release's version number makes promises about: everything the **manifest** publishes per tag (tag name, attributes and properties with their types and **built-in defaults**, **value events** and other events, slots, **parts**, CSS states, methods), the `texts` keys, the exported TypeScript types, the `css/*` files and the **semantic token** names. Removing, renaming or narrowing any of it, or changing a built-in default, is a breaking change. Shadow DOM structure, internal classes, anything **internal**, pixel appearance and the default `texts` strings are not public API.
_Avoid_: Contract (unqualified), surface, interface

**Deprecated** (API):
A **public API** name kept working until the next major version after a new name replaced it: marked `@deprecated` with a message naming the replacement, which the **manifest**, the IDE data, the TypeScript element types (and so the React wrappers) and the docs' API table carry. The new name has no built-in default and wins when set, so both can stay on an element during a migration. There is no runtime warning.
_Avoid_: Legacy, obsolete, alias (an alias is permanent; a deprecated name goes in the next major)

**API snapshot**:
The committed, condensed rendering of the **manifest** (per tag: props, events, methods, slots, parts, states; for the package: runtime exports and the shape of every exported type) that a node spec diffs the freshly generated manifest against, so an unintended public-API change fails a test instead of silently changing `custom-elements.json`. The strict analyzer checks the manifest is *consistent*; the API snapshot checks it is *unchanged*.
_Avoid_: golden file, manifest snapshot, API baseline

**Guard**:
A repo-owned static check of one project convention that no lint rule can express — no palette-step utilities, host attribute fallthrough, ramp and chart parity, focus rings, the docs' example parity. Guards are part of lint: a guard failure fails the gate exactly like a lint error.
_Avoid_: custom lint rule (a guard is not an oxlint or ESLint rule), check (unqualified), validator

### Flagged ambiguities

- **"Vue version"** is ambiguous: it can mean (a) the retired `@cscfi/csc-ui-vue` directive package, (b) the fact that 4.x components are implemented in Vue, or (c) the Vue.js framework version. Prefer **"`v-control` directive"** for (a), plain **"component"** for (b) — since 4.x there is no other kind — and **"Vue 3"/"Vue 2"** explicitly for (c).
- **"Ring"** is overloaded: (a) the radio indicator's shape, (b) Tailwind `ring-*` box-shadow utilities, (c) the keyboard **focus ring**. Say **"radio indicator"**, **"`ring-*` utility"** and **"focus ring"** respectively. (A `ring` semantic token existed until 4.0.0; nothing painted it, and it was removed.)
- **"Tag"** is overloaded: (a) a component's *tag name* (`<c-button>` — the canonical identifier, see **Component**), (b) the **Tag** component `c-tag`, including the tags a **multiple** field renders for its selections (the `tag` part), (c) a docblock tag (`@csspart`). Say **"tag name"** for (a), plain **"tag"** only for (b) — the `max-tags` prop counts these — and **"docblock tag"** for (c).
- **"Themeable"** (docs copy: "themable") means *re-seedable* — one of the eight **families** a consumer may re-brand (ADR-0011). Restyling one component's colours from consumer CSS is **"recolour via `::part()`"**, never "theming".
- **"Track"** is overloaded: (a) the **track** a **button group**'s or **tab buttons**' choices sit in, (b) the **progress track** a **bar** grows along. Say **"track"** only for (a) and **"progress track"** for (b), though the part keeps the name `track`.
- **"Bar"** is overloaded: (a) the **progress bar** component, (b) a progress indicator's **bar** part. Say **"progress bar"** for (a) and plain **"bar"** for (b).
- **"Path"** is overloaded: (a) an SVG path datum (`c-icon`'s `path` prop), (b) a tree-select item's ancestor chain (see **Path**), (c) a URL or file path. Say **"icon path"** for (a), plain **"path"** only in the tree-select sense, and **"URL"** / **"file path"** for (c).
- **"Default"** is overloaded: (a) a **built-in default** (the library's value for an unset prop), (b) an **app default** (a consumer's per-tag value via `applyDefaults`), (c) the `'default'` member of a size union (`size="default"`), (d) a tailwind-variants `defaultVariants` entry. Say **"built-in default"** and **"app default"** for (a) and (b), **"the `default` size"** for (c), and **"tv variant default"** for (d).
- **"Variant"** is overloaded: (a) a button's colour **variant** (`variant`), (b) the docs' **example variant** (a per-flavor sibling of a canon), (c) a tailwind-variants `variants` entry. Say **"variant"** only for (a), **"example variant"** for (b), and **"tv variant"** for (c).
- **"Invert"** is overloaded: (a) an **inverting scope** (`data-theme-invert` — a region resolving the opposite **theme mode**), (b) the **inverted surface** (`surface-inverted`, one mode-aware rung of the **surface ladder**), (c) the mode-**invariant** `inverse-*` family (one fixed look regardless of mode). Say **"inverting scope"**, **"inverted surface"**, and **"the `inverse-*` family"**.
- **"Lint"** is overloaded: (a) the whole static gate — formatting aside, every oxlint and ESLint rule plus every **guard**, (b) one tool's run ("oxlint", "ESLint"). Say **"lint"** for (a) and name the tool for (b); formatting is **"format"**, never lint.
- **"Format"** is overloaded: (a) the date and time pickers' display-and-parse pattern (`DD.MM.YYYY`, `HH.mm`), which leaves the ISO value alone, (b) the colour picker's `format` prop, which sets its **notation** and so the value itself. Say **"display pattern"** for (a) and **"notation"** for (b).
- **"Swatch"** is overloaded: (a) the colour picker's predefined colour (see **Swatch**), (b) the docs site's decorative samples of design tokens. Say plain **"swatch"** only for (a) and **"token sample"** for (b).
- **"Upload"** is overloaded: (a) the act of sending a file, (b) the **upload function** (`upload`), (c) the **file upload** component. Say "uploading" for (a) and name (b) and (c) in full; one element of a file upload's value is a **file entry**, never "an upload".
- **"Marker"** is overloaded: (a) a **status pill**'s **marker** (`marker`), (b) the usage docs' "required marker", the asterisk on a **required** field's **label**. Say plain **"marker"** only for (a) and **"required marker"** in full for (b).
- **"Sticky"** is overloaded: (a) the data-table `sticky-header` / `sticky-footer` rows, (b) the CSS mechanism behind **pinned** elements (the toolbar, the side navigation). Say **"pinned"** for the concept and keep "sticky" for the data-table rows and for literal CSS.

## Example dialogue

> **Dev:** Should I add a `changeValue` listener for the new dropdown?
>
> **Lead:** No — `changeValue` is gone in 4.0.0. Listen to `change` for the user's **commit** or `update:value` for every change; both carry the value. In a Vue template, use `v-model`, or `@input` and read the element's `value` — never `@update:value`, which Vue silently drops.
>
> **Dev:** So what actually broke for a 3.x app on upgrade?
>
> **Lead:** Every camelCase event: `changeValue` becomes `change` or `update:value`, the side navigation's `itemChange` becomes `select`, and the autocomplete's `changeQuery` became `change:query`. There's no compatibility shim; the upgrade is all-at-once.
>
> **Dev:** My login form posts to the server. Do I need a `c-form` to collect the fields?
>
> **Lead:** No — there is no such tag. Keep a native `<form>`: every **form-associated** field submits under its `name`, and `<c-button type="submit">` sends it. For the username and password, write a **slotted input** inside each `c-text-field`, with `autocomplete` on the input, so Safari's and Firefox's password managers can fill it.
>
> **Dev:** And `required`? We show our own error messages.
>
> **Lead:** Then add `novalidate`. Without it the form is a **validating form**: an empty required field stops the submit with the browser's bubble, though the field only turns red when you set `invalid`.
