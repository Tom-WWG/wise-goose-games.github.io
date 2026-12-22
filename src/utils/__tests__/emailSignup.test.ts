import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import EmailSignup from '../../components/EmailSignup';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('EmailSignup submit guard', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  });

  it('a second submit while one is in flight sends nothing', async () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchMock);
    act(() => root.render(createElement(EmailSignup, { action: 'https://forms.test/x', placement: 'pp-email' })));
    const form = host.querySelector('form')!;
    (host.querySelector('input[name="email"]') as HTMLInputElement).value = 'player@example.com';
    await act(async () => {
      // Two submits before React re-renders (state would still read 'idle').
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('allows a retry after a failed submit', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(new Response('', { status: 500 })));
    vi.stubGlobal('fetch', fetchMock);
    act(() => root.render(createElement(EmailSignup, { action: 'https://forms.test/x', placement: 'pp-email' })));
    (host.querySelector('input[name="email"]') as HTMLInputElement).value = 'player@example.com';
    await act(async () => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    (host.querySelector('input[name="email"]') as HTMLInputElement).value = 'player@example.com';
    await act(async () => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
