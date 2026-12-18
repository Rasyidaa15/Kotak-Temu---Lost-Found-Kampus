import { useEffect, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { listAllItems, createHandoff } from '../../api/admin.js';
import { client } from '../../api/client.js';
import { updateItemStatus } from '../../api/items.js';
import StatusBadge from '../../components/StatusBadge.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import DatePicker from '../../components/DatePicker.jsx';
import { useToast } from '../../context/ToastContext.jsx';

// Mirrors the state machine enforced server-side in items.js so the UI never
// offers a transition the backend will reject with 409.
const NEXT_STATUS = {
  found: ['pending_claim'],
  pending_claim: ['found'],
  claimed: [], // only leaves "claimed" via the handoff flow below
  returned: [],
};

export default function ManageItems() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [handoffFor, setHandoffFor] = useState(null);

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    listAllItems()
      .then(setItems)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleConfirmReceived(item) {
    try {
      await client.patch(`/admin/items/${item.id}/received`);
      setItems((prev) => prev.map((row) => row.id === item.id ? { ...row, received_at: new Date().toISOString() } : row));
      toast.success('Barang dikonfirmasi sudah diterima admin');
    } catch (err) { toast.error(err.message); }
  }

  async function handleStatusChange(id, status) {
    try {
      await updateItemStatus(id, status);
      setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
      toast.success('Status barang diperbarui');
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900">Kelola barang</h1>
        <p className="mt-1 text-sm text-ink-400">
          Semua barang termasuk yang sudah diklaim dan diambil pemiliknya.
        </p>
      </div>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState title="Belum ada barang" />
      ) : (
        <div className="overflow-x-auto rounded-ticket border border-ink-100 bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-xs text-ink-400">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Lokasi</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-ink-100">
                  <td className="px-4 py-3 font-medium text-ink-900">{item.name}</td>
                  <td className="px-4 py-3 text-ink-600">{item.category}</td>
                  <td className="px-4 py-3 text-ink-600">{item.found_location}</td>
                  <td className="px-4 py-3"><StatusBadge status={item.status} /><div className="mt-1 text-[11px] text-ink-400">{item.received_at ? 'Sudah diterima admin' : 'Belum diterima admin'}</div></td>
                  <td className="px-4 py-3">
                    {!item.received_at && item.status !== 'returned' && (
                      <button onClick={() => handleConfirmReceived(item)} className="mb-2 block rounded-ticket border border-ink-100 px-2 py-1 text-xs text-ink-600 hover:bg-paper">Konfirmasi barang diterima</button>
                    )}
                    {item.status === 'claimed' ? (
                      <button
                        onClick={() => setHandoffFor(item)}
                        className="inline-flex items-center gap-1.5 rounded-ticket bg-moss px-3 py-1.5 text-xs font-medium text-white hover:bg-moss-600"
                      >
                        <PackageCheck size={14} /> Catat serah terima
                      </button>
                    ) : NEXT_STATUS[item.status]?.length ? (
                      <select
                        value=""
                        onChange={(e) => e.target.value && handleStatusChange(item.id, e.target.value)}
                        className="rounded-ticket border border-ink-100 bg-surface px-2 py-1 text-sm"
                      >
                        <option value="">Ubah status...</option>
                        {NEXT_STATUS[item.status].map((s) => (
                          <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-xs text-ink-400">Sudah final</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {handoffFor && (
        <HandoffModal
          item={handoffFor}
          onClose={() => setHandoffFor(null)}
          onDone={(id) => {
            setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status: 'returned' } : i)));
            setHandoffFor(null);
          }}
        />
      )}
    </div>
  );
}

function HandoffModal({ item, onClose, onDone }) {
  const toast = useToast();
  const [form, setForm] = useState({ claim_id: '', receiver_name: '', receiver_contact: '', handed_at: '', notes: '' });
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createHandoff({ ...form, evidenceFile });
      toast.success('Serah terima tercatat, barang jadi status "returned"');
      onDone(item.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/50 px-4">
      <div className="ticket w-full max-w-md p-6">
        <h2 className="font-display text-lg text-ink-900">Serah terima: {item.name}</h2>
        <p className="mt-1 text-sm text-ink-400">
          Isi ID klaim yang disetujui untuk barang ini, lalu data penerima barang.
        </p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="text-ink-600">ID klaim yang disetujui</span>
            <input
              required
              value={form.claim_id}
              onChange={(e) => setForm({ ...form, claim_id: e.target.value })}
              className="input mt-1"
              placeholder="Lihat di tab Verifikasi klaim"
            />
          </label>
          <label className="block text-sm">
            <span className="text-ink-600">Nama penerima</span>
            <input
              required
              value={form.receiver_name}
              onChange={(e) => setForm({ ...form, receiver_name: e.target.value })}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm">
            <span className="text-ink-600">Kontak penerima</span>
            <input
              required
              value={form.receiver_contact}
              onChange={(e) => setForm({ ...form, receiver_contact: e.target.value })}
              className="input mt-1"
              placeholder="Nomor HP"
            />
          </label>
          <div className="block text-sm">
            <span className="text-ink-600 block mb-1">Waktu diambil</span>
            <DatePicker
              mode="datetime"
              required
              value={form.handed_at}
              onChange={(val) => setForm({ ...form, handed_at: val })}
              placeholder="Pilih tanggal & jam serah terima..."
              disableFuture={true}
            />
          </div>
          <label className="block text-sm">
            <span className="text-ink-600">Catatan (opsional)</span>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input mt-1"
            />
          </label>
          <label className="block text-sm">
            <span className="text-ink-600">Bukti serah terima (opsional)</span>
            <input
              type="file"
              accept="image/*,application/pdf"
              onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
              className="mt-1 text-sm"
            />
          </label>

          {error && <p className="rounded-ticket bg-rust-100 px-3 py-2 text-sm text-rust">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={busy}
              className="rounded-ticket bg-moss px-4 py-2 text-sm font-medium text-white hover:bg-moss-600 disabled:opacity-60"
            >
              {busy ? 'Menyimpan...' : 'Simpan & tandai returned'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-ticket border border-ink-100 px-4 py-2 text-sm text-ink-400 hover:text-ink-700"
            >
              Batal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
