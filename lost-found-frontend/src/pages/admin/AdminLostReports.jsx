import { useEffect, useState } from 'react';
import { FileSearch, RefreshCw, XCircle } from 'lucide-react';
import { client } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function fmt(v) {
  return new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function StatusBadge({ status }) {
  const map = { open: 'bg-green-100 text-green-700', closed: 'bg-ink-100 text-ink-500' };
  return (
    <span className={'inline-block rounded-full px-2 py-0.5 text-xs font-medium ' + (map[status] || 'bg-ink-100 text-ink-500')}>
      {status === 'open' ? 'Terbuka' : 'Ditutup'}
    </span>
  );
}

export default function AdminLostReports() {
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [closingId, setClosingId] = useState(null);

  useEffect(() => { load(); }, []); // eslint-disable-line

  function load() {
    setLoading(true);
    client
      .get('/lost-reports/all')
      .then((r) => setReports(r.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleClose(id) {
    if (!confirm('Tutup laporan kehilangan ini? Pemilk akan dianggap sudah tidak memerlukan bantuan.')) return;
    setClosingId(id);
    try {
      await client.patch('/lost-reports/' + id + '/status', { status: 'closed' });
      toast.success('Laporan ditutup');
      setReports((prev) => prev.map((r) => r.id === id ? { ...r, status: 'closed' } : r));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setClosingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl text-ink-900">
            <FileSearch size={22} className="text-amber" /> Laporan Kehilangan
          </h1>
          <p className="mt-1 text-sm text-ink-400">Semua laporan kehilangan dari pengguna.</p>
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
      ) : reports.length === 0 ? (
        <EmptyState title="Belum ada laporan" hint="Laporan kehilangan dari pengguna akan muncul di sini." />
      ) : (
        <div className="overflow-x-auto rounded-ticket border border-ink-100 bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-xs text-ink-400">
              <tr>
                <th className="px-4 py-3">Barang</th>
                <th className="px-4 py-3">Pemilik</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Lokasi Hilang</th>
                <th className="px-4 py-3">Tanggal Hilang</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.id} className="border-t border-ink-100 hover:bg-paper/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink-900">{r.name}</p>
                    <p className="text-xs text-ink-400">{r.category} · {r.color}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-700">{r.owner_name || '—'}</td>
                  <td className="px-4 py-3 text-ink-600 text-xs">{r.owner_phone || '—'}</td>
                  <td className="px-4 py-3 text-ink-600">{r.lost_location}</td>
                  <td className="px-4 py-3 text-ink-500 text-xs whitespace-nowrap">{fmt(r.lost_at)}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3">
                    {r.status === 'open' ? (
                      <button
                        disabled={closingId === r.id}
                        onClick={() => handleClose(r.id)}
                        className="inline-flex items-center gap-1 rounded-ticket border border-ink-100 px-2 py-1 text-xs text-ink-600 hover:bg-red-50 hover:border-red-200 hover:text-red-600 disabled:opacity-50"
                      >
                        <XCircle size={12} /> Tutup laporan
                      </button>
                    ) : (
                      <span className="text-xs text-ink-400">Sudah ditutup</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
