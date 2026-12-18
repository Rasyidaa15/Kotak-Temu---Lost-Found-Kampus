import { useEffect, useState } from 'react';
import { Star, RefreshCw } from 'lucide-react';
import { client } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function fmt(v) {
  return new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function StarRating({ value }) {
  return (
    <span className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          className={n <= value ? 'fill-amber text-amber' : 'text-ink-200'}
        />
      ))}
      <span className="ml-1 text-xs text-ink-500">{value}/5</span>
    </span>
  );
}

export default function AdminFeedback() {
  const toast = useToast();
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [avgRating, setAvgRating] = useState(null);

  useEffect(() => { load(); }, []); // eslint-disable-line

  function load() {
    setLoading(true);
    client
      .get('/admin/feedback')
      .then((r) => {
        const data = r.data;
        setFeedback(data);
        if (data.length > 0) {
          const avg = data.reduce((sum, f) => sum + (f.rating || 0), 0) / data.length;
          setAvgRating(avg.toFixed(1));
        }
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl text-ink-900">
            <Star size={22} className="text-amber fill-amber" /> Ulasan Pengguna
          </h1>
          <p className="mt-1 text-sm text-ink-400">
            {avgRating
              ? `Rata-rata penilaian: ${avgRating}/5 dari ${feedback.length} ulasan`
              : 'Ulasan setelah barang dikembalikan ke pemilik.'}
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-ticket border border-ink-100 bg-surface px-3 py-1.5 text-sm text-ink-600 hover:bg-paper"
        >
          <RefreshCw size={14} /> Muat ulang
        </button>
      </div>

      {loading ? (
        <Loading />
      ) : feedback.length === 0 ? (
        <EmptyState title="Belum ada ulasan" hint="Ulasan dari pengguna setelah serah terima barang akan muncul di sini." />
      ) : (
        <div className="space-y-3">
          {feedback.map((f) => (
            <div key={f.id} className="ticket p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-ink-900">{f.user_name}</p>
                  <p className="text-xs text-ink-400">{f.user_phone || 'Tanpa nomor'}</p>
                </div>
                <div className="text-right">
                  <StarRating value={f.rating} />
                  <p className="mt-0.5 text-xs text-ink-400">{fmt(f.created_at)}</p>
                </div>
              </div>
              {f.item_name && (
                <p className="mt-2 text-xs text-ink-500">
                  Untuk barang: <span className="font-medium text-ink-700">{f.item_name}</span>
                </p>
              )}
              {f.comment && (
                <p className="mt-2 rounded-ticket border border-ink-100 bg-paper/60 p-3 text-sm text-ink-700 italic">
                  &ldquo;{f.comment}&rdquo;
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
