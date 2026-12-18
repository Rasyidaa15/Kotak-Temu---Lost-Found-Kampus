import { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import { getStats, listAiLogs } from '../../api/admin.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function formatDate(value) {
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function safePreview(json, max = 90) {
  try {
    const text = typeof json === 'string' ? json : JSON.stringify(json);
    return text.length > max ? `${text.slice(0, max)}...` : text;
  } catch {
    return '-';
  }
}

export default function Stats() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [aiLogs, setAiLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getStats(), listAiLogs()])
      .then(([s, logs]) => {
        setStats(s);
        setAiLogs(logs);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900">Statistik</h1>
        <p className="mt-1 text-sm text-ink-400">Ringkasan aktivitas sistem lost &amp; found.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ticket p-5">
          <p className="text-xs text-ink-400">Total user</p>
          <p className="mt-1 font-display text-3xl text-ink-900">{stats?.users ?? 0}</p>
        </div>
        <div className="ticket p-5">
          <p className="text-xs text-ink-400">Barang per status</p>
          <ul className="mt-2 space-y-1 text-sm">
            {(stats?.items || []).map((s) => (
              <li key={s.status} className="flex justify-between">
                <span className="capitalize text-ink-600">{s.status.replaceAll('_', ' ')}</span>
                <span className="font-medium text-ink-900">{s.total}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="ticket p-5">
          <p className="text-xs text-ink-400">Klaim per status</p>
          <ul className="mt-2 space-y-1 text-sm">
            {(stats?.claims || []).map((s) => (
              <li key={s.status} className="flex justify-between">
                <span className="capitalize text-ink-600">{s.status}</span>
                <span className="font-medium text-ink-900">{s.total}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="ticket p-5">
        <div className="flex items-center gap-2">
          <Bot size={16} className="text-amber-700" />
          <h2 className="font-display text-lg text-ink-900">AI Monitoring</h2>
        </div>
        <p className="mt-1 text-sm text-ink-400">
          Log terbaru dari chatbot &amp; analisis foto (tabel <code>ai_logs</code>). Kalau isinya
          semua <code>mode: "mock"</code>, artinya <code>CHAT_ENABLED</code>/API key AI belum
          dikonfigurasi di <code>.env</code> backend, jadi masih pakai simulasi lokal.
        </p>
        {aiLogs.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="Belum ada aktivitas AI" hint="Coba chatbot atau upload foto di form lapor barang." />
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-ticket border border-ink-100">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-xs text-ink-400">
                <tr>
                  <th className="px-3 py-2">Jenis</th>
                  <th className="px-3 py-2">Input</th>
                  <th className="px-3 py-2">Output</th>
                  <th className="px-3 py-2">Waktu</th>
                </tr>
              </thead>
              <tbody>
                {aiLogs.map((log) => (
                  <tr key={log.id} className="border-t border-ink-100">
                    <td className="px-3 py-2 text-ink-700">{log.kind}</td>
                    <td className="px-3 py-2 text-ink-400">{safePreview(log.input_data)}</td>
                    <td className="px-3 py-2 text-ink-400">{safePreview(log.output_data)}</td>
                    <td className="px-3 py-2 text-ink-400">{formatDate(log.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
