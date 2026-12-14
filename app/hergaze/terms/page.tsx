import type { Metadata } from 'next';
import Link from 'next/link';
import { houses } from '@/content/houses';
import { hergazeTerms } from '@/content/hergazeTerms';
import { HouseFooter } from '@/components/House/HouseFooter';
import { HerGazeBar } from '@/components/HerGaze/HerGazeBar';
import { HerGazeTerms } from '@/components/HerGaze/HerGazeTerms';

export const metadata: Metadata = {
  title: 'Master Terms & Sponsorship Governance · Her Gaze Global',
  description: 'The Her Gaze Global Master Terms, Corporate Sponsorship & Executive Engagement Agreement.',
};

const house = houses.find((h) => h.id === 'hergaze')!;

export default function HerGazeTermsPage() {
  return (
    <div className="bg-her-blush font-her-text text-her-noir">
      <HerGazeBar />
      <main className="px-5 pb-28 pt-20 md:px-10 md:pt-28">
        <div className="mx-auto grid max-w-[1200px] gap-14 md:grid-cols-[1fr_2fr]">
          <div className="md:sticky md:top-[160px] md:self-start">
            <p className="text-[12px] uppercase tracking-[0.24em]">[ Master Terms &amp; Sponsorship Governance ]</p>
            <h1 className="mt-6 font-her-head text-[clamp(36px,4vw,64px)] leading-[1.02]">{hergazeTerms.title}</h1>
            <p className="mt-6 text-[14px] text-[rgba(26,26,26,0.62)]">Her Gaze Global, an official subsidiary of Gaze Holdings Limited.</p>
            <div className="mt-10 flex flex-col items-start gap-3">
              <a href={hergazeTerms.pdf} download className="rounded-full border border-her-noir px-7 py-3 text-[12px] uppercase tracking-[0.22em] transition-colors hover:bg-her-noir hover:text-her-blush">Download the PDF</a>
              <Link href="/hergaze#engage" className="rounded-full bg-her-magenta px-7 py-3 text-[12px] uppercase tracking-[0.22em] text-white transition-colors hover:bg-her-noir">Engage with Her Gaze</Link>
            </div>
          </div>
          <HerGazeTerms />
        </div>
      </main>
      <HouseFooter house={house} textFont="font-her-text" extra={{ label: 'Master Terms & Sponsorship Governance', href: '/hergaze/terms' }} />
    </div>
  );
}
