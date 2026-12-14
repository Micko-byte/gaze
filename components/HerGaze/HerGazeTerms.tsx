import { hergazeTerms } from '@/content/hergazeTerms';

/** The Her Gaze Global Master Agreement, set for reading on the page and inside the signing form. */
export function HerGazeTerms({ compact }: { compact?: boolean }) {
  const h = compact ? 'text-[15px] font-medium uppercase tracking-[0.12em]' : 'font-her-head text-[clamp(22px,2vw,30px)] leading-tight';
  return (
    <div className={`grid ${compact ? 'gap-6 text-[14px]' : 'gap-10 text-[16px]'} leading-relaxed`}>
      <section>
        <h3 className={h}>{hergazeTerms.preambleTitle}</h3>
        {hergazeTerms.preamble.map((p) => <p key={p} className="mt-3">{p}</p>)}
      </section>
      {hergazeTerms.sections.map((sec) => (
        <section key={sec.heading}>
          <h3 className={h}>{sec.heading}</h3>
          {sec.clauses.map(([n, title, body]) => (
            <p key={n} className="mt-3">
              <span className="mr-2 tabular-nums">{n}</span>
              <strong className="font-medium">{title}</strong> {body}
            </p>
          ))}
        </section>
      ))}
      <section>
        <h3 className={h}>Execution & Binding Authorization</h3>
        <p className="mt-3">{hergazeTerms.execution}</p>
      </section>
    </div>
  );
}
