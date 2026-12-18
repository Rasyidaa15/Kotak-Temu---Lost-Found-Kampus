import { Link } from 'react-router-dom';
import { PackagePlus, Search, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';

const FEATURES = [
  {
    title: 'Lapor temuan & kehilangan',
    body: 'Laporkan barang yang kamu temukan atau daftarkan barang hilangmu untuk dicocokkan otomatis oleh sistem.',
    icon: PackagePlus,
  },
  {
    title: 'Cari & chatbot cerdas',
    body: 'Cari barang langsung dengan bantuan AI chatbot kampus dan filter tanggal bertema terintegrasi.',
    icon: Search,
  },
  {
    title: 'Aman dengan nomor HP',
    body: 'Daftar dan masuk praktis menggunakan nomor HP. Verifikasi ciri khusus rahasia tetap di tangan admin.',
    icon: ShieldCheck,
  },
];

export default function Landing() {
  const { user, isAdmin } = useAuth();
  const startLink = user ? (isAdmin ? '/admin' : '/app') : '/login';

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-6">
        <span className="stamp text-xl text-ink-900">Kotak Temu</span>
        <nav className="flex items-center gap-2 text-sm">
          <ThemeToggle />
          <Link to="/login" className="rounded-ticket px-4 py-2 text-ink-600 hover:text-ink-900">
            Masuk
          </Link>
          <Link to="/register" className="rounded-ticket bg-solid px-4 py-2 text-white hover:bg-solid-600">
            Daftar
          </Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 md:pt-16">
        <div className="grid gap-14 md:grid-cols-2 md:items-center">
          <div className="animate-rise">
            <p className="stamp inline-block rotate-[-3deg] border-2 border-amber px-3 py-1 text-sm text-amber-700">
              Klaim No. 000-1
            </p>
            <h1 className="mt-6 text-4xl leading-[1.1] text-ink-900 md:text-5xl">
              Barang hilang di kampus, ketemu lagi lewat satu loket digital.
            </h1>
            <p className="mt-5 max-w-md text-ink-400">
              Lapor barang temuan, cari barang yang hilang, dan ajukan klaim dengan ciri khusus
              yang cuma kamu dan penemunya tahu. Verifikasi tetap di tangan admin, bukan
              tebak-tebakan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={startLink}
                className="rounded-ticket bg-amber px-5 py-3 font-medium text-onaccent transition-colors hover:bg-amber-600"
              >
                Mulai sekarang
              </Link>
              <Link
                to="/app/cari"
                className="rounded-ticket border border-ink-400 px-5 py-3 font-medium text-ink-600 transition-colors hover:bg-surface"
              >
                Lihat barang temuan
              </Link>
            </div>
          </div>

          {/* Layered ticket illustration: two faded stubs behind the live example,
              like a stack pulled from a physical claim-ticket dispenser. */}
          <div className="relative animate-stamp-in">
            <div className="ticket absolute inset-x-6 -top-3 -z-10 rotate-[6deg] opacity-40" aria-hidden>
              <div className="h-24" />
            </div>
            <div className="ticket absolute inset-x-3 -top-1.5 -z-10 -rotate-2 opacity-70" aria-hidden>
              <div className="h-24" />
            </div>
            <div className="ticket rotate-1 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-lg text-ink-900">Dompet Kulit Coklat</span>
                <span className="whitespace-nowrap rounded-full border border-moss bg-moss-100 px-2.5 py-0.5 text-xs text-moss-600">
                  Menunggu diklaim
                </span>
              </div>
              <p className="mt-2 text-sm text-ink-400">Aksesori &middot; Coklat</p>
              <p className="mt-1 text-sm text-ink-400">Ditemukan di Perpustakaan Lt. 2</p>
              <div className="ticket-tear mt-4 flex items-center justify-between pt-3 text-xs text-ink-400">
                <span>Ciri khusus tersimpan aman untuk verifikasi</span>
                <span className="text-amber-700">#0042</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-20 grid gap-5 md:grid-cols-3">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              style={{ animationDelay: `${i * 80}ms` }}
              className="animate-rise rounded-ticket border border-ink-100 bg-surface/70 p-5 transition-transform hover:-translate-y-0.5"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber/15 text-amber-700">
                <f.icon size={18} />
              </span>
              <h3 className="mt-3 font-display text-lg text-ink-900">{f.title}</h3>
              <p className="mt-1.5 text-sm text-ink-400">{f.body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
