export default function Loading({ label = 'Memuat...' }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-ink-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-100 border-t-amber" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
