// src/components/EmailSignup.tsx
import { useRef, useState } from 'react';
import { emailSignupParams, sendGa4 } from '../utils/events';
import { getStoredUtms } from '../utils/utmSession';
import { trackAd } from '../utils/adTags';

type Props = { action: string; placement: string };
type State = 'idle' | 'submitting' | 'success' | 'error';

/** Renders nothing without an endpoint (PUBLIC_EMAIL_FORM_ACTION unset). */
export default function EmailSignup({ action, placement }: Props) {
  if (!action) return null;
  return <SignupForm action={action} placement={placement} />;
}

function SignupForm({ action, placement }: Props) {
  const [state, setState] = useState<State>('idle');
  // A ref, not state: a second submit can arrive before React re-renders.
  const inFlight = useRef(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;
    const email = String(new FormData(e.currentTarget).get('email') ?? '').trim();
    if (!email) return;
    inFlight.current = true;
    const inbound = getStoredUtms();
    setState('submitting');
    try {
      const body = new FormData();
      body.append('email', email);
      body.append('utm_campaign', inbound?.utm_campaign ?? '');
      const res = await fetch(action, { method: 'POST', body, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('bad status');
      // Only campaign fields and placement go to analytics, never the address.
      sendGa4('email_signup', emailSignupParams(inbound, placement));
      trackAd('Lead');
      setState('success');
    } catch {
      setState('error');
    } finally {
      inFlight.current = false;
    }
  }

  if (state === 'success') {
    return <p className="font-body text-base font-semibold text-center" role="status">Thanks! The link is on its way.</p>;
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-md mx-auto">
      <label htmlFor={`${placement}-email`} className="block font-body font-semibold text-sm mb-2">
        Email me the link for my PC
      </label>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={`${placement}-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          disabled={state === 'submitting'}
          className="flex-1 border border-border bg-surface px-4 py-3 focus:border-accent focus:outline-none disabled:opacity-50"
        />
        <button type="submit" disabled={state === 'submitting'} className="btn-primary disabled:opacity-60">
          {state === 'submitting' ? 'Sending' : 'Send'}
        </button>
      </div>
      {state === 'error' && (
        <p className="mt-2 text-sm text-red-400" role="alert">Something went wrong. Please try again.</p>
      )}
    </form>
  );
}
