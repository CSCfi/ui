/**
 * Hosts that hold focusable content render a box (ADR-0090). From a box-less
 * host, Firefox's Tab walked the host's own children and re-entered a slotted
 * control. Focus stayed on the control, or went back to the first item. Each
 * case tabs from a button before the component to a button after it. No
 * control may come up twice, and Shift+Tab comes back. The overlays and
 * `c-button-group` have their own cases (anchored-overlays conformance,
 * CButtonGroup.spec).
 */
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { deepActiveElement, mount, settled, tabStop } from './harness';

interface Case {
  attrs?: Record<string, string>;
  html: string;
  props?: Record<string, unknown>;

  /** At least this many controls are tab stops on the way. */
  stops: number;
}

const BUTTON = '<c-button>Act</c-button>';

// A c-button as the first content: the shape that trapped Tab.
const FIRST_BUTTON = (props?: Record<string, unknown>): Case => ({
  html: BUTTON,
  props,
  stops: 1,
});

const CASES: Record<string, Case> = {
  // The two the docs examples hit: Tab from the last item went back to the
  // first.
  'c-accordion': {
    html: '<c-accordion-item heading="One" value="1">Body</c-accordion-item><c-accordion-item heading="Two" value="2">Body</c-accordion-item>',
    stops: 2,
  },
  'c-alert': FIRST_BUTTON(),
  'c-badge': FIRST_BUTTON(),
  'c-breadcrumb': {
    html: '<c-breadcrumb-item href="#a">A</c-breadcrumb-item><c-breadcrumb-item href="#b">B</c-breadcrumb-item><c-breadcrumb-item>C</c-breadcrumb-item>',
    stops: 2,
  },
  'c-card-actions': {
    html: '<c-button>One</c-button><c-button>Two</c-button>',
    stops: 2,
  },
  'c-card-content': FIRST_BUTTON(),
  'c-card-title': FIRST_BUTTON(),
  'c-list': FIRST_BUTTON(),
  'c-list-item-title': FIRST_BUTTON(),
  'c-loader': FIRST_BUTTON(),
  'c-login-card-actions': FIRST_BUTTON(),
  'c-login-card-content': FIRST_BUTTON(),
  'c-login-card-title': FIRST_BUTTON(),
  'c-main': FIRST_BUTTON(),
  'c-menu-label': FIRST_BUTTON(),
  // A closed modal's content takes no focus at all (CModal.spec); the walk
  // checks that Tab never sticks on it.
  'c-modal': { attrs: { 'aria-label': 'Dialog' }, html: BUTTON, stops: 0 },
  'c-progress-circle': FIRST_BUTTON({ value: 40 }),
  'c-side-navigation-title': FIRST_BUTTON(),
  'c-status': FIRST_BUTTON(),
  'c-toolbar': {
    html: '<c-icon-button aria-label="Menu"></c-icon-button><span>Service</span><c-button>Log out</c-button>',
    stops: 2,
  },
};

describe.each(Object.keys(CASES))('%s', (tag) => {
  it('lets Tab move past it without revisiting a control, and Shift+Tab back', async () => {
    const { attrs, html, props, stops } = CASES[tag];

    const m = await mount(tag, { attrs, html, props });

    await settled();

    const before = tabStop(m.stage, 'before');

    const after = tabStop(m.stage);

    before.focus();

    const visited: Element[] = [];

    for (let step = 0; step < 10; step++) {
      await userEvent.tab();

      if (document.activeElement === after) break;

      const control = deepActiveElement();

      expect(
        visited.includes(control!),
        `Tab came back to ${control?.outerHTML.slice(0, 60)}`,
      ).toBe(false);
      visited.push(control!);
    }

    expect(document.activeElement, 'Tab reached the button after').toBe(after);
    expect(visited.length).toBeGreaterThanOrEqual(stops);

    if (visited.length) {
      await userEvent.tab({ shift: true });
      expect(deepActiveElement()).toBe(visited.at(-1));
    }
  });
});
