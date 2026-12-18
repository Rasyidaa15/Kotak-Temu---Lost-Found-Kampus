import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Package,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { myReports, updateItem, deleteItem } from '../../api/items.js';
import { myClaims, cancelClaim } from '../../api/claims.js';
import { listCategories } from '../../api/categories.js';
import { listMyLostReports, updateLostReportStatus, getLostReportMatches } from '../../api/lostReports.js';
import { submitFeedback } from '../../api/feedback.js';
import ItemCard from '../../components/ItemCard.jsx';
import SecureImage, { openSecureFile } from '../../components/SecureImage.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import DatePicker, { formatDisplayDate } from '../../components/DatePicker.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function History() {
  const toast = useToast();
  const [tab, setTab] = useState('found'); // 'found' | 'lost' | 'claims'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pending' | 'done'

  // Data
  const [foundReports, setFoundReports] = useState([]);
  const [lostReports, setLostReports] = useState([]);
  const [claims, setClaims] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Matches cache for lost reports: { [reportId]: [...] }
  const [matchesCache, setMatchesCache] = useState({});
  const [loadingMatchesId, setLoadingMatchesId] = useState(null);

  // Edit Item State
  const [editingItem, setEditingItem] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [busyEdit, setBusyEdit] = useState(false);

  // Confirm Modal State
  const [confirmDialog, setConfirmDialog] = useState(null); // { title, message, onConfirm }
  const [busyAction, setBusyAction] = useState(false);

  // Feedback Modal State
  const [feedbackFor, setFeedbackFor] = useState(null); // claim object
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [busyFeedback, setBusyFeedback] = useState(false);

  useEffect(() => {
    loadAll();
  }, []);

  function loadAll() {
    setLoading(true);
    Promise.all([myReports(), listMyLostReports(), myClaims(), listCategories()])
      .then(([found, lost, clms, cats]) => {
        setFoundReports(found || []);
        setLostReports(lost || []);
        setClaims(clms || []);
        setCategories(cats || []);
      })
      .catch((err) => toast.error(err.message || 'Gagal memuat data riwayat'))
      .finally(() => setLoading(false));
  }

  // Edit Found Report Handler
  function openEditModal(item) {
    setEditingItem(item);
    setEditForm({
      name: item.name || '',
      category_id: item.category_id || '',
      color: item.color || '',
      found_location: item.found_location || '',
      found_at: item.found_at || '',
      public_description: item.public_description || '',
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingItem) return;
    setBusyEdit(true);
    try {
      await updateItem(editingItem.id, editForm);
      setFoundReports((prev) =>
        prev.map((r) =>
          r.id === editingItem.id
            ? {
                ...r,
                ...editForm,
                category: categories.find((c) => String(c.id) === String(editForm.category_id))?.name || r.category,
              }
            : r
        )
      );
      toast.success('Laporan berhasil diperbarui');
      setEditingItem(null);
    } catch (err) {
      toast.error(err.message || 'Gagal memperbarui laporan');
    } finally {
      setBusyEdit(false);
    }
  }

  // Delete Found Report
  function requestDeleteReport(item) {
    setConfirmDialog({
      title: 'Hapus Laporan Temuan?',
      message: `Apakah kamu yakin ingin menghapus laporan "${item.name}"? Tindakan ini tidak dapat dibatalkan.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          await deleteItem(item.id);
          setFoundReports((prev) => prev.filter((r) => r.id !== item.id));
          toast.success('Laporan barang berhasil dihapus');
          setConfirmDialog(null);
        } catch (err) {
          toast.error(err.message || 'Gagal menghapus laporan');
        } finally {
          setBusyAction(false);
        }
      },
    });
  }

  // Close Lost Report (Barang sudah ketemu)
  function requestCloseLostReport(report) {
    setConfirmDialog({
      title: 'Tutup Laporan Kehilangan?',
      message: `Tandai barang "${report.name}" sudah ditemukan kembali dan tutup laporan ini?`,
      confirmLabel: 'Tutup Laporan',
      danger: false,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          await updateLostReportStatus(report.id, 'closed');
          setLostReports((prev) => prev.map((r) => (r.id === report.id ? { ...r, status: 'closed' } : r)));
          toast.success('Laporan kehilangan ditutup. Senang barangmu sudah kembali!');
          setConfirmDialog(null);
        } catch (err) {
          toast.error(err.message || 'Gagal menutup laporan');
        } finally {
          setBusyAction(false);
        }
      },
    });
  }

  // Cancel Claim
  function requestCancelClaim(claim) {
    setConfirmDialog({
      title: 'Batalkan Pengajuan Klaim?',
      message: `Batalkan klaim untuk barang "${claim.item_name}"?`,
      confirmLabel: 'Batalkan Klaim',
      danger: true,
      onConfirm: async () => {
        setBusyAction(true);
        try {
          await cancelClaim(claim.id);
          setClaims((prev) => prev.filter((c) => c.id !== claim.id));
          toast.success('Pengajuan klaim berhasil dibatalkan');
          setConfirmDialog(null);
        } catch (err) {
          toast.error(err.message || 'Gagal membatalkan klaim');
        } finally {
          setBusyAction(false);
        }
      },
    });
  }

  // Load Matches for Lost Report
  async function toggleMatches(reportId) {
    if (matchesCache[reportId]) {
      setMatchesCache((prev) => {
        const next = { ...prev };
        delete next[reportId];
        return next;
      });
      return;
    }

    setLoadingMatchesId(reportId);
    try {
      const data = await getLostReportMatches(reportId);
      setMatchesCache((prev) => ({ ...prev, [reportId]: data || [] }));
    } catch (err) {
      toast.error('Gagal memuat kecocokan barang: ' + err.message);
    } finally {
      setLoadingMatchesId(null);
    }
  }

  // Submit Feedback
  async function handleSendFeedback(e) {
    e.preventDefault();
    if (!feedbackFor) return;
    setBusyFeedback(true);
    try {
      await submitFeedback({
        rating: feedbackRating,
        comment: feedbackComment.trim() || undefined,
        item_id: feedbackFor.item_id,
      });
      toast.success('Terima kasih atas ulasanmu!');
      setFeedbackFor(null);
      setFeedbackComment('');
    } catch (err) {
      toast.error(err.message || 'Gagal mengirim ulasan');
    } finally {
      setBusyFeedback(false);
    }
  }

  // Filtered lists
  const filteredFound = foundReports.filter((item) => {
    if (statusFilter === 'pending') return item.status === 'found';
    if (statusFilter === 'done') return ['claimed', 'returned'].includes(item.status);
    return true;
  });

  const filteredLost = lostReports.filter((rep) => {
    if (statusFilter === 'pending') return ['open', 'matched'].includes(rep.status);
    if (statusFilter === 'done') return rep.status === 'closed';
    return true;
  });

  const filteredClaims = claims.filter((clm) => {
    if (statusFilter === 'pending') return clm.status === 'pending';
    if (statusFilter === 'done') return ['approved', 'rejected'].includes(clm.status);
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div>
        <h1 className="text-2xl text-ink-900 font-display">Riwayat Aktivitas</h1>
        <p className="mt-1 text-sm text-ink-400">
          Pantau status barang yang kamu temukan, laporan kehilangan, dan klaim kepemilikanmu.
        </p>
      </div>

      {/* Tabs and Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-ink-100 pb-3">
        {/* Navigation Tabs (Scrollable on 360px mobile) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar flex-nowrap">
          <button
            type="button"
            onClick={() => setTab('found')}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
              tab === 'found' ? 'bg-solid text-white shadow-sm' : 'bg-surface text-ink-600 hover:bg-paper-dim'
            }`}
          >
            Barang Temuan ({foundReports.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('lost')}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
              tab === 'lost' ? 'bg-amber text-onaccent shadow-sm' : 'bg-surface text-ink-600 hover:bg-paper-dim'
            }`}
          >
            Kehilangan Saya ({lostReports.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('claims')}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
              tab === 'claims' ? 'bg-solid text-white shadow-sm' : 'bg-surface text-ink-600 hover:bg-paper-dim'
            }`}
          >
            Klaim Saya ({claims.length})
          </button>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-1 self-start sm:self-auto text-xs text-ink-500">
          <span className="mr-1">Status:</span>
          {['all', 'pending', 'done'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-ticket px-2.5 py-1 font-medium capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-ink-100 text-ink-900 font-semibold'
                  : 'text-ink-400 hover:text-ink-700 hover:bg-paper-dim'
              }`}
            >
              {st === 'all' ? 'Semua' : st === 'pending' ? 'Menunggu' : 'Selesai'}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="ticket h-48 animate-pulse bg-paper-dim/60 p-4" />
          ))}
        </div>
      ) : tab === 'found' ? (
        /* TAB 1: BARANG TEMUAN SAYA */
        filteredFound.length === 0 ? (
          <EmptyState
            title="Belum ada barang temuan"
            hint="Jika kamu menemukan barang tertinggal di kampus, laporkan lewat menu Lapor Barang."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredFound.map((item) => (
              <div key={item.id} className="flex flex-col gap-2">
                <ItemCard item={item} secure />
                {item.moderation_status && item.moderation_status !== 'approved' && (
                  <div className="rounded-ticket border border-amber/30 bg-amber/10 px-3 py-2 text-xs text-ink-700">
                    {item.moderation_status === 'flagged' || item.moderation_status === 'pending' ? 'Foto sedang ditinjau admin.' : `Foto ditolak: ${item.moderation_reason || 'tidak sesuai ketentuan'}. Unggah ulang foto yang sesuai saat mengubah laporan.`}
                  </div>
                )}

                {item.status === 'found' ? (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="flex-1 rounded-ticket border border-ink-100 bg-surface py-1.5 text-xs font-medium text-ink-700 hover:bg-paper-dim transition-colors"
                    >
                      Ubah Data
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteReport(item)}
                      className="rounded-ticket border border-rust/30 px-3 py-1.5 text-xs text-rust hover:bg-rust-100 transition-colors"
                      title="Hapus laporan"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-ticket bg-paper-dim/60 px-3 py-2 text-[11px] text-ink-400">
                    ℹ️ Laporan dikunci karena sedang dalam proses klaim atau sudah selesai diserahterimakan.
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'lost' ? (
        /* TAB 2: KEHILANGAN SAYA */
        filteredLost.length === 0 ? (
          <EmptyState
            title="Belum ada laporan kehilangan"
            hint="Kehilangan barang di kampus? Laporkan ciri barangmu agar dicocokkan otomatis saat ada penemu."
          />
        ) : (
          <div className="space-y-4">
            {filteredLost.map((report) => {
              const matches = matchesCache[report.id];
              const isMatchesExpanded = Boolean(matches);

              return (
                <div key={report.id} className="ticket p-5 shadow-sm space-y-3">
                  {report.moderation_status && report.moderation_status !== 'approved' && <div className="rounded-ticket border border-amber/30 bg-amber/10 px-3 py-2 text-xs text-ink-700">{report.moderation_status === 'flagged' || report.moderation_status === 'pending' ? 'Foto sedang ditinjau admin.' : `Foto ditolak: ${report.moderation_reason || 'tidak sesuai ketentuan'}.`}</div>}
                  {report.image_path && (
                    <div className="h-24 w-24 overflow-hidden rounded-ticket bg-paper-dim">
                      <SecureImage src={report.image_path} alt={report.name} className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display text-lg text-ink-900 font-semibold">{report.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            report.status === 'matched'
                              ? 'bg-amber/20 text-amber-700 border border-amber/40 animate-pulse'
                              : report.status === 'open'
                              ? 'bg-moss-100 text-moss-600'
                              : 'bg-ink-100 text-ink-400'
                          }`}
                        >
                          {report.status === 'matched'
                            ? '✨ Ada Kecocokan!'
                            : report.status === 'open'
                            ? 'Aktif Mencari'
                            : 'Sudah Ditutup'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-400">
                        <span>Kategori: {report.category}</span>
                        <span>Warna: {report.color}</span>
                        <span>Hilang di: {report.lost_location}</span>
                        <span>Waktu: {formatDisplayDate(report.lost_at, true)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      <button
                        type="button"
                        onClick={() => toggleMatches(report.id)}
                        disabled={loadingMatchesId === report.id}
                        className="rounded-ticket border border-ink-100 bg-surface px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-paper-dim transition-colors"
                      >
                        {loadingMatchesId === report.id
                          ? 'Mengecek...'
                          : isMatchesExpanded
                          ? 'Sembunyikan Kecocokan'
                          : 'Cek Kecocokan'}
                      </button>

                      {report.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => requestCloseLostReport(report)}
                          className="rounded-ticket border border-moss/40 bg-moss/10 px-3 py-1.5 text-xs font-medium text-moss-600 hover:bg-moss/20 transition-colors"
                        >
                          Tutup Laporan
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="ticket-tear pt-3 text-xs text-ink-600 leading-relaxed">
                    {report.description}
                  </p>

                  {/* Expanded Matches List */}
                  {isMatchesExpanded && (
                    <div className="mt-4 rounded-ticket border border-ink-100 bg-paper-dim/40 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-ink-700">
                          Rekomendasi Barang yang Kemungkinan Cocok:
                        </p>
                        <span className="text-[11px] text-ink-400">{matches.length} barang cocok</span>
                      </div>

                      {matches.length === 0 ? (
                        <p className="text-xs text-ink-400 py-2">
                          Belum ada barang temuan yang cocok dengan kriteria laporan ini. Sistem akan mengirim notifikasi jika nanti ada yang menemukan.
                        </p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {matches.map((m) => (
                            <div key={m.id} className="ticket p-3.5 bg-surface space-y-2 border-amber/30">
                              <div className="flex justify-between items-start">
                                <div>
                                  <p className="font-semibold text-sm text-ink-900">{m.item_name}</p>
                                  <p className="text-[11px] text-ink-400">
                                    Ditemukan di {m.found_location} ({formatDisplayDate(m.found_at)})
                                  </p>
                                </div>
                                <span className="rounded-full bg-amber text-onaccent font-bold px-2 py-0.5 text-[11px]">
                                  {Math.round(m.score)}% cocok
                                </span>
                              </div>

                              <p className="text-xs text-ink-600 line-clamp-2">{m.public_description}</p>

                              <Link
                                to={`/app/barang/${m.item_id}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline pt-1"
                              >
                                Buka Rincian & Ajukan Klaim <ExternalLink size={12} />
                              </Link>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )) : (
          /* TAB 3: KLAIM SAYA */
          filteredClaims.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat klaim"
              hint="Ajukan klaim kepemilikan melalui daftar barang temuan jika ada barangmu yang ditemukan."
            />
          ) : (
            <div className="space-y-4">
              {filteredClaims.map((c) => {
                const isReturned = c.item_status === 'returned';

                return (
                  <div key={c.id} className="ticket p-5 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <Link
                          to={`/app/barang/${c.item_id}`}
                          className="font-display text-lg text-ink-900 font-semibold hover:text-amber-700 hover:underline flex items-center gap-1.5"
                        >
                          {c.item_name}
                          <ExternalLink size={14} className="text-ink-400" />
                        </Link>
                        <p className="text-xs text-ink-400 mt-0.5">
                          Diajukan pada {formatDisplayDate(c.created_at, true)}
                        </p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>

                    {/* Timeline Ringkas */}
                    <div className="py-2">
                      <div className="flex items-center justify-between text-[11px] text-ink-500 font-medium">
                        <div className="flex items-center gap-1 text-moss-600">
                          <CheckCircle2 size={13} /> Diajukan
                        </div>
                        <div className="h-0.5 flex-1 mx-2 bg-ink-100" />
                        <div
                          className={`flex items-center gap-1 ${
                            c.reviewed_at ? 'text-moss-600' : 'text-ink-400'
                          }`}
                        >
                          {c.reviewed_at ? <CheckCircle2 size={13} /> : <Clock size={13} />} Diverifikasi
                        </div>
                        <div className="h-0.5 flex-1 mx-2 bg-ink-100" />
                        <div
                          className={`flex items-center gap-1 ${
                            c.status === 'approved'
                              ? 'text-moss-600'
                              : c.status === 'rejected'
                              ? 'text-rust'
                              : 'text-ink-400'
                          }`}
                        >
                          {c.status === 'approved' ? (
                            <CheckCircle2 size={13} />
                          ) : c.status === 'rejected' ? (
                            <XCircle size={13} />
                          ) : (
                            <Clock size={13} />
                          )}
                          {c.status === 'approved' ? 'Disetujui' : c.status === 'rejected' ? 'Ditolak' : 'Keputusan'}
                        </div>
                        <div className="h-0.5 flex-1 mx-2 bg-ink-100" />
                        <div
                          className={`flex items-center gap-1 ${
                            isReturned ? 'text-moss-600 font-bold' : 'text-ink-400'
                          }`}
                        >
                          {isReturned ? <CheckCircle2 size={13} /> : <Clock size={13} />} Diambil
                        </div>
                      </div>
                    </div>

                    <p className="ticket-tear pt-3 text-xs text-ink-600">
                      <strong>Ciri yang kamu ajukan:</strong> {c.secret_description}
                    </p>
                    {c.evidence_path && (
                      <button
                        type="button"
                        onClick={() => openSecureFile(c.evidence_path).catch(() => toast.error('Bukti tidak dapat dibuka.'))}
                        className="mt-1 text-xs text-amber-700 underline"
                      >
                        Lihat bukti yang kamu unggah
                      </button>
                    )}

                    {/* Catatan Admin jika ada */}
                    {c.admin_note && (
                      <div className="rounded-ticket bg-paper-dim p-3 text-xs text-ink-600">
                        <strong>Catatan Admin:</strong> {c.admin_note}
                      </div>
                    )}

                    {/* Info Serah Terima Fisik jika ada */}
                    {c.handed_at && (
                      <div className="rounded-ticket border border-moss/30 bg-moss/10 p-3 text-xs text-moss-800 space-y-1">
                        <p className="font-semibold flex items-center gap-1.5 text-moss-700">
                          <CheckCircle2 size={14} /> Barang Telah Diserahterimakan
                        </p>
                        <p>Waktu Pengambilan: {formatDisplayDate(c.handed_at, true)}</p>
                        <p>Penerima: {c.receiver_name}</p>
                        {c.handoff_notes && <p>Catatan Serah Terima: {c.handoff_notes}</p>}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center justify-between pt-1">
                      {c.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => requestCancelClaim(c)}
                          className="rounded-ticket border border-rust/40 px-3 py-1.5 text-xs text-rust hover:bg-rust-100 transition-colors"
                        >
                          Batalkan Klaim
                        </button>
                      )}

                      {/* Tombol rating feedback jika barang sudah diserahkan */}
                      {isReturned && (
                        <button
                          type="button"
                          onClick={() => setFeedbackFor(c)}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-ticket bg-amber/20 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber/30 transition-colors"
                        >
                          <Star size={13} className="text-amber-700 fill-amber-700" />
                          <span>Beri Penilaian Layanan</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
      )}

      {/* MODAL EDIT BARANG TEMUAN */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="ticket w-full max-w-lg p-6 bg-surface shadow-2xl animate-rise max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-ink-100">
              <h3 className="font-display text-lg text-ink-900 font-semibold">Ubah Laporan Temuan</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-ink-400 hover:text-ink-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-ink-600 block mb-1">Nama Barang</label>
                <input
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-ink-600 block mb-1">Kategori</label>
                  <select
                    required
                    value={editForm.category_id}
                    onChange={(e) => setEditForm({ ...editForm, category_id: e.target.value })}
                    className="input text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-ink-600 block mb-1">Warna</label>
                  <input
                    required
                    value={editForm.color}
                    onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                    className="input text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-ink-600 block mb-1">Lokasi Ditemukan</label>
                <input
                  required
                  value={editForm.found_location}
                  onChange={(e) => setEditForm({ ...editForm, found_location: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="text-xs text-ink-600 block mb-1">Waktu Ditemukan</label>
                <DatePicker
                  mode="datetime"
                  required
                  value={editForm.found_at}
                  onChange={(val) => setEditForm({ ...editForm, found_at: val })}
                  placeholder="Pilih tanggal & jam..."
                  disableFuture={true}
                />
              </div>

              <div>
                <label className="text-xs text-ink-600 block mb-1">Deskripsi Publik</label>
                <textarea
                  required
                  rows={3}
                  value={editForm.public_description}
                  onChange={(e) => setEditForm({ ...editForm, public_description: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div className="flex gap-2 pt-3">
                <button
                  type="submit"
                  disabled={busyEdit}
                  className="flex-1 rounded-ticket bg-solid py-2 text-xs font-semibold text-white hover:bg-solid-600 disabled:opacity-60"
                >
                  {busyEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-ticket border border-ink-100 px-4 py-2 text-xs text-ink-400 hover:text-ink-700"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* THEMED CONFIRMATION MODAL */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="ticket w-full max-w-sm p-6 bg-surface shadow-2xl animate-rise">
            <div className="flex items-center gap-2 text-ink-900 font-semibold mb-2">
              <AlertCircle size={18} className={confirmDialog.danger ? 'text-rust' : 'text-amber-700'} />
              <span>{confirmDialog.title}</span>
            </div>
            <p className="text-xs text-ink-600 mb-5 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={confirmDialog.onConfirm}
                className={`flex-1 rounded-ticket py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60 ${
                  confirmDialog.danger ? 'bg-rust hover:bg-rust-700' : 'bg-solid hover:bg-solid-600'
                }`}
              >
                {busyAction ? 'Memproses...' : confirmDialog.confirmLabel || 'Ya, Lanjutkan'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="rounded-ticket border border-ink-100 px-4 py-2 text-xs text-ink-400 hover:text-ink-700"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK & RATING MODAL */}
      {feedbackFor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="ticket w-full max-w-sm p-6 bg-surface shadow-2xl animate-rise">
            <div className="flex items-center justify-between pb-2 border-b border-ink-100">
              <h3 className="font-display text-base text-ink-900 font-semibold">Beri Ulasan Layanan</h3>
              <button
                type="button"
                onClick={() => setFeedbackFor(null)}
                className="text-ink-400 hover:text-ink-700"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSendFeedback} className="mt-4 space-y-3">
              <div>
                <label className="text-xs text-ink-600 block mb-1.5 font-medium">Berapa bintang untuk layanan ini?</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      className="p-1 hover:scale-110 transition-transform"
                    >
                      <Star
                        size={22}
                        className={
                          star <= feedbackRating
                            ? 'text-amber-600 fill-amber-500'
                            : 'text-ink-200'
                        }
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-amber-700 ml-2">{feedbackRating} / 5</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-ink-600 block mb-1 font-medium">Komentar atau saran (opsional)</label>
                <textarea
                  rows={3}
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="Ceritakan pengalaman serah terima barangmu..."
                  className="input text-xs"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busyFeedback}
                  className="flex-1 rounded-ticket bg-amber py-2 text-xs font-semibold text-onaccent hover:bg-amber-600 disabled:opacity-60"
                >
                  {busyFeedback ? 'Mengirim...' : 'Kirim Ulasan'}
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackFor(null)}
                  className="rounded-ticket border border-ink-100 px-3 py-2 text-xs text-ink-400 hover:text-ink-700"
                >
                  Nanti Saja
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
