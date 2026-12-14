/** The signing form dressed for each house. */
export type FormTheme = {
  field: string;
  label: string;
  heading: string;
  chip: (on: boolean) => string;
  button: string;
  box: string;
  muted: string;
  error: string;
};

export const themes = {
  /* Her Gaze: blush ground, noir type, one magenta action */
  her: {
    field: 'w-full border-b border-[rgba(26,26,26,0.35)] bg-transparent py-2 text-[17px] outline-none transition-colors placeholder:text-[#8A7A70] focus:border-her-noir',
    label: 'text-[11px] uppercase tracking-[0.22em] text-[rgba(26,26,26,0.7)]',
    heading: 'font-her-head text-[clamp(28px,2.6vw,40px)] leading-[1.05]',
    chip: (on: boolean) => `rounded-full border px-5 py-2.5 text-[12px] uppercase tracking-[0.18em] transition-colors ${on ? 'border-her-noir bg-her-noir text-her-blush' : 'border-[rgba(26,26,26,0.3)] hover:border-her-noir'}`,
    button: 'rounded-full bg-her-magenta px-9 py-4 text-[12px] uppercase tracking-[0.24em] text-white transition-colors hover:bg-her-noir',
    box: 'bg-white/60 ring-1 ring-[rgba(26,26,26,0.15)]',
    muted: 'text-[rgba(26,26,26,0.62)]',
    error: 'text-[13px] text-[#B0123B]',
  },
  /* Gaze Press: paper and ink, the house's single sans */
  press: {
    field: 'w-full border-b border-[rgba(17,17,17,0.35)] bg-transparent py-2 text-[17px] tracking-[-0.02em] outline-none placeholder:text-[#8A847A] focus:border-press-ink',
    label: 'text-[15px] tracking-[-0.02em] text-[#5A5550]',
    heading: 'font-text text-[clamp(28px,2.6vw,40px)] font-normal leading-[1.05] tracking-[-0.04em]',
    chip: (on: boolean) => `rounded-[3px] px-[14px] py-[8px] text-[15px] tracking-[-0.02em] ring-1 transition-colors ${on ? 'bg-press-ink text-press-paper ring-press-ink' : 'ring-[rgba(17,17,17,0.3)] hover:ring-press-ink'}`,
    button: 'rounded-[3px] bg-press-ink px-[18px] py-[10px] text-[17px] tracking-[-0.02em] text-press-paper transition-colors hover:bg-press-rose hover:text-press-ink',
    box: 'bg-white/70 ring-1 ring-[rgba(17,17,17,0.15)]',
    muted: 'text-[#5A5550]',
    error: 'text-[13px] text-[#B0123B]',
  },
} satisfies Record<string, FormTheme>;

export type Tone = keyof typeof themes;
