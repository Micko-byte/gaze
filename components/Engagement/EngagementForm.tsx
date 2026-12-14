'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { furnContact } from '@/content/furnishings';
import {
  EBOOK, KES_PER_USD, PAY_METHODS, longDate, pathways, programmes, scheduleFor, validate,
  type FileMeta, type PayMethod, type Pathway, type Submission,
} from '@/lib/engagements';
import { kes } from '@/lib/pricing';
import { themes, type FormTheme, type Tone } from './themes';


const usd = (n: number) => `US$${n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function Step({ n, title, children, theme }: { n: number; title: string; children: ReactNode; theme: FormTheme }) {
  return (
    <fieldset className="grid items-start gap-8 border-t border-current/20 pt-10 md:grid-cols-[14rem_1fr]">
      <legend className="contents">
        <span className="block md:col-start-1 md:row-start-1">
          <span className={`${theme.label} block`}>Step {n}</span>
          <span className={`${theme.heading} mt-2 block`}>{title}</span>
        </span>
      </legend>
      <div className="grid gap-7 md:col-start-2 md:row-start-1">{children}</div>
    </fieldset>
  );
}

/**
 * The three-step engagement: the intake schedule, the clickwrap (the full agreement, the client's consent wording and a
 * typed signature), then the remittance, which stays locked until the first two are complete. The server records the
 * signature with its own time and the signer's IP. Payment requests are sent by the team until a gateway is connected.
 */
export function EngagementForm({ initial, choices, terms, tone }: { initial: Pathway; choices: ReadonlyArray<Pathway>; terms: ReactNode; tone: Tone }) {
  const theme = themes[tone];
  const [s, setS] = useState<Submission>({
    pathway: initial, organisation: '', name: '', title: '', programme: '', eventDate: '', email: '', phone: '', seats: 1,
    penName: '', bookTitle: '', genre: '', wordCount: 0, payMethod: 'mpesa', files: [], agreed: false, signature: '',
  });
  const [files, setFiles] = useState<File[]>([]);
  const [online, setOnline] = useState<boolean | null>(null);
  const [today, setToday] = useState('');
  const [now, setNow] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'error'; text?: string }>({ kind: 'idle' });
  const [done, setDone] = useState<{ reference?: string; whatsapp?: string } | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const website = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);

  // dates are read in the browser: the page itself is built ahead of time
  useEffect(() => {
    setToday(todayIso());
    const tick = () => setNow(new Date().toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }));
    tick();
    const t = window.setInterval(tick, 30000);
    fetch('/api/engagements').then((r) => r.json()).then((j) => setOnline(Boolean(j.configured))).catch(() => setOnline(false));
    return () => window.clearInterval(t);
  }, []);

  const p = pathways[s.pathway];
  const set = <K extends keyof Submission>(k: K, v: Submission[K]) => setS((x) => ({ ...x, [k]: v }));
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const errors = useMemo(() => (today ? validate(s, today) : {}), [s, today]);
  const ready = today !== '' && Object.keys(errors).length === 0;
  const schedule = scheduleFor(s, today || todayIso());
  const err = (k: string) => (touched[k] && errors[k] ? <span className={theme.error}>{errors[k]}</span> : null);
  const field = (k: keyof Submission, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, required = true) => (
    <label className="flex flex-col gap-1">
      <span className={theme.label}>{label}{required ? '*' : ''}</span>
      <input
        {...props}
        value={String(s[k] ?? '')}
        onChange={(e) => set(k, (props.type === 'number' ? Number(e.target.value) : e.target.value) as never)}
        onBlur={() => touch(k)}
        aria-invalid={Boolean(touched[k] && errors[k])}
        className={theme.field}
      />
      {err(k)}
    </label>
  );

  const pickFiles = (list: FileList | null) => {
    const chosen = Array.from(list ?? []);
    setFiles(chosen);
    set('files', chosen.map<FileMeta>((f) => ({ name: f.name, size: f.size, type: f.type })));
    touch('files');
  };

  const summary = () =>
    [
      `Hello Gaze Holdings. ${p.category}.`,
      s.organisation && `Organization: ${s.organisation}`,
      `Name: ${s.name}${s.title ? `, ${s.title}` : ''}`,
      s.programme && `Programme: ${s.programme}`,
      s.eventDate && `Date: ${longDate(s.eventDate)}`,
      s.pathway === 'delegate' && `Passes: ${s.seats}`,
      s.bookTitle && `Book: ${s.bookTitle} (${s.genre}, ${s.wordCount.toLocaleString('en-GB')} words)${s.penName ? `, as ${s.penName}` : ''}`,
      `Email: ${s.email} · Phone: ${s.phone}`,
      `Paying by: ${PAY_METHODS.find((m) => m.id === s.payMethod)?.label}`,
      `I accept the terms. Signed: ${s.signature}, ${now}.`,
      files.length > 0 && `I will email my files: ${files.map((f) => f.name).join(', ')}`,
    ].filter(Boolean).join('\n');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (!online) {
      const href = `https://wa.me/${furnContact.whatsapp}?text=${encodeURIComponent(summary())}`;
      window.open(href, '_blank', 'noopener');
      setDone({ whatsapp: href });
      top.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setStatus({ kind: 'busy', text: 'Recording your signature…' });
    try {
      const r = await fetch('/api/engagements', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...s, website: website.current?.value ?? '' }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'Something went wrong. Please try again.');
      const uploads = j.uploads as { name: string; url: string }[];
      for (let i = 0; i < uploads.length; i++) {
        const u = uploads[i];
        setStatus({ kind: 'busy', text: `Uploading ${u.name} (${i + 1} of ${j.uploads.length})…` });
        const body = new FormData();
        body.append('cacheControl', '3600');
        body.append('', files.find((f) => f.name === u.name)!);
        const up = await fetch(u.url, { method: 'PUT', body });
        if (!up.ok) throw new Error(`Your details are saved (reference ${j.reference}), but ${u.name} did not upload. Please email it to us with that reference.`);
      }
      setDone({ reference: j.reference });
      setStatus({ kind: 'idle' });
      top.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (x) {
      setStatus({ kind: 'error', text: (x as Error).message });
    }
  };

  if (done) {
    const method = PAY_METHODS.find((m) => m.id === s.payMethod)?.label;
    return (
      <div ref={top} role="status" className="max-w-2xl py-6">
        <p className={theme.label}>{done.reference ? `Reference ${done.reference}` : 'Sent on WhatsApp'}</p>
        <p className={`${theme.heading} mt-4`}>
          Thank you, {s.name.split(' ')[0]}. {done.reference ? 'Your agreement is signed.' : 'Your signed details are ready to send.'}
        </p>
        <p className="mt-6 text-lg font-light leading-relaxed">
          {done.reference
            ? `Our team will send your ${method} payment request to ${s.email} within one working day. Your engagement is confirmed once payment clears.`
            : `Your details are in a WhatsApp message to our team. Send it, and they will reply with your ${method} payment request.`}
        </p>
        {done.whatsapp && (
          <a href={done.whatsapp} target="_blank" rel="noopener noreferrer" className={`${theme.button} mt-8 inline-block`}>Open WhatsApp again</a>
        )}
      </div>
    );
  }

  const missing = Object.values(errors);
  return (
    <form ref={top as never} onSubmit={submit} noValidate className="grid gap-14">
      <input ref={website} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute left-[-9999px] h-0 w-0" />

      <Step n={1} title={p.ebook ? 'You and your manuscript' : 'Engagement & registration'} theme={theme}>
        {choices.length > 1 && (
          <div className="flex flex-col gap-3">
            <span className={theme.label}>Engagement category*</span>
            <div className="flex flex-wrap gap-2">
              {choices.map((c) => (
                <button key={c} type="button" aria-pressed={s.pathway === c} onClick={() => setS((x) => ({ ...x, pathway: c, programme: '', files: [] }))} className={theme.chip(s.pathway === c)}>
                  {pathways[c].category}
                </button>
              ))}
            </div>
          </div>
        )}
        {!p.ebook && field('organisation', 'Entity / organization legal name', { autoComplete: 'organization' }, p.organisationRequired)}
        <div className="grid gap-7 sm:grid-cols-2">
          {field('name', p.ebook ? 'Legal name' : s.pathway === 'delegate' ? 'Delegate full name' : 'Authorized representative', { autoComplete: 'name' })}
          {p.ebook ? field('penName', 'Pen name', {}, false) : field('title', 'Corporate title', { autoComplete: 'organization-title' })}
        </div>
        {p.ebook ? (
          <>
            {field('bookTitle', 'Book title')}
            <div className="grid gap-7 sm:grid-cols-2">
              {field('genre', 'Genre')}
              {field('wordCount', 'Word count', { type: 'number', inputMode: 'numeric', min: 1000 })}
            </div>
          </>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className={theme.label}>{s.pathway === 'sponsor' ? 'Summit & sponsorship tier' : s.pathway === 'training' ? 'Programme' : 'Summit'}*</span>
              <select value={s.programme} onChange={(e) => set('programme', e.target.value)} onBlur={() => touch('programme')} className={theme.field}>
                <option value="">Choose…</option>
                {programmes[s.pathway].map((o) => <option key={o}>{o}</option>)}
              </select>
              {err('programme')}
            </label>
            {field('eventDate', s.pathway === 'training' ? 'Training date' : 'Event date', { type: 'date', min: today })}
          </div>
        )}
        <div className="grid gap-7 sm:grid-cols-2">
          {field('email', 'Official contact email', { type: 'email', autoComplete: 'email' })}
          {field('phone', 'Direct telephone', { type: 'tel', autoComplete: 'tel' })}
        </div>
        {s.pathway === 'delegate' && field('seats', 'Number of passes', { type: 'number', min: 1, max: 50, inputMode: 'numeric' })}
        {p.upload && (
          <label className="flex flex-col gap-2">
            <span className={theme.label}>{p.upload.label}{p.upload.required ? '*' : ''}</span>
            <input type="file" accept={p.upload.accept.join(',')} multiple={p.upload.max > 1} onChange={(e) => pickFiles(e.target.files)} className="text-[14px] file:mr-4 file:rounded-full file:border file:border-current file:bg-transparent file:px-4 file:py-2 file:text-[12px] file:uppercase file:tracking-[0.16em]" />
            <span className={`text-[13px] ${theme.muted}`}>{p.upload.accept.join(', ')} · up to 50 MB{p.upload.max > 1 ? ` each, ${p.upload.max} files` : ''}. {p.upload.note ?? ''}</span>
            {err('files')}
          </label>
        )}
      </Step>

      <Step n={2} title="The agreement" theme={theme}>
        <div tabIndex={0} aria-label="The full agreement" className={`max-h-[56svh] overflow-y-auto overscroll-contain p-6 md:p-8 ${theme.box}`} data-lenis-prevent>
          {terms}
        </div>
        <label className="flex items-start gap-4">
          <input type="checkbox" checked={s.agreed} disabled={!p.termsVersion} onChange={(e) => { set('agreed', e.target.checked); touch('agreed'); }} className="mt-1 h-5 w-5 shrink-0 accent-current" />
          <span className="text-[15px] leading-relaxed">{p.consent}</span>
        </label>
        {err('agreed')}
        <label className="flex flex-col gap-1">
          <span className={theme.label}>Electronic signature: type your full legal name*</span>
          <input value={s.signature} onChange={(e) => set('signature', e.target.value)} onBlur={() => touch('signature')} autoComplete="off" className={`${theme.field} font-[cursive] text-2xl`} />
          {err('signature')}
          <span className={`text-[13px] ${theme.muted}`}>Signed {now || 'now'}. The time and your IP address are recorded with your signature.</span>
        </label>
      </Step>

      <Step n={3} title="Remittance" theme={theme}>
        <dl className="border-t border-current/20">
          {schedule.lines.map((l) => (
            <div key={l.label} className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 border-b border-current/20 py-4">
              <dt>{l.label}</dt>
              <dd className="text-right tabular-nums">
                {l.kes !== null ? kes(l.kes) : 'Quoted by our team'}
                {l.kes !== null && <span className={`block text-[13px] ${theme.muted}`}>{usd(l.usd ?? Math.round((l.kes / KES_PER_USD) * 100) / 100)}</span>}
              </dd>
              <dd className={`col-span-2 text-[13px] ${theme.muted}`}>{l.due}</dd>
            </div>
          ))}
        </dl>
        {s.pathway === 'ebook' && <p className={`text-[13px] ${theme.muted}`}>Package total {usd(EBOOK.usd)} · {kes(EBOOK.kes)}.</p>}
        {schedule.notes.map((n) => <p key={n} className="text-[15px] leading-relaxed">{n}</p>)}
        <div className="flex flex-col gap-3">
          <span className={theme.label}>Pay by*</span>
          <div className="flex flex-wrap gap-2">
            {PAY_METHODS.map((m) => (
              <button key={m.id} type="button" aria-pressed={s.payMethod === m.id} onClick={() => set('payMethod', m.id as PayMethod)} className={theme.chip(s.payMethod === m.id)}>{m.label}</button>
            ))}
          </div>
          <span className={`text-[13px] ${theme.muted}`}>Our team sends your payment request as soon as your signature is in.</span>
        </div>
        <div>
          <button type="submit" disabled={!ready || status.kind === 'busy' || online === null} onClick={() => setTouched(Object.fromEntries(Object.keys(errors).map((k) => [k, true])))} className={`${theme.button} disabled:cursor-not-allowed disabled:opacity-40`}>
            {status.kind === 'busy' ? 'One moment…' : s.pathway === 'ebook' ? 'Sign & request my deposit' : 'Complete remittance & confirm'}
          </button>
          {status.text && <p role="status" className={`mt-4 text-[14px] ${status.kind === 'error' ? theme.error : ''}`}>{status.text}</p>}
          {!ready && missing.length > 0 && (
            <div className="mt-5">
              <p className={`text-[13px] ${theme.muted}`}>Still needed before you can confirm:</p>
              <ul className="mt-2 list-disc pl-5 text-[13px] leading-relaxed">
                {missing.slice(0, 6).map((m) => <li key={m}>{m}</li>)}
              </ul>
            </div>
          )}
          {online === false && ready && <p className={`mt-4 text-[13px] ${theme.muted}`}>This opens WhatsApp with your signed details for our team.</p>}
        </div>
      </Step>
    </form>
  );
}
