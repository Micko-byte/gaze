import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { houses } from '@/content/houses';
import { hergazeTerms } from '@/content/hergazeTerms';
import { pathways, type Pathway } from '@/lib/engagements';
import { HouseFooter } from '@/components/House/HouseFooter';
import { HerGazeBar } from '@/components/HerGaze/HerGazeBar';
import { HerGazeTerms } from '@/components/HerGaze/HerGazeTerms';
import { EngagementForm } from '@/components/Engagement/EngagementForm';

/* The three pathways from the Her Gaze page, each opening the same form on its own category. */
const routes = { sponsor: 'Partner as a Corporate Sponsor', training: 'Commission B2B Women’s Corporate Training', delegate: 'Register for Upcoming Summits' } as const;
type Props = { params: { path: keyof typeof routes } };

export function generateStaticParams() {
  return Object.keys(routes).map((path) => ({ path }));
}

export function generateMetadata({ params }: Props): Metadata {
  return routes[params.path] ? { title: `${routes[params.path]} · Her Gaze Global` } : {};
}

const house = houses.find((h) => h.id === 'hergaze')!;
const CHOICES: ReadonlyArray<Pathway> = ['sponsor', 'training', 'delegate'];

export default function EngagePage({ params }: Props) {
  if (!routes[params.path]) notFound();
  return (
    <div className="bg-her-blush font-her-text text-her-noir">
      <HerGazeBar />
      <main className="px-5 pb-28 pt-20 md:px-10 md:pt-28">
        <div className="mx-auto max-w-[1100px]">
          <p className="text-[12px] uppercase tracking-[0.24em]">[ {pathways[params.path].category} ]</p>
          <h1 className="mt-6 max-w-[18ch] font-her-head text-[clamp(44px,6vw,96px)] leading-[0.98]">{routes[params.path]}</h1>
          <p className="mt-8 max-w-xl text-lg font-light leading-relaxed">
            Three steps: your details, the Master Agreement, then remittance. The confirm button opens once the first two are
            complete.{' '}
            <Link href="/hergaze/terms" className="underline underline-offset-4">Read the agreement on its own</Link>.
          </p>
          <div className="mt-20">
            <EngagementForm
              initial={params.path}
              choices={CHOICES}
              tone="her"
              terms={
                <>
                  <p className="mb-6 text-[12px] uppercase tracking-[0.2em]">Her Gaze Global · {hergazeTerms.title}</p>
                  <HerGazeTerms compact />
                </>
              }
            />
          </div>
        </div>
      </main>
      <HouseFooter house={house} textFont="font-her-text" extra={{ label: 'Master Terms & Sponsorship Governance', href: '/hergaze/terms' }} />
    </div>
  );
}
