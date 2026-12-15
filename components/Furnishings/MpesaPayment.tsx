'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { furnContact } from '@/content/furnishings';
import { kes } from '@/lib/pricing';

const WAIT_MS = 180_000;
type State = 'sending' | 'waiting' | 'paid' | 'failed' | 'quiet';

/** Sends the M-Pesa prompt for an order's deposit and waits to hear that it was paid. */
export function MpesaPayment({ id, phone, deposit, onPaid }: { id: string; phone: string; deposit: number; onPaid: (receipt: string) => void }) {
  const [state, setState] = useState<State>('sending');
  const [number, setNumber] = useState(phone);
  const [error, setError] = useState('');
  const started = useRef(false);

  const check = useCallback(async () => {
    const r = await fetch(`/api/orders?id=${id}`).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { status: string; receipt: string | null }) : null;
    if (j?.status === 'paid') {
      setState('paid');
      onPaid(j.receipt ?? '');
    }
    return j?.status ?? null;
  }, [id, onPaid]);

  const prompt = useCallback(
    async (to: string) => {
      setState('sending');
      setError('');
      const r = await fetch('/api/orders/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, phone: to }) }).catch(() => null);
      if (r?.ok) return setState('waiting');
      setError((await r?.json().catch(() => null))?.error ?? 'Please check your connection and try again.');
      setState('failed');
    },
    [id],
  );

  // on arrival, or after the phone reloaded the page: pick up where the payment stands before asking for another
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    check().then((s) => {
      if (s === 'none') prompt(phone);
      else if (s === 'pending') setState('waiting');
      else if (s !== 'paid') setState('failed');
    });
  }, [check, prompt, phone]);

  useEffect(() => {
    if (state !== 'waiting') return;
    const since = Date.now();
    const t = setInterval(async () => {
      const s = await check();
      if (s === 'failed') setState('failed');
      else if (s !== 'paid' && Date.now() - since > WAIT_MS) setState('quiet');
    }, 4000);
    return () => clearInterval(t);
  }, [state, check]);

  return (
    <div className="mx-auto mt-8 max-w-md bg-[#F6F1EA] p-7 text-left" role="status">
      {state === 'sending' && <p className="text-lg font-light">Sending the M-Pesa prompt…</p>}
      {state === 'waiting' && (
        <>
          <p className="font-furn text-[28px] leading-tight">Check your phone</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A4640]">Enter your M-Pesa PIN to pay the {kes(deposit)} deposit. This page updates by itself.</p>
        </>
      )}
      {state === 'paid' && (
        <>
          <p className="font-furn text-[28px] leading-tight">Your deposit is paid</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A4640]">
            We have received {kes(deposit)} and your order is confirmed. Send it to us on WhatsApp below, and our team will reply with your date.
          </p>
        </>
      )}
      {(state === 'failed' || state === 'quiet') && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            prompt(number);
          }}
        >
          <p className="font-furn text-[28px] leading-tight">{state === 'quiet' ? 'We have not heard from M-Pesa' : 'The deposit is not paid yet'}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#4A4640]">
            {error || (state === 'quiet' ? 'If M-Pesa has already sent you a confirmation, please don’t pay again: call us and we will check.' : 'Your order is saved. You can try the prompt again, or use another number.')}
          </p>
          <label className="mt-5 flex flex-col gap-1">
            <span className="text-[12px] text-[#6F6A62]">M-Pesa number</span>
            <input type="tel" required value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="tel" className="w-full border-b border-[rgba(30,30,34,0.35)] bg-transparent py-2.5 text-base outline-none focus:border-furn-ink" />
          </label>
          <button type="submit" className="mt-5 w-full rounded-full bg-furn-ink px-7 py-4 text-[11px] font-medium uppercase tracking-[0.22em] text-furn-linen transition-colors hover:bg-furn-walnut">
            Send the prompt again
          </button>
          <p className="mt-4 text-[13px] text-[#6F6A62]">
            Or call <a href={`tel:${furnContact.phones[0].tel}`} className="underline underline-offset-4">{furnContact.phones[0].label}</a>.
          </p>
        </form>
      )}
    </div>
  );
}
