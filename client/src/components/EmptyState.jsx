export default function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-xs text-[13px] text-ink-3">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
