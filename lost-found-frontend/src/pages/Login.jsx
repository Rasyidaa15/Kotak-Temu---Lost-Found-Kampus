import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login({ identifier: identifier.trim(), password });
      toast.success(`Selamat datang kembali, ${user.name}`);
      const from = location.state?.from?.pathname || (user.role === 'admin' ? '/admin' : '/app');
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Nomor HP atau kata sandi salah');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-8">
      <div className="ticket w-full max-w-sm p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="stamp text-lg text-ink-900">Kotak Temu</span>
          <ThemeToggle />
        </div>
        <h1 className="mt-4 text-2xl text-ink-900 font-display">Masuk ke Akunmu</h1>
        <p className="mt-1 text-sm text-ink-400">Masuk dengan nomor HP-mu untuk mencari atau melapor barang.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium text-ink-600 block mb-1" htmlFor="phone">
              Nomor HP
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-400">
                <Phone size={15} />
              </span>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="input pl-9"
                placeholder="0812-3456-7890"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-ink-600 block mb-1" htmlFor="password">
              Kata sandi
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-400">
                <Lock size={15} />
              </span>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input pl-9 pr-10"
                placeholder="Masukkan kata sandi"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-400 hover:text-ink-700"
                title={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {error && <p className="rounded-ticket bg-rust-100 px-3 py-2 text-sm text-rust">{error}</p>}

          <button
            type="submit"
            disabled={busy || !identifier.trim() || !password}
            className="w-full rounded-ticket bg-solid py-2.5 font-medium text-white hover:bg-solid-600 disabled:opacity-60 transition-colors shadow-sm"
          >
            {busy ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-400">
          Belum punya akun?{' '}
          <Link to="/register" className="text-amber-700 font-medium hover:underline">
            Daftar dengan nomor HP
          </Link>
        </p>
      </div>
    </div>
  );
}