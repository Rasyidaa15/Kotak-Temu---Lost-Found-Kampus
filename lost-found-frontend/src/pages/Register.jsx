import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Phone, Lock, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from '../components/ThemeToggle.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { validatePhone } from '../utils/phone.js';

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const phoneValidation = validatePhone(form.phone);
    if (!phoneValidation.valid) {
      setError(phoneValidation.error);
      return;
    }

    if (form.password.length < 6) {
      setError('Kata sandi minimal 6 karakter');
      return;
    }

    setBusy(true);
    try {
      // Auto-login langsung setelah pendaftaran
      const user = await register(
        {
          name: form.name.trim(),
          phone: phoneValidation.phone,
          password: form.password,
        },
        { autoLogin: true }
      );
      toast.success(`Pendaftaran berhasil! Selamat datang, ${user.name}.`);
      navigate('/app', { replace: true });
    } catch (err) {
      setError(err.message || 'Pendaftaran gagal. Silakan coba lagi.');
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
        <h1 className="mt-4 text-2xl text-ink-900 font-display">Daftar Akun Baru</h1>
        <p className="mt-1 text-sm text-ink-400">
          Daftar cukup menggunakan nomor HP-mu.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium text-ink-600 block mb-1" htmlFor="name">
              Nama lengkap
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-400">
                <User size={15} />
              </span>
              <input
                id="name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Nama kamu"
                className="input pl-9"
              />
            </div>
          </div>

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
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0812-3456-7890"
                className="input pl-9"
              />
            </div>
            <span className="text-[11px] text-ink-400 mt-1 block">Contoh: 08123456789 atau +62 812-3456-7890</span>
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
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input pl-9 pr-10"
                placeholder="Minimal 6 karakter"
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
            disabled={busy}
            className="w-full rounded-ticket bg-solid py-2.5 font-medium text-white hover:bg-solid-600 disabled:opacity-60 transition-colors shadow-sm"
          >
            {busy ? 'Mendaftarkan...' : 'Daftar Sekarang'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-ink-400">
          Sudah punya akun?{' '}
          <Link to="/login" className="text-amber-700 font-medium hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}