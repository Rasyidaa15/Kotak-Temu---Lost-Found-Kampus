const STYLES = {
  found: 'bg-moss-100 text-moss-600 border-moss',
  pending_claim: 'bg-amber/20 text-amber-700 border-amber',
  claimed: 'bg-ink-100 text-ink-600 border-ink-400',
  returned: 'bg-ink-100 text-ink-400 border-ink-100',
  pending: 'bg-amber/20 text-amber-700 border-amber',
  approved: 'bg-moss-100 text-moss-600 border-moss',
  rejected: 'bg-rust-100 text-rust border-rust',
};

const LABELS = {
  found: 'Menunggu diklaim',
  pending_claim: 'Sedang diverifikasi',
  claimed: 'Sudah diklaim',
  returned: 'Sudah diambil',
  pending: 'Menunggu',
  approved: 'Disetujui',
  rejected: 'Ditolak',
};

export default function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        STYLES[status] || 'bg-ink-100 text-ink-600 border-ink-100'
      }`}
    >
      {LABELS[status] || status}
    </span>
  );
}
