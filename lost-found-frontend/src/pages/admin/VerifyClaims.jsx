import { useEffect, useState } from 'react';
import { pendingClaims, reviewClaim } from '../../api/claims.js';
import { openSecureFile } from '../../components/SecureImage.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function formatDate(value) {
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function VerifyClaims() {
  const toast = useToast();
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function load() {
    setLoading(true);
    pendingClaims()
      .then(setClaims)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleReview(id, status) {
    setBusyId(id);
    try {
      await reviewClaim(id, { status, admin_note: notes[id] || '' });
      toast.success(status === 'approved' ? 'Klaim disetujui' : 'Klaim ditolak');
      setClaims((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900">Verifikasi klaim</h1>
        <p className="mt-1 text-sm text-ink-400">
          Bandingkan ciri khusus dari penemu dan deskripsi dari pengklaim sebelum memutuskan.
        </p>
      </div>

      {loading ? (
        <Loading />
      ) : claims.length === 0 ? (
        <EmptyState title="Tidak ada klaim menunggu" hint="Semua klaim sudah diverifikasi." />
      ) : (
        <div className="space-y-4">
          {claims.map((c) => (
            <div key={c.id} className="ticket p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg text-ink-900">{c.name}</h2>
                <span className="text-xs text-ink-400">Diajukan {formatDate(c.created_at)}</span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-ticket border border-ink-100 bg-paper/60 p-4">
                  <p className="text-xs font-medium text-ink-400">Ciri khusus dari penemu ({c.finder_name})</p>
                  <p className="mt-2 text-sm text-ink-700">{c.secret_features}</p>
                </div>
                <div className="rounded-ticket border border-amber/50 bg-amber/10 p-4">
                  <p className="text-xs font-medium text-amber-700">Klaim dari {c.claimant_name}</p>
                  <p className="mt-2 text-sm text-ink-700">{c.secret_description}</p>
                  {c.evidence_path && (
                    <button
                      type="button"
                      onClick={() => openSecureFile(c.evidence_path).catch(() => toast.error('Bukti tidak dapat dibuka.'))}
                      className="mt-2 inline-block text-xs text-amber-700 underline"
                    >
                      Lihat bukti pendukung
                    </button>
                  )}
                </div>
              </div>

              <label className="mt-4 block text-sm">
                <span className="text-ink-600">Catatan admin (opsional)</span>
                <input
                  value={notes[c.id] || ''}
                  onChange={(e) => setNotes({ ...notes, [c.id]: e.target.value })}
                  className="input mt-1"
                  placeholder="Alasan keputusan, untuk arsip"
                />
              </label>

              <div className="mt-4 flex gap-2">
                <button
                  disabled={busyId === c.id}
                  onClick={() => handleReview(c.id, 'approved')}
                  className="rounded-ticket bg-moss px-4 py-2 text-sm font-medium text-white hover:bg-moss-600 disabled:opacity-60"
                >
                  Terima klaim
                </button>
                <button
                  disabled={busyId === c.id}
                  onClick={() => handleReview(c.id, 'rejected')}
                  className="rounded-ticket bg-rust px-4 py-2 text-sm font-medium text-white hover:bg-rust/90 disabled:opacity-60"
                >
                  Tolak klaim
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
