// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

const future = new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10);
const sponsor = {
  pathway: 'sponsor', organisation: 'Acme Ltd', name: 'Jane Wanjiru', title: 'CEO', programme: 'The Rebuilding Conference',
  eventDate: future, email: 'jane@acme.co.ke', phone: '+254700000000', seats: 1, penName: '', bookTitle: '', genre: '',
  wordCount: 0, payMethod: 'card', files: [{ name: 'Acme logo.svg', size: 2000, type: 'image/svg+xml' }], agreed: true, signature: 'Jane Wanjiru',
};
const post = (body: unknown) =>
  POST(new Request('http://x/api/engagements', { method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': '41.90.1.2, 10.0.0.1', 'user-agent': 'test' } }));

describe('/api/engagements', () => {
  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  });

  it('says whether it is switched on', async () => {
    expect(await (await GET()).json()).toEqual({ configured: true });
    delete process.env.SUPABASE_URL;
    expect(await (await GET()).json()).toEqual({ configured: false });
    expect((await post(sponsor)).status).toBe(503);
  });

  it('records the signature with the IP and terms version, then signs an upload for each file', async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      if (url.includes('/storage/')) return Response.json({ url: '/object/upload/sign/engagement-files/x?token=t' });
      return new Response(null, { status: 201 });
    }));
    const r = await post(sponsor);
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j.reference).toMatch(/^HG-[0-9A-F]{6}$/);
    const row = calls[0].body as Record<string, unknown>;
    expect(calls[0].url).toBe('https://proj.supabase.co/rest/v1/engagements');
    expect(row).toMatchObject({ pathway: 'sponsor', division: 'hergaze', ip: '41.90.1.2', signature_name: 'Jane Wanjiru', terms_version: 'HGG-MT-2026-11-20' });
    expect(row.details).not.toHaveProperty('signature');
    expect(calls[1].url).toBe(`https://proj.supabase.co/storage/v1/object/upload/sign/engagement-files/sponsor/${j.reference}/Acme-logo.svg`);
    expect(j.uploads).toEqual([{ name: 'Acme logo.svg', url: 'https://proj.supabase.co/storage/v1/object/upload/sign/engagement-files/x?token=t' }]);
  });

  it('refuses an unsigned submission without saving anything', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const r = await post({ ...sponsor, agreed: false });
    expect(r.status).toBe(422);
    expect((await r.json()).errors.agreed).toBeTruthy();
    expect(f).not.toHaveBeenCalled();
  });
});
