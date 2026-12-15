// @vitest-environment node
import { revalidateTag } from 'next/cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }));

const sheet = { settings: { extraStepFt: 2, extraStepKes: 3500, twoSeaterPct: 75, oneSeaterPct: 50 }, pieces: { 'simba-sofa': { price: 185000 } } };
const post = (body: unknown) => POST(new Request('http://x/api/price-sheet', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }));

describe('/api/price-sheet', () => {
  beforeEach(() => {
    vi.stubEnv('PRICE_SHEET_PASSWORD', 'right-password');
    vi.stubEnv('SUPABASE_URL', 'https://proj.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key');
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.mocked(revalidateTag).mockClear();
  });

  it('tells the page whether saving is switched on, and nothing else', async () => {
    expect(await (await GET()).json()).toEqual({ configured: true });
    vi.stubEnv('PRICE_SHEET_PASSWORD', '');
    expect(await (await GET()).json()).toEqual({ configured: false });
    expect((await post({ password: '', sheet })).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refuses a wrong password, a bad sheet or a broken body without saving', async () => {
    expect((await post({ password: 'guess', sheet })).status).toBe(401);
    expect((await post({ password: 'right-password', sheet: { ...sheet, pieces: { nope: { price: 1 } } } })).status).toBe(400);
    expect((await post('not json')).status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('saves the cleaned sheet and refreshes the site', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 201 }));
    const r = await post({ password: 'right-password', sheet });
    expect(await r.json()).toEqual({ ok: true, priced: 1 });
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://proj.supabase.co/rest/v1/price_sheets');
    expect(JSON.parse(init.body as string)).toEqual({ sheet });
    expect(revalidateTag).toHaveBeenCalledWith('prices');
  });

  it('reports a failed save and leaves the site alone', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 500 }));
    expect((await post({ password: 'right-password', sheet })).status).toBe(502);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});