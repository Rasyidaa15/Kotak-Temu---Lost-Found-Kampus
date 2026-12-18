import { useEffect, useState } from 'react';
import { Shield, RefreshCw, CheckCircle, XCircle, UserX } from 'lucide-react';
import { client } from '../../api/client.js';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';


function fmt(v) {
  return new Date(v).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

function ModerationBadge({ status }) {
  const map = {
    pending: 'bg-ink-100 text-ink-600',
    approved: 'bg-green-100 text-green-700',
    flagged: 'bg-amber-100 text-amber-700',
    rejected: 'bg-red-100 text-red-700',
  };
  const label = { pending: 'Menunggu', approved: 'Disetujui', flagged: 'Ditandai', rejected: 'Ditolak' };
  return (
    <span className={'inline-block rounded-full px-2 py-0.5 text-xs font-medium ' + (map[status] || 'bg-ink-100 text-ink-500')}>
      {label[status] || status}
    </span>
  );
}

export default function AdminModeration() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [imageUrls, setImageUrls] = useState({});
  const [tab, setTab] = useState('flagged');

  useEffect(() => { load(); }, [tab]); // eslint-disable-line

  useEffect(() => {
    let alive = true;
    const created = [];
    Promise.all(items.filter((item) => item.image_path).map(async (item) => {
      const key = `${item.target_type}:${item.id}`;
      try {
        const response = await client.get(`/admin/moderation/${item.target_type}/${item.id}/image`, { responseType: 'blob' });
        const url = URL.createObjectURL(response.data);
        created.push(url);
        return [key, url];
      } catch { return [key, null]; }
    })).then((entries) => { if (alive) setImageUrls(Object.fromEntries(entries.filter(([, url]) => url))); });
    return () => { alive = false; created.forEach((url) => URL.revokeObjectURL(url)); };
  }, [items]);

  function load() {
    setLoading(true);
    client
      .get('/admin/moderation', { params: { status: tab } })
      .then((r) => setItems(r.data))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleAction(itemId, action, userId, targetType) {
    setBusyId(itemId);
    try {
      const selectedType = targetType || 'item';
      await client.patch('/admin/moderation/' + itemId, { action, target_type: selectedType, reason: action === 'reject' ? 'Konten tidak sesuai ketentuan Kotak Temu' : undefined });
      if (action === 'suspend_user' && userId) {
        await client.patch('/admin/users/' + userId, { is_active: false });
        toast.success('Akun pengguna dinonaktifkan');
      } else if (action === 'delete_image') {
        toast.success('Foto dihapus permanen');
        setItems((prev) => prev.map((i) => (i.id === itemId && i.target_type === selectedType ? { ...i, image_path: null } : i)));
        return;
      } else {
        toast.success(action === 'approve' ? (tab === 'rejected' ? 'Konten dipulihkan dan disetujui' : 'Konten disetujui') : 'Konten ditolak');
      }
      setItems((prev) => prev.filter((i) => !(i.id === itemId && i.target_type === selectedType)));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl text-ink-900">
            <Shield size={22} className="text-amber" /> Moderasi Konten
          </h1>
          <p className="mt-1 text-sm text-ink-400">
            {tab === 'flagged'
              ? 'Konten yang ditahan AI karena meragukan atau gagal diperiksa. Admin yang memutuskan.'
              : 'Konten yang ditolak otomatis oleh AI. Periksa kembali bila AI keliru, lalu pulihkan.'}{' '}
            {items.length > 0 && (
              <span className="font-medium text-amber">{items.length} {tab === 'flagged' ? 'menunggu' : 'ditolak'}</span>
            )}
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-ticket border border-ink-100 bg-surface px-3 py-1.5 text-sm text-ink-600 hover:bg-paper"
        >
          <RefreshCw size={14} /> Muat ulang
        </button>
      </div>

      <div className="flex gap-2">
        {[['flagged', 'Perlu ditinjau'], ['rejected', 'Ditolak otomatis']].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={'rounded-full px-4 py-1.5 text-sm ' + (tab === key ? 'bg-ink-900 text-white' : 'border border-ink-100 bg-surface text-ink-600 hover:bg-paper')}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState title={tab === 'flagged' ? 'Tidak ada konten yang perlu ditinjau' : 'Belum ada konten yang ditolak otomatis'} hint={tab === 'flagged' ? 'Semua foto yang diunggah lolos pemeriksaan AI.' : 'Foto yang ditolak AI akan muncul di sini untuk diperiksa ulang.'} />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={`${item.target_type}:${item.id}`} className="ticket overflow-hidden">
              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-ink-900">{item.name}</p>
                      <ModerationBadge status={item.moderation_status} />
                    </div>
                    <p className="text-xs text-ink-500">
                      {item.target_type === 'item' ? 'Barang temuan' : item.target_type === 'lost_report' ? 'Laporan kehilangan' : 'Klaim'} ·
                      Diunggah {fmt(item.created_at)} · Oleh {item.uploader_name || 'Tidak diketahui'}
                    </p>
                  </div>
                  <div className="text-right">
                    {item.moderation_score != null && (
                      <p className="text-xs text-ink-500">
                        Skor AI: <span className="font-mono font-medium">{(item.moderation_score * 100).toFixed(0)}%</span>
                      </p>
                    )}
                  </div>
                </div>

                {item.moderation_reason && (
                  <div className="mt-3 rounded-ticket border border-amber/30 bg-amber/10 px-3 py-2">
                    <p className="text-xs text-amber-800">
                      <span className="font-semibold">{tab === 'rejected' ? 'Alasan penolakan: ' : 'Alasan AI: '}</span>{item.moderation_reason}
                    </p>
                  </div>
                )}

                {item.image_path && (
                  <div className="mt-3">
                    <a href={imageUrls[`${item.target_type}:${item.id}`] || '#'} target="_blank" rel="noreferrer">
                      <img
                        src={imageUrls[`${item.target_type}:${item.id}`] || undefined}
                        alt="Preview konten"
                        className="h-32 w-auto rounded-ticket border border-ink-100 object-cover"
                      />
                    </a>
                    <p className="mt-1 text-xs text-ink-400">Klik untuk memperbesar</p>
                  </div>
                )}

                {!item.image_path && tab === 'rejected' && (
                  <p className="mt-3 text-xs text-ink-400">Foto sudah dihapus dari server.</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    disabled={busyId === item.id}
                    onClick={() => handleAction(item.id, 'approve', item.uploader_id, item.target_type)}
                    className="inline-flex items-center gap-1.5 rounded-ticket bg-moss px-3 py-1.5 text-xs font-medium text-white hover:bg-moss-600 disabled:opacity-50"
                  >
                    <CheckCircle size={14} /> {tab === 'rejected' ? 'Pulihkan & setujui' : 'Setujui'}
                  </button>
                  {tab === 'flagged' && (
                    <button
                      disabled={busyId === item.id}
                      onClick={() => handleAction(item.id, 'reject', item.uploader_id, item.target_type)}
                      className="inline-flex items-center gap-1.5 rounded-ticket bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust/80 disabled:opacity-50"
                    >
                      <XCircle size={14} /> Tolak konten
                    </button>
                  )}
                  {tab === 'rejected' && item.image_path && (
                    <button
                      disabled={busyId === item.id}
                      onClick={() => {
                        if (confirm('Hapus foto ini permanen dari server? Tindakan ini tidak bisa dibatalkan.')) {
                          handleAction(item.id, 'delete_image', item.uploader_id, item.target_type);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-ticket bg-rust px-3 py-1.5 text-xs font-medium text-white hover:bg-rust/80 disabled:opacity-50"
                    >
                      <XCircle size={14} /> Hapus foto permanen
                    </button>
                  )}
                  {item.uploader_id && (
                    <button
                      disabled={busyId === item.id}
                      onClick={() => {
                        if (confirm('Nonaktifkan akun ' + (item.uploader_name || 'pengguna ini') + '?')) {
                          handleAction(item.id, 'suspend_user', item.uploader_id, item.target_type);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-ticket border border-red-200 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <UserX size={14} /> Nonaktifkan akun
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}