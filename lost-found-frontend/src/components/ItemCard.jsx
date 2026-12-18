import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { resolveFileUrl } from '../api/client.js';
import SecureImage from './SecureImage.jsx';

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

// secure=true: foto dimuat dengan token (untuk barang milik sendiri yang fotonya belum disetujui moderasi).
export default function ItemCard({ item, secure = false }) {
  return (
    <Link to={`/app/barang/${item.id}`} className="ticket group flex flex-col hover:border-ink-400 transition-colors">
      <div className="flex gap-4 p-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-ticket bg-paper-dim">
          {item.image_path && secure ? (
            <SecureImage src={item.image_path} alt={item.name} className="h-full w-full object-cover" />
          ) : item.image_path ? (
            <img
              src={resolveFileUrl(item.image_path)}
              alt={item.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-ink-400">Tanpa foto</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-display text-base font-semibold text-ink-900 group-hover:text-ink-600">
              {item.name}
            </h3>
            <StatusBadge status={item.status} />
          </div>
          <p className="mt-1 text-sm text-ink-400">{item.category} &middot; {item.color}</p>
          <p className="mt-1 truncate text-sm text-ink-400">{item.found_location}</p>
        </div>
      </div>
      <div className="ticket-tear flex items-center justify-between px-4 py-2 text-xs text-ink-400">
        <span>Ditemukan {formatDate(item.found_at)}</span>
        <span className="text-amber-700">Lihat detail &rarr;</span>
      </div>
    </Link>
  );
}
