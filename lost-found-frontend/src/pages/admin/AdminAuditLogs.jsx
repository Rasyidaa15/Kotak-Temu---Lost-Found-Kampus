import { useEffect, useState } from 'react';
import { ShieldAlert, Search, RefreshCw } from 'lucide-react';
import { listAuditLogs } from '../../api/admin.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const ACTION_LABELS = {
  update_item_status: 'Ubah status barang',
  delete_item: 'Hapus barang',
  review_claim: 'Tinjau klaim',
  create_handoff: 'Catat serah terima',
  create_user: 'Buat user',
  update_user: 'Ubah user',
  delete_user: 'Hapus user',
  approve_moderation: 'Setujui moderasi',
  reject_moderation: 'Tolak moderasi',
};

const ACTION_COLORS = {
  update_item_status: 'bg-sky-100 text-sky-700',
  delete_item: 'bg-red-100 text-red-700',
  review_claim: 'bg-amber-100 text-amber-700',
  create_handoff: 'bg-green-100 text-green-700',
  create_user: 'bg-blue-100 text-blue-700',
  update_user: 'bg-purple-100 text-purple-700',
  delete_user: 'bg-red-100 text-red-700',
};

function fmt(v) {
  return new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function ActionBadge({ action }) {
  const cls = ACTION_COLORS[action] || 'bg-ink-100 text-ink-600';
  return (
    <span className={'inline-block rounded-full px-2 py-0.5 text-xs font-medium ' + cls}>
      {ACTION_LABELS[action] || action}
    </span>
  );
}

function JsonPreview({ value }) {
  if (!value) return <span className="text-ink-400">—</span>;
  let parsed;
  try { parsed = typeof value === 'string' ? JSON.parse(value) : value; }
  catch { return <span className="font-mono text-xs text-ink-600">{String(value)}</span>; }
  return (
    <pre className="max-w-xs overflow-x-auto whitespace-pre-wrap rounded bg-paper/60 p-1 text-xs text-ink-600">
      {JSON.stringify(parsed, null, 2)}
    </pre>
  );
}

export default function AdminAuditLogs() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => { load(); }, []); // eslint-disable-line

  useEffect(() => {
    if (!q.trim()) { setFiltered(logs); return; }
    const lq = q.toLowerCase();
    setFiltered(logs.filter((l) =>
      l.actor?.toLowerCase().includes(lq) ||
      l.action?.toLowerCase().includes(lq) ||
      l.target_type?.toLowerCase().includes(lq) ||
      String(l.target_id).includes(lq)
    ));
  }, [q, logs]);

  function load() {
    setLoading(true);
    listAuditLogs()
      .then((data) => { setLogs(data); setFiltered(data); })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl text-ink-900">
            <ShieldAlert size={22} className="text-amber" /> Log Aktivitas Admin
          </h1>
          <p className="mt-1 text-sm text-ink-400">100 aktivitas admin terbaru dicatat di sini.</p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-ticket border border-ink-100 bg-surface px-3 py-1.5 text-sm text-ink-600 hover:bg-paper"
        >
          <RefreshCw size={14} /> Muat ulang
        </button>
      </div>

      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari admin, aksi, atau ID target…"
          className="input pl-9"
        />
      </div>

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState title="Belum ada log" hint="Aktivitas admin akan muncul di sini." />
      ) : (
        <div className="overflow-x-auto rounded-ticket border border-ink-100 bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-xs text-ink-400">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Admin</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Detail</th>
              </tr>
            </thead>
            <tbody>
              {filtered.flatMap((log) => {
                const exp = expandedId === log.id;
                return [
                  <tr
                    key={log.id}
                    className="cursor-pointer border-t border-ink-100 hover:bg-paper/50"
                    onClick={() => setExpandedId(exp ? null : log.id)}
                  >
                    <td className="px-4 py-3 text-xs text-ink-500 whitespace-nowrap">{fmt(log.created_at)}</td>
                    <td className="px-4 py-3 font-medium text-ink-800">{log.actor || '#' + log.actor_id}</td>
                    <td className="px-4 py-3"><ActionBadge action={log.action} /></td>
                    <td className="px-4 py-3 text-ink-600 text-xs">{log.target_type} #{log.target_id}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-amber underline">{exp ? 'Tutup' : 'Lihat'}</span>
                    </td>
                  </tr>,
                  exp && (
                    <tr key={log.id + '-d'} className="border-t border-ink-100 bg-paper/40">
                      <td colSpan={5} className="px-4 py-3">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="mb-1 text-xs font-medium text-ink-400">Sebelum</p>
                            <JsonPreview value={log.old_value} />
                          </div>
                          <div>
                            <p className="mb-1 text-xs font-medium text-ink-400">Sesudah</p>
                            <JsonPreview value={log.new_value} />
                          </div>
                        </div>
                      </td>
                    </tr>
                  ),
                ].filter(Boolean);
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
