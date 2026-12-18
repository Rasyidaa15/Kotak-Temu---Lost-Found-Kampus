import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, HelpCircle, PackagePlus, Sparkles, Upload } from 'lucide-react';
import { createItem } from '../../api/items.js';
import { createLostReport } from '../../api/lostReports.js';
import { listCategories } from '../../api/categories.js';
import { analyzeImage } from '../../api/ai.js';
import DatePicker from '../../components/DatePicker.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const initialFoundForm = {
  name: '',
  category_id: '',
  color: '',
  found_location: '',
  found_at: '',
  public_description: '',
  secret_features: '',
};

const initialLostForm = {
  name: '',
  category_id: '',
  color: '',
  lost_location: '',
  lost_at: '',
  description: '',
};

export default function ReportItem() {
  const toast = useToast();
  const navigate = useNavigate();
  const [reportType, setReportType] = useState('found'); // 'found' | 'lost'
  const [categories, setCategories] = useState([]);

  // Forms
  const [foundForm, setFoundForm] = useState(initialFoundForm);
  const [lostForm, setLostForm] = useState(initialLostForm);

  const [photoFile, setPhotoFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    listCategories().then(setCategories).catch(() => toast.error('Gagal memuat kategori'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handlePhoto(e) {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPreview(null);
      setAiResult(null);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ukuran foto melebihi batas maksimal 5 MB');
      e.target.value = '';
      return;
    }

    setPhotoFile(file);
    setPreview(URL.createObjectURL(file));
    setAiResult(null);

    // Jalankan analisis AI hanya jika mode temuan
    if (reportType === 'found') {
      setAnalyzing(true);
      try {
        const { ai_data } = await analyzeImage(file);
        setAiResult(ai_data);
        const topDetection = ai_data?.detections?.[0];
        const topLabel = topDetection?.label;

        // Jangan set label dummy/palsu 'item' atau jika mode simulasi/error
        if (
          topLabel &&
          topLabel.toLowerCase() !== 'item' &&
          ai_data?.status !== 'simulated' &&
          ai_data?.status !== 'error' &&
          !foundForm.name
        ) {
          setFoundForm((f) => ({ ...f, name: f.name || capitalize(topLabel) }));
        }
      } catch (err) {
        console.warn('Analisis foto AI gagal:', err.message);
      } finally {
        setAnalyzing(false);
      }
    }
  }

  async function handleSubmitFound(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await createItem({ ...foundForm, photoFile, ai_data: aiResult || undefined });
      toast.success('Laporan barang temuan berhasil disimpan');
      navigate('/app/riwayat');
    } catch (err) {
      setError(err.message || 'Gagal menyimpan laporan barang temuan');
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitLost(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('name', lostForm.name.trim());
      fd.append('category_id', lostForm.category_id);
      fd.append('color', lostForm.color.trim());
      fd.append('lost_location', lostForm.lost_location.trim());
      fd.append('lost_at', lostForm.lost_at);
      fd.append('description', lostForm.description.trim());
      if (photoFile) fd.append('photo', photoFile);

      await createLostReport(fd);
      toast.success('Laporan kehilangan berhasil dibuat. Sistem akan mencocokkan otomatis jika ada barang temuan!');
      navigate('/app/riwayat');
    } catch (err) {
      setError(err.message || 'Gagal membuat laporan kehilangan');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toggle Jenis Laporan */}
      <div className="flex border-b border-ink-100 pb-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setReportType('found');
            setError('');
          }}
          className={`px-4 py-2 text-sm font-semibold rounded-ticket transition-colors ${
            reportType === 'found'
              ? 'bg-solid text-white shadow-sm'
              : 'text-ink-600 hover:bg-paper-dim'
          }`}
        >
          📦 Saya Menemukan Barang
        </button>
        <button
          type="button"
          onClick={() => {
            setReportType('lost');
            setError('');
          }}
          className={`px-4 py-2 text-sm font-semibold rounded-ticket transition-colors ${
            reportType === 'lost'
              ? 'bg-amber text-onaccent shadow-sm'
              : 'text-ink-600 hover:bg-paper-dim'
          }`}
        >
          🔍 Saya Kehilangan Barang
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr,1fr]">
        <div className="ticket p-6 shadow-sm">
          {reportType === 'found' ? (
            <>
              <h1 className="text-2xl text-ink-900 font-display">Lapor Barang Ditemukan</h1>
              <p className="mt-1 text-sm text-ink-400">
                Ciri khusus rahasia tidak akan ditampilkan ke publik &mdash; hanya dibandingkan admin saat ada klaim masuk.
              </p>

              <form onSubmit={handleSubmitFound} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama barang">
                    <input
                      required
                      value={foundForm.name}
                      onChange={(e) => setFoundForm({ ...foundForm, name: e.target.value })}
                      className="input"
                      placeholder="Contoh: Dompet kulit coklat"
                    />
                  </Field>
                  <Field label="Kategori">
                    <select
                      required
                      value={foundForm.category_id}
                      onChange={(e) => setFoundForm({ ...foundForm, category_id: e.target.value })}
                      className="input"
                    >
                      <option value="">Pilih kategori</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Warna">
                    <input
                      required
                      value={foundForm.color}
                      onChange={(e) => setFoundForm({ ...foundForm, color: e.target.value })}
                      className="input"
                      placeholder="Contoh: Coklat"
                    />
                  </Field>
                  <Field label="Lokasi ditemukan">
                    <input
                      required
                      value={foundForm.found_location}
                      onChange={(e) => setFoundForm({ ...foundForm, found_location: e.target.value })}
                      className="input"
                      placeholder="Contoh: Perpustakaan Lt. 2"
                    />
                  </Field>
                  <Field label="Waktu ditemukan" className="sm:col-span-2">
                    <DatePicker
                      mode="datetime"
                      required
                      value={foundForm.found_at}
                      onChange={(val) => setFoundForm({ ...foundForm, found_at: val })}
                      placeholder="Pilih tanggal & jam ditemukan..."
                      disableFuture={true}
                    />
                  </Field>
                </div>

                <Field label="Deskripsi publik">
                  <textarea
                    required
                    rows={3}
                    value={foundForm.public_description}
                    onChange={(e) => setFoundForm({ ...foundForm, public_description: e.target.value })}
                    className="input"
                    placeholder="Ciri umum yang aman dilihat semua orang, misalnya bentuk dan kondisi barang."
                  />
                </Field>

                <Field label="Ciri khusus rahasia (hanya verifikasi admin)">
                  <textarea
                    required
                    rows={3}
                    value={foundForm.secret_features}
                    onChange={(e) => setFoundForm({ ...foundForm, secret_features: e.target.value })}
                    className="input"
                    placeholder="Contoh: ada goresan di sudut kiri, isi dompet ada kartu nama tulisan tangan."
                  />
                </Field>

                <Field label="Foto barang (maks. 5 MB)">
                  <input type="file" accept="image/*" onChange={handlePhoto} className="text-sm" />
                </Field>

                {error && <p className="rounded-ticket bg-rust-100 px-3 py-2 text-sm text-rust">{error}</p>}

                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-ticket bg-amber px-5 py-2.5 font-medium text-onaccent hover:bg-amber-600 disabled:opacity-60 transition-colors shadow-sm"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Laporan Temuan'}
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 className="text-2xl text-ink-900 font-display">Lapor Barang Kehilangan</h1>
              <p className="mt-1 text-sm text-ink-400">
                Daftarkan ciri barangmu yang hilang. Sistem Kotak Temu akan mencocokkan otomatis jika ada penemu yang melaporkan barang serupa.
              </p>

              <form onSubmit={handleSubmitLost} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama barang yang hilang">
                    <input
                      required
                      value={lostForm.name}
                      onChange={(e) => setLostForm({ ...lostForm, name: e.target.value })}
                      className="input"
                      placeholder="Contoh: Dompet lipat hitam Eiger"
                    />
                  </Field>
                  <Field label="Kategori">
                    <select
                      required
                      value={lostForm.category_id}
                      onChange={(e) => setLostForm({ ...lostForm, category_id: e.target.value })}
                      className="input"
                    >
                      <option value="">Pilih kategori</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Warna barang">
                    <input
                      required
                      value={lostForm.color}
                      onChange={(e) => setLostForm({ ...lostForm, color: e.target.value })}
                      className="input"
                      placeholder="Contoh: Hitam"
                    />
                  </Field>
                  <Field label="Perkiraan lokasi hilang">
                    <input
                      required
                      value={lostForm.lost_location}
                      onChange={(e) => setLostForm({ ...lostForm, lost_location: e.target.value })}
                      className="input"
                      placeholder="Contoh: Kantin Utama atau Parkiran Timur"
                    />
                  </Field>
                  <Field label="Perkiraan waktu hilang" className="sm:col-span-2">
                    <DatePicker
                      mode="datetime"
                      required
                      value={lostForm.lost_at}
                      onChange={(val) => setLostForm({ ...lostForm, lost_at: val })}
                      placeholder="Pilih tanggal & perkiraan jam hilang..."
                      disableFuture={true}
                    />
                  </Field>
                </div>

                <Field label="Deskripsi lengkap & ciri-ciri">
                  <textarea
                    required
                    rows={4}
                    value={lostForm.description}
                    onChange={(e) => setLostForm({ ...lostForm, description: e.target.value })}
                    className="input"
                    placeholder="Ceritakan sedetail mungkin: merek, isi, gantungan, tanda khusus, atau stiker yang menempel."
                  />
                </Field>

                <Field label="Foto barang jika ada (opsional, maks. 5 MB)">
                  <input type="file" accept="image/*" onChange={handlePhoto} className="text-sm" />
                </Field>

                {error && <p className="rounded-ticket bg-rust-100 px-3 py-2 text-sm text-rust">{error}</p>}

                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-ticket bg-solid px-5 py-2.5 font-medium text-white hover:bg-solid-600 disabled:opacity-60 transition-colors shadow-sm"
                >
                  {busy ? 'Mendaftarkan...' : 'Kirim Laporan Kehilangan'}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Panel Pratinjau Foto & Status Analisis */}
        <div className="ticket h-fit p-6 shadow-sm">
          <h2 className="font-display text-lg text-ink-900">Pratinjau Foto</h2>
          <div className="mt-3 aspect-square overflow-hidden rounded-ticket bg-paper-dim border border-ink-100/60">
            {preview ? (
              <img src={preview} alt="Pratinjau" className="h-full w-full object-cover" />
            ) : (
              <div className="flex flex-col h-full items-center justify-center text-sm text-ink-400 gap-2 p-4 text-center">
                <Upload size={24} className="opacity-50" />
                <span>Belum ada foto yang dipilih (maks. 5 MB)</span>
              </div>
            )}
          </div>

          {analyzing && (
            <div className="mt-3 flex items-center gap-2 rounded-ticket bg-amber/10 p-3 text-xs text-amber-800">
              <Sparkles size={15} className="animate-spin text-amber-700" />
              <span>AI sedang menganalisis foto barang...</span>
            </div>
          )}

          {aiResult && !analyzing && reportType === 'found' && (
            <div className="mt-3 rounded-ticket border border-amber/40 bg-amber/10 p-3 text-xs text-ink-700">
              <p className="flex items-center gap-1.5 font-semibold text-amber-700">
                <Sparkles size={14} /> Hasil Analisis AI
              </p>
              {aiResult.status === 'simulated' ? (
                <p className="mt-1 text-ink-500">
                  Model AI vision belum dikonfigurasi penuh. Silakan isi form nama barang dan ciri secara manual.
                </p>
              ) : aiResult.status === 'error' ? (
                <p className="mt-1 text-rust">
                  Analisis gambar tidak dapat diselesaikan. Silakan isi form secara manual.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1">
                  {(aiResult.detections || [])
                    .filter((d) => d.label && d.label.toLowerCase() !== 'item')
                    .map((d, i) => (
                      <li key={i} className="flex justify-between">
                        <span className="font-medium capitalize">{d.label}</span>
                        <span className="text-ink-400">{Math.round(d.confidence * 100)}% keyakinan</span>
                      </li>
                    ))}
                  {aiResult.summary && <li className="text-ink-500 pt-1 italic">{aiResult.summary}</li>}
                </ul>
              )}
            </div>
          )}

          <div className="mt-4 text-xs text-ink-400 space-y-1">
            <p>💡 Pastikan foto jelas dan tidak buram.</p>
            <p>🔒 Format file: JPG, JPEG, PNG, WEBP (maks 5 MB).</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="text-ink-600 font-medium">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
