import type { Metadata } from 'next';
import { PressNav } from '@/components/Press/PressNav';
import { PressFooter } from '@/components/Press/PressFooter';
import { PressMotion } from '@/components/Press/PressMotion';
import { EngagementForm } from '@/components/Engagement/EngagementForm';
import { EBOOK } from '@/lib/engagements';
import { kes } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Digital-First eBook Publishing Package · Gaze Press Global',
  description: 'Developmental editing to global eBook distribution: $350 / KES 45,500, in two milestones.',
};

/* The package as her brief sets it out (20 Nov 2026). */
const includes = [
  'Developmental editing',
  'Copyediting and proofreading',
  'Bespoke cover architecture',
  'ISBN assignment under Gaze Press Global',
  'Custom reflowable eBook formatting',
  'Final EPUB and MOBI master files for Kindle, Apple Books and global distribution',
];

export default function EbookPackagePage() {
  return (
    <div className="bg-press-paper font-text text-press-ink">
      <PressNav />
      <main className="px-5 pb-28 pt-36 md:px-10 md:pt-44">
        <div className="mx-auto max-w-[1100px]">
          <div data-loader-target className="grid gap-12 md:grid-cols-[1.3fr_1fr]">
            <div>
              <p className="text-[17px] tracking-[-0.02em]">[ Digital-First eBook Publishing Package ]</p>
              <h1 data-rise className="mt-6 text-[clamp(44px,6vw,104px)] font-normal leading-[0.96] tracking-[-0.04em]">Your book, published to every screen.</h1>
              <p className="mt-8 max-w-xl text-lg font-light leading-relaxed">
                Submit your manuscript, sign the Master Publishing Terms, and pay the deposit to begin. You approve a watermarked
                first proof before the balance releases your final files.
              </p>
            </div>
            <div className="self-end">
              <p className="font-press-head text-[clamp(56px,7vw,112px)] leading-[0.9] tabular-nums">${EBOOK.usd}</p>
              <p className="mt-3 text-[17px] tracking-[-0.02em] text-[#5A5550]">{kes(EBOOK.kes)} · in two milestones</p>
              <ul className="mt-8 border-t border-[rgba(17,17,17,0.15)] text-[15px]">
                {includes.map((x) => (
                  <li key={x} className="border-b border-[rgba(17,17,17,0.15)] py-3">{x}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-24">
            <EngagementForm
              initial="ebook"
              choices={['ebook']}
              tone="press"
              terms={
                <div className="grid gap-4 text-[15px] leading-relaxed">
                  <p className="text-[17px] tracking-[-0.02em]">Gaze Press Global Master Publishing Terms &amp; Conditions</p>
                  <p>
                    The Master Publishing Terms for the eBook package are being finalized and will appear here in full. Signing
                    opens as soon as they do. Until then, you can prepare your details and manuscript, or ask us about the package
                    on WhatsApp.
                  </p>
                </div>
              }
            />
          </div>
        </div>
      </main>
      <PressFooter />
      <PressMotion />
    </div>
  );
}
