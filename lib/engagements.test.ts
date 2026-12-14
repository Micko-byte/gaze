// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { scheduleFor, validate, workingDaysBefore, type Submission } from './engagements';

const today = '2026-11-20';
const base: Submission = {
  pathway: 'delegate', organisation: '', name: 'Jane Wanjiru', title: 'Director', programme: 'The Rebuilding Conference',
  eventDate: '2027-03-01', email: 'jane@company.co.ke', phone: '+254 700 000 000', seats: 2, penName: '', bookTitle: '',
  genre: '', wordCount: 0, payMethod: 'mpesa', files: [], agreed: true, signature: 'Jane Wanjiru',
};

describe('engagements', () => {
  it('accepts a complete delegate registration and charges every seat in full', () => {
    expect(validate(base, today)).toEqual({});
    expect(scheduleFor(base, today).lines).toEqual([{ label: 'Delegate passes × 2 (100%)', kes: 20000, due: 'Today' }]);
  });

  it('holds payment until the terms are accepted and signed with the same name', () => {
    expect(validate({ ...base, agreed: false }, today).agreed).toBeTruthy();
    expect(validate({ ...base, signature: 'J W' }, today).signature).toBeTruthy();
  });

  it('closes sponsorship 30 days before the event, and needs the organization', () => {
    const s = { ...base, pathway: 'sponsor' as const, organisation: 'Acme Ltd', eventDate: '2026-12-10' };
    expect(validate(s, today).eventDate).toMatch(/30 days/);
    expect(validate({ ...s, eventDate: '2027-02-01' }, today)).toEqual({});
    expect(validate({ ...s, organisation: '' }, today).organisation).toBeTruthy();
    expect(scheduleFor({ ...s, eventDate: '2027-02-01' }, today).lines[0].due).toBe('By 2 January 2027');
  });

  it('dates the training balance 7 working days before delivery', () => {
    expect(workingDaysBefore('2026-12-14', 7)).toBe('2026-12-03');
    const lines = scheduleFor({ pathway: 'training', eventDate: '2026-12-14', seats: 0 }, today).lines;
    expect(lines.map((l) => l.due)).toEqual(['Today', 'By 3 December 2026']);
  });

  it('splits the eBook package 75/25 and will not take it without a manuscript or before its terms exist', () => {
    const lines = scheduleFor({ pathway: 'ebook', eventDate: '', seats: 0 }, today).lines;
    expect(lines.map((l) => [l.kes, l.usd])).toEqual([[34125, 262.5], [11375, 87.5]]);
    const e = { ...base, pathway: 'ebook' as const, bookTitle: 'A Book', genre: 'Memoir', wordCount: 60000, eventDate: '' };
    expect(validate(e, today).files).toMatch(/manuscript/);
    expect(validate({ ...e, files: [{ name: 'book.docx', size: 1000, type: '' }] }, today).agreed).toMatch(/not yet available/);
    expect(validate({ ...e, files: [{ name: 'book.exe', size: 1000, type: '' }] }, today).files).toMatch(/not a/);
  });
});
