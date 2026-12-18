import { useState } from 'react';
import { KeyRound, Lock, Phone, User, Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { changePassword, updateProfile } from '../../api/auth.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatPhoneDisplay, validatePhone } from '../../utils/phone.js';

export default function Profile() {
  const { user, login } = useAuth();
  const toast = useToast();

  // State Ubah Profil
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone ? formatPhoneDisplay(user.phone) : '',
  });
  const [busyProfile, setBusyProfile] = useState(false);

  // State Ubah Password
  const [editingPassword, setEditingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [busyPassword, setBusyPassword] = useState(false);

  async function handleSaveProfile(e) {
    e.preventDefault();
    const phoneValidation = validatePhone(profileForm.phone);
    if (!phoneValidation.valid) {
      toast.error(phoneValidation.error);
      return;
    }

    setBusyProfile(true);
    try {
      const res = await updateProfile({
        name: profileForm.name.trim(),
        phone: phoneValidation.phone,
      });
      // Update local storage
      const stored = localStorage.getItem('lf_user');
      if (stored) {
        const u = JSON.parse(stored);
        localStorage.setItem('lf_user', JSON.stringify({ ...u, ...res.user }));
      }
      toast.success('Profil berhasil diperbarui');
      setEditingProfile(false);
      window.location.reload(); // Refresh context
    } catch (err) {
      toast.error(err.message || 'Gagal memperbarui profil');
    } finally {
      setBusyProfile(false);
    }
  }

  async function handleSavePassword(e) {
    e.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error('Konfirmasi kata sandi baru tidak cocok');
      return;
    }
    if (passwordForm.new_password.length < 6) {
      toast.error('Kata sandi baru minimal 6 karakter');
      return;
    }

    setBusyPassword(true);
    try {
      await changePassword({
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      toast.success('Kata sandi berhasil diubah');
      setEditingPassword(false);
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      toast.error(err.message || 'Gagal mengubah kata sandi');
    } finally {
      setBusyPassword(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900 font-display">Profil Akun</h1>
        <p className="mt-1 text-sm text-ink-400">Informasi akun dan pengaturan keamanan kamu.</p>
      </div>

      {/* Info Profil Utama */}
      <div className="ticket p-6 shadow-sm">
        <div className="flex items-center justify-between pb-4 border-b border-ink-100">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber/20 text-amber-700 font-bold text-lg">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div>
              <p className="font-semibold text-ink-900">{user?.name}</p>
              <p className="text-xs text-ink-400 capitalize">Akun {user?.role}</p>
            </div>
          </div>
          {!editingProfile && (
            <button
              type="button"
              onClick={() => {
                setProfileForm({
                  name: user?.name || '',
                  phone: user?.phone ? formatPhoneDisplay(user.phone) : '',
                });
                setEditingProfile(true);
              }}
              className="text-xs rounded-ticket border border-ink-100 px-3 py-1.5 text-ink-600 hover:bg-paper-dim"
            >
              Ubah Data
            </button>
          )}
        </div>

        {editingProfile ? (
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-3">
            <div>
              <label className="text-xs text-ink-400 block mb-1">Nama Lengkap</label>
              <input
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="input text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-ink-400 block mb-1">Nomor HP</label>
              <input
                type="tel"
                inputMode="tel"
                required
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="0812-3456-7890"
                className="input text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={busyProfile}
                className="rounded-ticket bg-solid px-4 py-1.5 text-xs font-medium text-white hover:bg-solid-600 disabled:opacity-60"
              >
                {busyProfile ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="rounded-ticket border border-ink-100 px-3 py-1.5 text-xs text-ink-400 hover:text-ink-700"
              >
                Batal
              </button>
            </div>
          </form>
        ) : (
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between py-1">
              <dt className="text-xs text-ink-400 flex items-center gap-1.5">
                <Phone size={14} /> Nomor HP
              </dt>
              <dd className="text-ink-900 font-medium">
                {user?.phone ? formatPhoneDisplay(user.phone) : '-'}
              </dd>
            </div>
            <div className="flex justify-between py-1 border-t border-ink-100/50">
              <dt className="text-xs text-ink-400">Peran Akun</dt>
              <dd className="text-ink-900 capitalize font-medium">{user?.role}</dd>
            </div>
          </dl>
        )}
      </div>

      {/* Keamanan & Ubah Password */}
      <div className="ticket p-6 shadow-sm">
        <div className="flex items-center justify-between pb-3 border-b border-ink-100">
          <div className="flex items-center gap-2 text-ink-900 font-semibold">
            <KeyRound size={17} className="text-amber-700" />
            <span>Keamanan Akun</span>
          </div>
          {!editingPassword && (
            <button
              type="button"
              onClick={() => setEditingPassword(true)}
              className="text-xs rounded-ticket border border-ink-100 px-3 py-1.5 text-ink-600 hover:bg-paper-dim"
            >
              Ubah Kata Sandi
            </button>
          )}
        </div>

        {editingPassword ? (
          <form onSubmit={handleSavePassword} className="mt-4 space-y-3">
            <div>
              <label className="text-xs text-ink-400 block mb-1">Kata Sandi Saat Ini</label>
              <input
                type="password"
                required
                value={passwordForm.current_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                className="input text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-ink-400 block mb-1">Kata Sandi Baru (min. 6 karakter)</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordForm.new_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                className="input text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-ink-400 block mb-1">Konfirmasi Kata Sandi Baru</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordForm.confirm_password}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                className="input text-sm"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                disabled={busyPassword}
                className="rounded-ticket bg-solid px-4 py-1.5 text-xs font-medium text-white hover:bg-solid-600 disabled:opacity-60"
              >
                {busyPassword ? 'Menyimpan...' : 'Simpan Kata Sandi'}
              </button>
              <button
                type="button"
                onClick={() => setEditingPassword(false)}
                className="rounded-ticket border border-ink-100 px-3 py-1.5 text-xs text-ink-400 hover:text-ink-700"
              >
                Batal
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-3 text-xs text-ink-400">
            Kata sandi digunakan untuk masuk bersama nomor HP kamu. Ubah secara berkala untuk menjaga keamanan akun.
          </p>
        )}
      </div>
    </div>
  );
}
