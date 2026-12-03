/**
 * Behaviour spec for c-icon-button: the host's ARIA attributes name and
 * describe the inner native button.
 */
import { mdiCheck } from '@mdi/js';
import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';

import { describeButtonVariants } from '../../test/buttonVariants';
import {
  mount,
  recordEvents,
  roleInMode,
  setThemeMode,
  settle,
  settled,
} from '../../test/harness';
import { expectSlottedIconSize } from '../../test/slottedIcon';

describeButtonVariants('c-icon-button', {
  html: `<svg viewBox="0 0 24 24"><path d="${mdiCheck}" fill="currentColor" /></svg>`,
});

describe('c-icon-button', () => {
  it('forwards host ARIA attributes to the button under their own names', async () => {
    const { host, part } = await mount('c-icon-button', {
      attrs: {
        'aria-expanded': 'false',
        'aria-haspopup': 'dialog',
        'aria-label': 'Open calendar',
      },
    });

    const button = part('root');

    expect(button.getAttribute('aria-label')).toBe('Open calendar');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('ariahaspopup')).toBe(false);

    host.setAttribute('aria-expanded', 'true');
    host.removeAttribute('aria-haspopup');
    await settle();

    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.hasAttribute('aria-haspopup')).toBe(false);
  });
});

describe('c-icon-button loading', () => {
  it('sizes a slotted icon that sets none to the button: 18, 22 and 24px', async () => {
    for (const [size, px] of [
      ['x-small', 18],
      ['small', 22],
      ['default', 24],
    ] as const) {
      await expectSlottedIconSize('c-icon-button', px, {
        attrs: { 'aria-label': 'Star', size },
        label: '',
        slot: 'default',
      });
    }
  });

  it('keeps its slotted name and tells assistive technology it is busy', async () => {
    const { deep, host } = await mount('c-icon-button', {
      attrs: { loading: true },
      html: '<span class="sr-only">Save draft</span>',
    });

    const button = deep<HTMLButtonElement>('button');

    expect(host.querySelector('span')!.assignedSlot).not.toBeNull();
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');

    (host as { loading?: boolean } & HTMLElement).loading = false;
    await settle();

    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(button.hasAttribute('aria-disabled')).toBe(false);
  });
});

describe('c-icon-button appearance', () => {
  const paint = async (attrs: Record<string, boolean | string>) => {
    const { part } = await mount('c-icon-button', { attrs });

    await settled();

    const { backgroundColor, boxShadow, color } = getComputedStyle(
      part('root'),
    );

    return { backgroundColor, boxShadow, color };
  };

  it('paints each appearance as its deprecated boolean does', async () => {
    const filled = await paint({});

    expect(await paint({ appearance: 'filled' })).toEqual(filled);

    for (const appearance of ['ghost', 'outlined', 'text']) {
      const look = await paint({ appearance });

      expect(look, appearance).not.toEqual(filled);
      expect(look, appearance).toEqual(await paint({ [appearance]: true }));
    }
  });

  it('wins over the deprecated booleans when set', async () => {
    expect(await paint({ appearance: 'filled', text: true })).toEqual(
      await paint({}),
    );
    expect(await paint({ appearance: 'ghost', outlined: true })).toEqual(
      await paint({ appearance: 'ghost' }),
    );
  });
});

describe('c-icon-button disabled', () => {
  it('dims its icon to the disabled ink, as c-button does, in dark mode too', async () => {
    setThemeMode('dark');

    for (const attrs of [
      {},
      { appearance: 'ghost' },
      { appearance: 'text' },
      { appearance: 'outlined' },
    ] as Record<string, boolean | string>[]) {
      const { part } = await mount('c-icon-button', {
        attrs: { ...attrs, disabled: true },
      });

      expect(getComputedStyle(part('root')).color, JSON.stringify(attrs)).toBe(
        roleInMode('dark', '--c-on-surface-disabled'),
      );
    }
  });
});

// Disabled or loading, the root once took no pointer events, so a press fell
// through to whatever lay behind the button: a menu's trigger wrapper opened
// its panel, a clickable row ran its action.
describe('c-icon-button press when inactive', () => {
  it.each([
    ['disabled', { disabled: true }],
    ['loading', { loading: true }],
  ])(
    'a press on a %s button reaches no click listener behind it',
    async (_, attrs) => {
      const behind = document.createElement('div');

      behind.style.cssText = 'display:inline-block;padding:16px';
      document.body.append(behind);

      const m = await mount('c-icon-button', {
        attrs: { ...attrs, 'aria-label': 'More' },
        html: `<svg viewBox="0 0 24 24"><path d="${mdiCheck}" fill="currentColor" /></svg>`,
        parent: behind,
      });

      const clicks = recordEvents(behind, ['click']);

      try {
        // Forced: a user's press at the button's centre, which Playwright
        // would otherwise refuse to make on a disabled control.
        await userEvent.click(m.part('root'), { force: true });
        await settle();

        expect(clicks.names()).toEqual([]);
        expect(getComputedStyle(m.part('root')).pointerEvents).not.toBe('none');
      } finally {
        m.unmount();
        behind.remove();
      }
    },
  );
});
