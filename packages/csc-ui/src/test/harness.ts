import type { TestContext } from 'vitest';
import type { Locator, ScreenshotMatcherOptions } from 'vitest/browser';

/**
 * Spec harness (ADR-0049): mounts registered custom elements into the test
 * document and reads them back through their shadow roots. Everything here
 * talks to the element the way a consumer's page does — properties,
 * attributes, light-DOM children, host events — never to Vue internals.
 */
import { expect, it } from 'vitest';
import { commands, page, server, userEvent } from 'vitest/browser';

import type { CThemeMode } from '../theme/themeMode';

import { defineCustomElements } from '../index';
import { rasterise } from './conformance/paint';

/** Register every tag (idempotent). `mount()` calls it; hand-built DOM must. */
export const defineAll = defineCustomElements;

/** Longer than the longest `duration-300` transition in the components. */
export const TRANSITION_MS = 350;

export const nextFrame = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()));

/** Two animation frames (component opens and focus moves are rAF-deferred), then an optional wait. */
export async function settle(ms = 0): Promise<void> {
  await nextFrame();
  await nextFrame();

  if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
}

/** `settle()` plus the colour-transition window — use before colour reads and screenshots. */
export const settled = (): Promise<void> => settle(TRANSITION_MS);

export interface Mounted<T extends HTMLElement = HTMLElement> {
  /** Walk nested shadow roots: `deep('c-input', 'input')` finds the inner field. */
  deep<E extends Element = HTMLElement>(...selectors: string[]): E;
  host: T;

  /** `shadow('[part~="<name>"]')`. */
  part(name: string): HTMLElement;

  /** First match inside the host's shadow root; throws when absent. */
  shadow<E extends Element = HTMLElement>(selector: string): E;
  shadowAll<E extends Element = HTMLElement>(selector: string): E[];

  /** The wrapper element (the host itself when `stage: false`). */
  stage: HTMLElement;
  unmount(): void;
}

export interface MountOptions {
  /** Host attributes. `true` sets the bare attribute, `false` omits it. */
  attrs?: Record<string, boolean | number | string>;

  /** Light-DOM children, i.e. slotted content. */
  html?: string;

  /** Where the stage goes; `document.body` by default. */
  parent?: Element;

  /** Host properties, assigned before the element connects (arrays, objects, numbers). */
  props?: Record<string, unknown>;

  /**
   * Wrap the host in an inline-block stage. Hosts are `display: contents`
   * (zero rect), so the stage is the screenshot target. Default `true`;
   * pass `false` for top-layer surfaces that should sit directly in `body`.
   */
  stage?: boolean;
}

/**
 * A semantic role's value as a mode resolves it, read the way a page reads it:
 * a probe that opens a **mode scope** and paints in it. Specs assert against
 * this rather than a literal `oklch()` string, which would re-assert the token
 * pipeline instead of the component's behaviour.
 */
export function roleInMode(mode: CThemeMode, role = '--c-on-surface'): string {
  const probe = document.createElement('div');

  probe.setAttribute('data-theme', mode);
  probe.style.color = `var(${role})`;
  document.body.append(probe);

  const value = getComputedStyle(probe).color;

  probe.remove();

  return value;
}

/** WCAG relative luminance of sRGB bytes. */
const luminance = ([r, g, b]: number[]): number => {
  const lin = (byte: number) => {
    const c = byte / 255;

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };

  return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
};

/**
 * WCAG contrast ratio of an ink against an opaque ground, both computed
 * colours. Both are rasterised, so an `oklch()` token and Chromium's `oklab()`
 * spelling of a mix compare as the sRGB the page paints; a translucent ink is
 * composited over the ground first, as the eye sees it.
 */
export function contrastRatio(ink: string, ground: string): number {
  const under = rasterise(ground);

  const [r, g, b, a] = rasterise(ink);

  const alpha = a! / 255;

  const seen = [r!, g!, b!].map((c, i) => c * alpha + under[i]! * (1 - alpha));

  const [hi, lo] = [luminance(seen), luminance(under)].sort((x, y) => y - x);

  return (hi! + 0.05) / (lo! + 0.05);
}

/**
 * Pin the theme mode for the whole page. `tokens.css` keys its mode blocks on a
 * bare `[data-theme]`, so any element opens a **mode scope** (ADR-0053) — set
 * the attribute on a wrapper instead to scope one to part of a spec.
 */
export function setThemeMode(mode: CThemeMode): void {
  document.documentElement.setAttribute('data-theme', mode);
}

const missing = (what: string, where: string): Error =>
  new Error(`harness: no element matches "${what}" inside ${where}`);

/**
 * Browser notices that are not component faults. Chromium reports a
 * ResizeObserver callback that changed layout in the same frame through the
 * window `error` event; it is delivered as an error but is not one.
 */
export const BENIGN_BROWSER_NOTICES: readonly RegExp[] = [
  /ResizeObserver loop completed with undelivered notifications/,
];

export interface ConsoleRecord {
  level: 'error' | 'warn';
  text: string;
}

export interface EventRecord {
  bubbles: boolean;
  composed: boolean;
  detail: unknown;

  /** `event.target.value` at dispatch time — proves the host was updated before it emitted. */
  targetValue: unknown;
  type: string;
}

/** An element's padding box, the edge its `overflow` clips at. */
const paddingBox = (element: Element): DOMRect => {
  const rect = element.getBoundingClientRect();

  const style = getComputedStyle(element);

  const top = parseFloat(style.borderTopWidth);

  const right = parseFloat(style.borderRightWidth);

  const bottom = parseFloat(style.borderBottomWidth);

  const left = parseFloat(style.borderLeftWidth);

  return new DOMRect(
    rect.left + left,
    rect.top + top,
    rect.width - left - right,
    rect.height - top - bottom,
  );
};

export interface MountedInForm<
  T extends HTMLElement = HTMLElement,
> extends Mounted<T> {
  /** What `new FormData(form)` holds under `name`. */
  entries(name: string): FormDataEntryValue[];

  /** Between the form and the element: set `disabled` to disable it from outside. */
  fieldset: HTMLFieldSetElement;
  form: HTMLFormElement;
}

/**
 * The clips `ink` (a box painted by `start`, in viewport px) pokes out of,
 * named `tag [part=…]`. Walks the flat tree up from `start` through slots and
 * shadow roots. A clip is the padding box of an element whose `overflow` is
 * not `visible`, in every engine: Safari has no `overflow-clip-margin`, so no
 * component may rely on one. A clip between an absolutely positioned box and
 * its containing block (its first positioned ancestor) does not cut it; a
 * containing block that is absolutely positioned itself escapes in turn (the
 * host of c-badge or c-loader, ADR-0090).
 */
export function clipsCutting(start: Element, ink: DOMRectReadOnly): string[] {
  const cut: string[] = [];

  let escaping = getComputedStyle(start).position === 'absolute';

  let node: Node | null = start;

  while (node) {
    if (node instanceof ShadowRoot) {
      node = node.host;

      continue;
    }

    if (!(node instanceof Element)) {
      node = node.parentNode;

      continue;
    }

    const style = getComputedStyle(node);

    const containingBlock =
      node !== start && escaping && style.position !== 'static';

    if (
      node !== start &&
      (!escaping || containingBlock) &&
      style.display !== 'contents' &&
      style.overflow !== 'visible'
    ) {
      const clip = paddingBox(node);

      if (
        ink.top < clip.top ||
        ink.left < clip.left ||
        ink.right > clip.right ||
        ink.bottom > clip.bottom
      ) {
        const part = node.getAttribute('part');

        cut.push(part ? `${node.localName} [part=${part}]` : node.localName);
      }
    }

    if (containingBlock) escaping = style.position === 'absolute';

    node = node.assignedSlot ?? node.parentNode;
  }

  return cut;
}

/** `document.activeElement` followed through open shadow roots. */
export function deepActiveElement(): Element | null {
  let active: Element | null = document.activeElement;
  while (active?.shadowRoot?.activeElement)
    active = active.shadowRoot.activeElement;

  return active;
}

export async function mount<T extends HTMLElement = HTMLElement>(
  tag: string,
  options: MountOptions = {},
): Promise<Mounted<T>> {
  defineAll();

  const host = document.createElement(tag) as T;

  for (const [name, value] of Object.entries(options.attrs ?? {})) {
    if (value === false) continue;
    host.setAttribute(name, value === true ? '' : String(value));
  }

  if (options.html) host.innerHTML = options.html;
  Object.assign(host, options.props ?? {});

  let stage: HTMLElement = host;

  if (options.stage !== false) {
    stage = document.createElement('div');
    stage.dataset.stage = '';
    stage.style.cssText = 'display:inline-block;padding:8px';
    stage.append(host);
  }

  (options.parent ?? document.body).append(stage);

  await customElements.whenDefined(tag);
  await settle();

  return wrap(host, stage);
}

/**
 * `mount()` inside a native `<form>`, behind a `<fieldset>` (ADR-0084). The
 * form's own submissions are cancelled, so a passing submit stays on the page;
 * `unmount()` removes the form too.
 */
export async function mountInForm<T extends HTMLElement = HTMLElement>(
  tag: string,
  options: MountOptions = {},
): Promise<MountedInForm<T>> {
  const form = document.createElement('form');

  const fieldset = document.createElement('fieldset');

  form.addEventListener('submit', (event) => event.preventDefault());
  form.append(fieldset);
  document.body.append(form);

  const m = await mount<T>(tag, options);

  fieldset.append(m.stage);
  await settle();

  return {
    ...m,
    entries: (name) => new FormData(form).getAll(name),
    fieldset,
    form,
    unmount: () => {
      m.unmount();
      form.remove();
    },
  };
}

/** Record host events. Attach `input` recorders to `document.body`: it bubbles. */
export function recordEvents(target: EventTarget, names: readonly string[]) {
  const records: EventRecord[] = [];

  const handler = (event: Event): void => {
    records.push({
      bubbles: event.bubbles,
      composed: event.composed,
      detail: (event as CustomEvent).detail,
      targetValue: (event.target as { value?: unknown } | null)?.value,
      type: event.type,
    });
  };

  for (const name of names) target.addEventListener(name, handler);

  return {
    clear: (): void => {
      records.length = 0;
    },
    details: <D>(): D[] => records.map((r) => r.detail as D),
    last: (): EventRecord | undefined => records.at(-1),
    names: (): string[] => records.map((r) => r.type),
    of: (
      type: string,
      filter?: (record: EventRecord) => boolean,
    ): EventRecord[] =>
      records.filter((r) => r.type === type && (!filter || filter(r))),
    records,
    stop: (): void => {
      for (const name of names) target.removeEventListener(name, handler);
    },
  };
}

/**
 * A plain button placed after (or before) `beside`, for Tab to land on. A spec
 * that tabs past its last control needs one: Tab off the end of the test page
 * leaves Vitest's iframe, and in Firefox the keys of the tests after it then
 * miss the page. The setup's `afterEach` empties the body, which removes it.
 */
export function tabStop(
  beside: Element,
  where: 'after' | 'before' = 'after',
): HTMLButtonElement {
  const button = document.createElement('button');

  button.textContent = where === 'after' ? 'After' : 'Before';
  beside[where](button);

  return button;
}

/** The shadow-root helpers of `mount()` for an element mounted some other way (e.g. by a Vue app). */
export function wrap<T extends HTMLElement = HTMLElement>(
  host: T,
  stage: HTMLElement = host,
): Mounted<T> {
  const tag = host.localName;

  const root = (): ShadowRoot => {
    if (!host.shadowRoot)
      throw new Error(`harness: <${tag}> has no shadow root`);

    return host.shadowRoot;
  };

  const shadow = <E extends Element = HTMLElement>(selector: string): E => {
    const el = root().querySelector<E>(selector);

    if (!el) throw missing(selector, `<${tag}>`);

    return el;
  };

  return {
    deep: <E extends Element = HTMLElement>(...selectors: string[]): E => {
      let current: Element = host;

      for (const selector of selectors) {
        const scope = current.shadowRoot ?? current;

        const next = scope.querySelector(selector);

        if (!next) throw missing(selector, `<${current.localName}>`);
        current = next;
      }

      return current as E;
    },
    host,
    part: (name) => shadow<HTMLElement>(`[part~="${name}"]`),
    shadow,
    shadowAll: <E extends Element = HTMLElement>(selector: string): E[] =>
      Array.from(root().querySelectorAll<E>(selector)),
    stage,
    unmount: () => stage.remove(),
  };
}

/**
 * Records `console.warn` / `console.error` while a test runs. The setup file's
 * `afterEach` fails a test on any `console.error` and any `[Vue warn]`; a spec
 * that expects one consumes it with `consoleSpy.expect(/pattern/)`.
 */
export const consoleSpy = (() => {
  const originals = { error: console.error, warn: console.warn };

  let records: ConsoleRecord[] = [];

  const format = (args: unknown[]): string =>
    args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ');

  return {
    /** Remove and return the first record matching `pattern`; throw when none does. */
    expect(pattern: RegExp): ConsoleRecord {
      const index = records.findIndex((r) => pattern.test(r.text));

      if (index === -1) {
        throw new Error(
          `harness: expected a console message matching ${pattern}`,
        );
      }

      return records.splice(index, 1)[0];
    },

    /** Every record so far (not consumed). */
    records: (): ConsoleRecord[] => [...records],
    start(): void {
      records = [];

      for (const level of ['error', 'warn'] as const) {
        console[level] = (...args: unknown[]) => {
          records.push({ level, text: format(args) });
          originals[level](...args);
        };
      }
    },

    /** Restore the console and return what would fail the test. */
    stop(): ConsoleRecord[] {
      console.error = originals.error;
      console.warn = originals.warn;

      return records.filter(
        (r) =>
          (r.level === 'error' || r.text.startsWith('[Vue warn]')) &&
          !BENIGN_BROWSER_NOTICES.some((pattern) => pattern.test(r.text)),
      );
    },
  };
})();

/**
 * Visual baselines are authored in the devcontainer and compared in CI — both
 * Linux, where `fonts.conf` pins every generic family to the bundled
 * Liberation 2.1.5 files (`src/test/fonts`). No other
 * host renders the same glyphs (macOS ignores fontconfig), so elsewhere the
 * comparison is skipped and only the behaviour assertions around it run.
 * `test:update` therefore never writes a baseline from a non-Linux checkout.
 * Firefox and WebKit run the behaviour assertions only (ADR-0077).
 */
export const VISUAL_BASELINES =
  server.platform === 'linux' && server.browser === 'chromium';

/**
 * A **Chromium-only spec** (ADR-0077): `chromiumOnly(reason)(name, fn)` is
 * `it(name, fn)`, skipped on Firefox and WebKit with `reason` as the skip
 * note. The reason is test tooling only Chromium has (CDP-driven input); a
 * component fault on another engine is a bug to fix, never a reason. Never
 * used in a conformance suite; `lint:engines` lists every use.
 */
export const chromiumOnly =
  (reason: string) =>
  (
    name: string,
    fn: (context: TestContext) => Promise<void> | void,
    timeout?: number,
  ): void => {
    it(
      name,
      (context) => {
        context.skip(server.browser !== 'chromium', `Chromium only: ${reason}`);

        return fn(context);
      },
      timeout,
    );
  };

let skipNoticed = false;

export async function matchScreenshotInBothModes(
  target: Element | Locator,
  name: string,
  options?: ScreenshotMatcherOptions,
): Promise<void> {
  if (!VISUAL_BASELINES) {
    if (!skipNoticed) {
      skipNoticed = true;
      console.log(
        `[csc-ui] visual baselines compare on linux Chromium only — skipped on ${server.platform} ${server.browser}`,
      );
    }

    return;
  }

  const locator =
    target instanceof Element ? page.elementLocator(target) : target;

  for (const mode of ['light', 'dark'] as const) {
    setThemeMode(mode);
    await settled();
    await expect.element(locator).toMatchScreenshot(`${name}-${mode}`, options);
  }

  setThemeMode('light');
}

/**
 * One visual baseline per theme mode: `<name>-light.png` and `<name>-dark.png`
 * beside the spec. Pass `mounted.stage` for a component, `page` for a
 * top-layer surface.
 */
/**
 * Move the pointer to the top-left corner. Test files share one page, so the
 * pointer left by another file's click would otherwise rest over the element
 * under test and paint its hover state into a baseline. The setup file calls
 * this before every test; call it again after a click when a later screenshot
 * must not show hover — only while nothing modal or inert is open.
 */
export async function parkPointer(): Promise<void> {
  const park = document.createElement('div');

  park.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px';
  document.body.append(park);
  await userEvent.hover(park);
  park.remove();
}

/**
 * Run `body` with the OS reduced-motion preference off. Every spec runs under
 * `reduce` (vitest.browser.shared.ts), where components drop their motion
 * (ADR-0057); a spec that asserts a transition or animation itself opts back
 * in here. The preference is restored even when `body` throws.
 */
export async function withMotion(body: () => Promise<void>): Promise<void> {
  await commands.emulateReducedMotion('no-preference');

  try {
    await body();
  } finally {
    await commands.emulateReducedMotion('reduce');
  }
}
