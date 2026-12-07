export default function StatsCards({ stats, loading = false }) {
  const { total, pending, completed, rate } = stats;
  const figures = [
    ['Total', total],
    ['Pending', pending],
    ['Completed', completed],
    ['Completion', `${rate}%`],
  ];

  return (
    <section aria-label="Summary" className="card p-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {figures.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[13px] text-ink-2">{label}</dt>
            <dd className="mt-2 font-mono text-[28px] leading-none font-medium text-ink tabular-nums">
              {loading ? '–' : value}
            </dd>
          </div>
        ))}
      </dl>

      {/* One segment per task, finished ones first and lit in the accent */}
      <div
        role="progressbar"
        aria-label="Tasks completed"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={rate}
        className="mt-6 flex h-2"
        style={{ gap: total > 60 ? 0 : total > 24 ? 2 : 4 }}
      >
        {total === 0 ? (
          <span className="flex-1 rounded-[2px] bg-line-strong" />
        ) : (
          Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={`flex-1 rounded-[2px] transition-colors duration-300 ${i < completed ? 'bg-accent' : 'bg-line-strong'}`}
            />
          ))
        )}
      </div>
    </section>
  );
}
