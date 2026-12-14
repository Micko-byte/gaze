/**
 * Signed engagements: the Her Gaze Global pathways (sponsor, corporate training, delegate) and the Gaze Press
 * Digital-First eBook Publishing Package. One set of rules for the form and the server, so both refuse the same things.
 * Payment terms are the client's: her Master Terms for Her Gaze (20 Nov 2026) and her eBook package brief.
 */
import { hergazeTerms } from '@/content/hergazeTerms';

export type Pathway = 'sponsor' | 'training' | 'delegate' | 'ebook';
export type PayMethod = 'mpesa' | 'card' | 'paypal' | 'momo';

export const PAY_METHODS: ReadonlyArray<{ id: PayMethod; label: string }> = [
  { id: 'mpesa', label: 'M-Pesa' },
  { id: 'card', label: 'Card' },
  { id: 'paypal', label: 'PayPal' },
  { id: 'momo', label: 'MoMo' },
];

export const KES_PER_USD = 130;
export const MB = 1024 * 1024;

type Upload = { label: string; accept: ReadonlyArray<string>; required: boolean; max: number; note?: string };

export const pathways: Record<Pathway, {
  division: 'hergaze' | 'press';
  category: string;
  /** What the clickwrap box says. The client's words. */
  consent: string;
  termsVersion: string | null;
  organisationRequired: boolean;
  upload?: Upload;
  ebook?: boolean;
}> = {
  sponsor: {
    division: 'hergaze',
    category: 'Corporate Event Sponsorship',
    consent: 'I have read, understood, and irrevocably agree to the Her Gaze Global Master Terms, Corporate Sponsorship & Executive Engagement Agreement. I acknowledge that financial remittance constitutes a legally binding contract and accept the non-refundable policies, 30-day sponsor payment rules, and media release terms.',
    termsVersion: hergazeTerms.version,
    organisationRequired: true,
    upload: { label: 'High-resolution vector logo & brand assets', accept: ['.svg', '.eps', '.ai', '.png', '.pdf'], required: false, max: 8, note: 'Brand assets are due 21 days before the event. Upload them now, or send them before then.' },
  },
  training: {
    division: 'hergaze',
    category: 'B2B Corporate Training / Executive Retreat',
    consent: 'I have read, understood, and irrevocably agree to the Her Gaze Global Master Terms, Corporate Sponsorship & Executive Engagement Agreement. I acknowledge that financial remittance constitutes a legally binding contract and accept the non-refundable policies, 30-day sponsor payment rules, and media release terms.',
    termsVersion: hergazeTerms.version,
    organisationRequired: true,
  },
  delegate: {
    division: 'hergaze',
    category: 'Summit / Conference Delegate Pass',
    consent: 'I have read, understood, and irrevocably agree to the Her Gaze Global Master Terms, Corporate Sponsorship & Executive Engagement Agreement. I acknowledge that financial remittance constitutes a legally binding contract and accept the non-refundable policies, 30-day sponsor payment rules, and media release terms.',
    termsVersion: hergazeTerms.version,
    organisationRequired: false,
  },
  ebook: {
    division: 'press',
    category: 'Digital-First eBook Publishing Package',
    consent: 'I have read, understood, and irrevocably agree to the Gaze Press Global Master Publishing Terms & Conditions, and I confirm my manuscript is original.',
    // her Master Publishing Terms have not been received; until they are, the package cannot be signed
    termsVersion: null,
    organisationRequired: false,
    upload: { label: 'Your manuscript', accept: ['.docx', '.doc', '.pdf'], required: true, max: 1 },
    ebook: true,
  },
};

/** The eBook package: $350, a 75% deposit today and 25% on the first digital proof. */
export const EBOOK = { usd: 350, kes: 45500, depositShare: 0.75 };

/** The delegate seat, as on the Her Gaze page. Sponsorship tiers and training are quoted. */
export const DELEGATE_SEAT_KES = 10000;

export const programmes: Record<Pathway, ReadonlyArray<string>> = {
  sponsor: ['The Rebuilding Conference', 'The Singles Kingdom Summit', 'The Place of Waiting'],
  training: ['Women’s leadership workshop', 'Executive retreat', 'Organizational coaching programme'],
  delegate: ['The Rebuilding Conference', 'The Singles Kingdom Summit', 'The Place of Waiting'],
  ebook: [],
};

export type FileMeta = { name: string; size: number; type: string };

export type Submission = {
  pathway: Pathway;
  organisation: string;
  name: string;
  title: string;
  programme: string;
  /** YYYY-MM-DD. The event or training date; not asked for the eBook. */
  eventDate: string;
  email: string;
  phone: string;
  seats: number;
  penName: string;
  bookTitle: string;
  genre: string;
  wordCount: number;
  payMethod: PayMethod;
  files: FileMeta[];
  agreed: boolean;
  signature: string;
};

export type Line = { label: string; kes: number | null; usd?: number; due: string };
export type Schedule = { lines: Line[]; notes: string[] };

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);
export const longDate = (s: string) => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Count back over working days (Monday to Friday). Public holidays are not taken out. */
export function workingDaysBefore(date: string, days: number): string {
  let d = parse(date);
  let left = days;
  while (left > 0) {
    d = new Date(d.getTime() - DAY);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) left--;
  }
  return iso(d);
}

export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / DAY);

/** What is paid, and when. `today` is YYYY-MM-DD. */
export function scheduleFor(s: Pick<Submission, 'pathway' | 'eventDate' | 'seats'>, today: string): Schedule {
  switch (s.pathway) {
    case 'ebook': {
      const kes = Math.round(EBOOK.kes * EBOOK.depositShare);
      return {
        lines: [
          { label: 'Initial commitment deposit (75%)', kes, usd: EBOOK.usd * EBOOK.depositShare, due: 'Today' },
          { label: 'Completion balance (25%)', kes: EBOOK.kes - kes, usd: EBOOK.usd * (1 - EBOOK.depositShare), due: 'When your first digital proof is released' },
        ],
        notes: ['The deposit starts the editorial work. The balance releases your final, unwatermarked EPUB and MOBI files.'],
      };
    }
    case 'delegate': {
      const seats = Math.max(1, s.seats || 1);
      return {
        lines: [{ label: `Delegate pass${seats > 1 ? `es × ${seats}` : ''} (100%)`, kes: DELEGATE_SEAT_KES * seats, due: 'Today' }],
        notes: ['Passes are non-refundable. A registered delegate may transfer the pass once, free of charge, to a colleague in the same organisation, with written notice at least 7 working days before the event.'],
      };
    }
    case 'training': {
      const balanceDue = s.eventDate ? `By ${longDate(workingDaysBefore(s.eventDate, 7))}` : '7 working days before delivery';
      return {
        lines: [
          { label: 'Initial commitment deposit (75%)', kes: null, due: 'Today' },
          { label: 'Completion balance (25%)', kes: null, due: balanceDue },
        ],
        notes: ['The fee is quoted for your programme. Rescheduling within 14 days of delivery carries a 20% surcharge.'],
      };
    }
    case 'sponsor': {
      const deadline = s.eventDate ? iso(new Date(parse(s.eventDate).getTime() - 30 * DAY)) : '';
      return {
        lines: [{ label: 'Sponsorship package (100%)', kes: null, due: deadline ? (deadline <= today ? 'Today' : `By ${longDate(deadline)}`) : '30 days before the event' }],
        notes: ['Sponsorships are paid in full at least 30 days before the event and are non-refundable. Brand assets are due 21 days before.'],
      };
    }
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^\+?[\d\s()-]{7,20}$/;

/** Everything wrong with a submission, by field. Empty when it can go. */
export function validate(s: Submission, today: string): Record<string, string> {
  const p = pathways[s.pathway];
  const e: Record<string, string> = {};
  if (!p) return { pathway: 'Choose how you would like to engage.' };
  const t = (v: string) => (v ?? '').trim();
  if (p.organisationRequired && !t(s.organisation)) e.organisation = 'Enter the organization’s legal name.';
  if (t(s.name).length < 3) e.name = 'Enter your full name.';
  if (!p.ebook && !t(s.title)) e.title = 'Enter your corporate title.';
  if (!p.ebook && !t(s.programme)) e.programme = 'Choose a programme, summit or tier.';
  if (!p.ebook) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.eventDate)) e.eventDate = 'Choose the event or training date.';
    else if (s.eventDate <= today) e.eventDate = 'Choose a date in the future.';
    else if (s.pathway === 'sponsor' && daysBetween(today, s.eventDate) < 30)
      e.eventDate = 'Sponsorships close 30 days before the event. For an event sooner than that, please speak to our team.';
  }
  if (!EMAIL.test(t(s.email))) e.email = 'Enter an email address like name@company.com.';
  if (!PHONE.test(t(s.phone))) e.phone = 'Enter a telephone number, with the country code.';
  if (s.pathway === 'delegate' && !(s.seats >= 1 && s.seats <= 50)) e.seats = 'Choose between 1 and 50 passes.';
  if (p.ebook) {
    if (!t(s.bookTitle)) e.bookTitle = 'Enter the title of your book.';
    if (!t(s.genre)) e.genre = 'Enter the genre.';
    if (!(s.wordCount >= 1000 && s.wordCount <= 1000000)) e.wordCount = 'Enter the word count, as a number.';
  }
  if (p.upload) {
    const files = s.files ?? [];
    if (p.upload.required && files.length === 0) e.files = 'Upload your manuscript before you continue.';
    else if (files.length > p.upload.max) e.files = `Upload at most ${p.upload.max} file${p.upload.max > 1 ? 's' : ''}.`;
    else {
      const bad = files.find((f) => !p.upload!.accept.some((x) => f.name.toLowerCase().endsWith(x)));
      const big = files.find((f) => f.size > 50 * MB);
      if (bad) e.files = `${bad.name} is not a ${p.upload.accept.join(', ')} file.`;
      else if (big) e.files = `${big.name} is over 50 MB.`;
    }
  } else if ((s.files ?? []).length) e.files = 'This engagement takes no uploads.';
  if (!PAY_METHODS.some((m) => m.id === s.payMethod)) e.payMethod = 'Choose how you will pay.';
  if (!p.termsVersion) e.agreed = 'These terms are not yet available to sign.';
  else if (!s.agreed) e.agreed = 'Tick the box to accept the terms.';
  if (t(s.signature).length < 3) e.signature = 'Type your full legal name to sign.';
  else if (t(s.signature).toLowerCase() !== t(s.name).toLowerCase()) e.signature = 'Type your name exactly as above.';
  return e;
}
