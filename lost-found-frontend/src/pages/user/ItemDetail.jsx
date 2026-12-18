import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getItem } from '../../api/items.js';
import { createClaim } from '../../api/claims.js';
import { resolveFileUrl } from '../../api/client.js';
import SecureImage from '../../components/SecureImage.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../context/ToastContext.jsx';

function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });
}

export default function ItemDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [secretDescription, setSecretDescription] = useState('');
  const [evidenceFile, setEvidenceFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getItem(id)
      .then(setItem)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleClaim(e) {
    e.preventDefault();
    setError('');
    if (!secretDescription.trim()) {
      setError('Deskripsi ciri khusus wajib diisi');
      return;
    }
    setBusy(true);
    try {
      await createClaim({ item_id: id, secret_description: secretDescription, evidenceFile });
      toast.success('Klaim diajukan, menunggu verifikasi admin');
      navigate('/app/riwayat');
    } catch (err) {
      const friendly = {
        'Finder cannot claim own item': 'Kamu nggak bisa mengklaim barang yang kamu laporkan sendiri.',
        'Item cannot be claimed': 'Barang ini sudah tidak bisa diklaim (statusnya sudah berubah).',
      };
      setError(friendly[err.message] || err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loading />;
  if (!item) return <p className="text-ink-400">Barang tidak ditemukan.</p>;

  const claimable = (item.status === 'found' || item.status === 'pending_claim') && !item.is_own;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr,1.2fr]">
      <div className="ticket p-4">
        <div className="aspect-square overflow-hidden rounded-ticket bg-paper-dim">
          {item.image_path ? (
            item.moderation_status && item.moderation_status !== 'approved' ? (
              <SecureImage src={item.image_path} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <img src={resolveFileUrl(item.image_path)} alt={item.name} className="h-full w-full object-cover" />
            )
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-ink-400">Tanpa foto</div>
          )}
        </div>
      </div>

      <div className="space-y-5">
        <div className="ticket p-6">
          <div className="flex items-start justify-between gap-3">
            <h1 className="font-display text-2xl text-ink-900">{item.name}</h1>
            <StatusBadge status={item.status} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <Info label="Kategori" value={item.category} />
            <Info label="Warna" value={item.color} />
            <Info label="Lokasi ditemukan" value={item.found_location} />
            <Info label="Waktu ditemukan" value={formatDate(item.found_at)} />
          </dl>
          <div className="ticket-tear mt-4 pt-4">
            <p className="text-sm text-ink-600">{item.public_description}</p>
          </div>
        </div>

        {item.is_own && (item.status === 'found' || item.status === 'pending_claim') && (
          <div className="ticket p-6">
            <h2 className="font-display text-lg text-ink-900">Ini laporanmu sendiri</h2>
            <p className="mt-1 text-sm text-ink-400">
              Kamu yang melaporkan barang ini, jadi kamu nggak bisa mengajukan klaim untuk barang
              ini. Kalau ini salah, kelola atau hapus laporannya lewat tab &ldquo;Riwayat&rdquo;.
            </p>
          </div>
        )}

        {claimable && (
          <div className="ticket p-6">
            {!showClaimForm ? (
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg text-ink-900">Ini barangmu?</h2>
                  <p className="mt-1 text-sm text-ink-400">Ajukan klaim dengan ciri khusus yang cuma kamu tahu.</p>
                </div>
                <button
                  onClick={() => setShowClaimForm(true)}
                  className="rounded-ticket bg-amber px-4 py-2 font-medium text-onaccent hover:bg-amber-600"
                >
                  Ajukan klaim
                </button>
              </div>
            ) : (
              <form onSubmit={handleClaim} className="space-y-4">
                <h2 className="font-display text-lg text-ink-900">Form klaim</h2>
                <label className="block text-sm">
                  <span className="text-ink-600">Deskripsi ciri khusus</span>
                  <textarea
                    required
                    rows={3}
                    value={secretDescription}
                    onChange={(e) => setSecretDescription(e.target.value)}
                    className="input mt-1"
                    placeholder="Jelaskan ciri khusus barang ini yang cuma kamu tahu sebagai pemilik."
                  />
                </label>
                <label className="block text-sm">
                  <span className="text-ink-600">Bukti pendukung (opsional)</span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setEvidenceFile(e.target.files?.[0] || null)}
                    className="mt-1 text-sm"
                  />
                </label>
                {error && <p className="rounded-ticket bg-rust-100 px-3 py-2 text-sm text-rust">{error}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-ticket bg-solid px-4 py-2 font-medium text-white hover:bg-solid-600 disabled:opacity-60"
                  >
                    {busy ? 'Mengirim...' : 'Kirim klaim'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="rounded-ticket border border-ink-100 px-4 py-2 text-ink-400 hover:text-ink-700"
                  >
                    Batal
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <dt className="text-xs text-ink-400">{label}</dt>
      <dd className="text-ink-700">{value}</dd>
    </div>
  );
}
