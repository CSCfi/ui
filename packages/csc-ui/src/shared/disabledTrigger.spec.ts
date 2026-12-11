/**
 * Disabled trigger (CONTEXT.md "Trigger"): what an overlay reads as a disabled
 * trigger, and the watch that tells an open overlay one turned disabled.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mount, settle } from '../test/harness';
import { isDisabledTrigger, watchDisabling } from './disabledTrigger';

const cleanup: (() => void)[] = [];

afterEach(() => {
  for (const undo of cleanup.splice(0)) undo();
});

const attach = <T extends HTMLElement>(
  el: T,
  parent: Element = document.body,
): T => {
  parent.append(el);
  cleanup.push(() => el.remove());

  return el;
};

describe('isDisabledTrigger', () => {
  it('reads a native control by :disabled', () => {
    const button = attach(document.createElement('button'));

    expect(isDisabledTrigger(button)).toBe(false);

    button.disabled = true;
    expect(isDisabledTrigger(button)).toBe(true);
  });

  it('reads a form-associated c-icon-button disabled by attribute or property', async () => {
    const m = await mount('c-icon-button', { attrs: { 'aria-label': 'More' } });

    cleanup.push(() => m.unmount());
    expect(isDisabledTrigger(m.host)).toBe(false);

    m.host.setAttribute('disabled', '');
    expect(isDisabledTrigger(m.host)).toBe(true);

    m.host.removeAttribute('disabled');
    (m.host as { disabled?: boolean } & HTMLElement).disabled = true;
    await settle();
    expect(isDisabledTrigger(m.host), 'the property reflects').toBe(true);
  });

  it('reads a c-button inside a disabled fieldset', async () => {
    const fieldset = attach(document.createElement('fieldset'));

    const m = await mount('c-button', { html: 'Open', parent: fieldset });

    cleanup.push(() => m.unmount());
    expect(isDisabledTrigger(m.host)).toBe(false);

    fieldset.disabled = true;
    expect(isDisabledTrigger(m.host)).toBe(true);
  });

  it('reads aria-disabled="true" only', () => {
    const div = attach(document.createElement('div'));

    div.setAttribute('role', 'button');
    div.setAttribute('aria-disabled', 'false');
    expect(isDisabledTrigger(div)).toBe(false);

    div.setAttribute('aria-disabled', 'true');
    expect(isDisabledTrigger(div)).toBe(true);
    expect(isDisabledTrigger(null)).toBe(false);
  });
});

describe('watchDisabling', () => {
  it('reports disabled and aria-disabled changes in the trees it watches, until detached', async () => {
    const fieldset = attach(document.createElement('fieldset'));

    const trigger = attach(document.createElement('button'), fieldset);

    const onChange = vi.fn();

    const detach = watchDisabling([trigger, trigger], onChange);

    trigger.setAttribute('aria-disabled', 'true');
    await settle();
    expect(onChange).toHaveBeenCalledTimes(1);

    fieldset.disabled = true;
    await settle();
    expect(onChange, 'a fieldset around the trigger').toHaveBeenCalledTimes(2);

    trigger.title = 'Unrelated';
    await settle();
    expect(onChange, 'other attributes').toHaveBeenCalledTimes(2);

    detach();
    trigger.disabled = true;
    await settle();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
