// The mark is the app's own "done" checkbox.
export default function Logo() {
  return (
    <span className="flex items-center gap-2 text-[15px] font-medium text-ink">
      <span className="grid size-5 place-items-center rounded-md bg-accent text-on-accent" aria-hidden>
        <svg viewBox="0 0 12 12" fill="none" className="size-3">
          <path d="M2.5 6.2 5 8.5l4.5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      TaskFlow
    </span>
  );
}
