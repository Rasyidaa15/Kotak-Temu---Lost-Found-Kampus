import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, Sparkles } from 'lucide-react';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../../api/notifications.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDisplayDate } from '../../components/DatePicker.jsx';

function resolveNotificationTarget(n) {
  const msg = n.message || '';
  const idMatch = msg.match(/#(\d+)/) || msg.match(/Item\s+(\d+)/i);
  const itemId = idMatch ? idMatch[1] : null;

  if (n.type === 'new_claim') {
    return '/admin/klaim';
  }
  if (n.type === 'claim_review' || n.type === 'claim_approved' || n.type === 'claim_rejected' || n.type === 'handoff_completed') {
    return '/app/riwayat';
  }
  if (itemId) {
    return `/app/barang/${itemId}`;
  }
  if (n.type === 'item_match') {
    return '/app/riwayat';
  }
  return null;
}

export default function Notifications() {
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyAll, setBusyAll] = useState(false);

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    listNotifications()
      .then(setItems)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleRead(id, e) {
    e?.stopPropagation();
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleMarkAll() {
    setBusyAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
      toast.success('Semua notifikasi ditandai sudah dibaca');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyAll(false);
    }
  }

  function handleItemClick(n) {
    if (!n.is_read) {
      markNotificationRead(n.id).catch(() => {});
      setItems((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: 1 } : item)));
    }
    const target = resolveNotificationTarget(n);
    if (target) {
      navigate(target);
    }
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink-900 font-display">Notifikasi</h1>
          <p className="mt-1 text-sm text-ink-400">
            Kabar terbaru mengenai barang temuan, laporan kehilangan, dan proses klaimmu.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={busyAll}
            onClick={handleMarkAll}
            className="inline-flex items-center gap-1.5 rounded-ticket border border-ink-100 bg-surface px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-paper-dim transition-colors self-start sm:self-auto"
          >
            <CheckCheck size={14} className="text-moss-600" />
            <span>{busyAll ? 'Memproses...' : 'Tandai Semua Dibaca'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState title="Belum ada notifikasi" hint="Notifikasi baru akan muncul di sini secara otomatis." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => {
            const targetUrl = resolveNotificationTarget(n);

            return (
              <div
                key={n.id}
                onClick={() => handleItemClick(n)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleItemClick(n);
                }}
                className={`ticket flex items-start justify-between gap-3 p-4 transition-all cursor-pointer hover:shadow-sm ${
                  n.is_read ? 'opacity-70 bg-surface' : 'bg-surface border-amber/30 shadow-xs'
                }`}
              >
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2">
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-amber-600 shrink-0" />}
                    <p className={`text-sm ${!n.is_read ? 'font-semibold text-ink-900' : 'font-medium text-ink-800'}`}>
                      {n.title}
                    </p>
                  </div>
                  <p className="text-xs text-ink-600 leading-relaxed">{n.message}</p>
                  <div className="flex items-center gap-3 pt-1 text-[11px] text-ink-400">
                    <span>{formatDisplayDate(n.created_at, true)}</span>
                    {targetUrl && (
                      <span className="inline-flex items-center gap-1 text-amber-700 font-medium hover:underline">
                        Lihat Rincian <ExternalLink size={10} />
                      </span>
                    )}
                  </div>
                </div>

                {!n.is_read && (
                  <button
                    type="button"
                    onClick={(e) => handleRead(n.id, e)}
                    className="whitespace-nowrap rounded-ticket border border-ink-100 bg-surface px-2.5 py-1 text-[11px] text-ink-500 hover:text-ink-800 hover:bg-paper-dim shrink-0 transition-colors"
                  >
                    Tandai dibaca
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
