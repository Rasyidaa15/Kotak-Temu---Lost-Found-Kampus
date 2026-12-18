export default function EmptyState({ title, hint }) {
  return (
    <div className="ticket border-dashed py-14 text-center">
      <p className="font-display text-lg text-ink-700">{title}</p>
      {hint && <p className="mt-1 text-sm text-ink-400">{hint}</p>}
    </div>
  );
}
