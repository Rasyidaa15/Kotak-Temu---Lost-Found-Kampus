import { useEffect, useState } from 'react';
import { KeyRound, Plus, Search, Shield, User, UserX } from 'lucide-react';
import { listUsers, updateUser, createUser, deleteUser } from '../../api/admin.js';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatPhoneDisplay, validatePhone } from '../../utils/phone.js';

function formatDate(value) {
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

const initialForm = { name: '', phone: '', password: '', role: 'user' };

export default function ManageUsers() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(initialForm);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Reset password state
  const [resettingUser, setResettingUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [busyReset, setBusyReset] = useState(false);

  useEffect(() => {
    load();
  }, []);

  function load(query = '') {
    setLoading(true);
    listUsers(query ? { q: query } : undefined)
      .then(setUsers)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  function handleSearch(e) {
    e.preventDefault();
    load(searchQuery);
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama wajib diisi');
      return;
    }
    const phoneVal = validatePhone(form.phone);
    if (!phoneVal.valid) {
      toast.error(phoneVal.error);
      return;
    }
    if (form.password.length < 6) {
      toast.error('Kata sandi minimal 6 karakter');
      return;
    }

    setBusy(true);
    try {
      const created = await createUser({
        name: form.name.trim(),
        phone: phoneVal.phone,
        password: form.password,
        role: form.role,
      });
      setUsers((prev) => [{ ...created }, ...prev]);
      setForm(initialForm);
      setShowForm(false);
      toast.success('User baru berhasil ditambahkan');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(id, role) {
    try {
      await updateUser(id, { role });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      toast.success('Peran user diperbarui');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleToggleActive(id, is_active) {
    try {
      await updateUser(id, { is_active: !is_active });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, is_active: !is_active } : u)));
      toast.success(`Akun user berhasil di${is_active ? 'nonaktifkan' : 'aktifkan'}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleAdminResetPassword(e) {
    e.preventDefault();
    if (!resettingUser || newPassword.length < 6) {
      toast.error('Kata sandi baru minimal 6 karakter');
      return;
    }
    setBusyReset(true);
    try {
      await updateUser(resettingUser.id, { password: newPassword });
      toast.success(`Kata sandi untuk "${resettingUser.name}" berhasil direset`);
      setResettingUser(null);
      setNewPassword('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyReset(false);
    }
  }

  async function handleDelete(user) {
    if (
      !window.confirm(
        `Nonaktifkan akun "${user.name}"? Riwayat laporan dan klaim akan tetap tersimpan.`
      )
    ) {
      return;
    }
    try {
      await deleteUser(user.id);
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, is_active: false } : u));
      toast.success('Akun dinonaktifkan; riwayat pengguna tetap tersimpan');
    } catch (err) {
      toast.error(err.message);
    }
  }

  const filteredUsers = users.filter((u) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      u.name?.toLowerCase().includes(q) ||
      u.phone?.includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl text-ink-900 font-display">Kelola Pengguna</h1>
          <p className="mt-1 text-sm text-ink-400">Atur akun, peran, dan reset kata sandi pengguna.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-ticket bg-solid px-4 py-2 text-sm font-medium text-white hover:bg-solid-600 transition-colors shadow-sm self-start sm:self-auto"
        >
          <Plus size={16} />
          {showForm ? 'Batal' : 'Tambah Pengguna'}
        </button>
      </div>

      {/* Form Tambah User */}
      {showForm && (
        <form onSubmit={handleCreate} className="ticket grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5 animate-rise">
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Nama lengkap"
            className="input text-sm"
          />
          <input
            type="tel"
            inputMode="tel"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="Nomor HP (0812...)"
            className="input text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Password (min. 6 char)"
            className="input text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="input text-sm"
          >
            <option value="user">User Biasa</option>
            <option value="admin">Administrator</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="rounded-ticket bg-amber px-3 py-2 text-sm font-medium text-onaccent hover:bg-amber-600 disabled:opacity-60 transition-colors shadow-sm"
          >
            {busy ? 'Menyimpan...' : 'Simpan User'}
          </button>
        </form>
      )}

      {/* Bar Pencarian */}
      <form onSubmit={handleSearch} className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-ink-400">
            <Search size={15} />
          </span>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau nomor HP..."
            className="input pl-9 text-sm"
          />
        </div>
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              load('');
            }}
            className="rounded-ticket border border-ink-100 px-3 py-2 text-xs text-ink-400 hover:text-ink-700"
          >
            Reset
          </button>
        )}
      </form>

      {/* Modal / Dialog Reset Password */}
      {resettingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="ticket w-full max-w-sm p-6 bg-surface shadow-2xl animate-rise">
            <div className="flex items-center gap-2 text-ink-900 font-semibold mb-2">
              <KeyRound size={18} className="text-amber-700" />
              <span>Reset Sandi Pengguna</span>
            </div>
            <p className="text-xs text-ink-400 mb-4">
              Atur kata sandi baru untuk <strong>{resettingUser.name}</strong> ({formatPhoneDisplay(resettingUser.phone)}).
            </p>
            <form onSubmit={handleAdminResetPassword} className="space-y-3">
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Kata sandi baru (min. 6 karakter)"
                className="input text-sm"
                autoFocus
              />
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={busyReset}
                  className="flex-1 rounded-ticket bg-amber py-2 text-xs font-semibold text-onaccent hover:bg-amber-600 disabled:opacity-60"
                >
                  {busyReset ? 'Menyimpan...' : 'Reset Sandi'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResettingUser(null);
                    setNewPassword('');
                  }}
                  className="rounded-ticket border border-ink-100 px-3 py-2 text-xs text-ink-400 hover:text-ink-700"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <Loading />
      ) : (
        <div className="overflow-x-auto rounded-ticket border border-ink-100 bg-surface shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper text-xs text-ink-400 border-b border-ink-100">
              <tr>
                <th className="px-4 py-3">Nama Pengguna</th>
                <th className="px-4 py-3">Nomor HP</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Bergabung</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100/60">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-ink-400">
                    Tidak ada pengguna ditemukan.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-paper-dim/40 transition-colors">
                    <td className="px-4 py-3 font-medium text-ink-900">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink-50 text-xs font-bold text-ink-600">
                          {u.name?.[0]?.toUpperCase()}
                        </span>
                        <span>{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-600 font-mono text-xs">
                      {u.phone ? formatPhoneDisplay(u.phone) : (u.email || '-')}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded-ticket border border-ink-100 bg-surface px-2 py-1 text-xs text-ink-700 outline-none focus:border-amber"
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u.id, u.is_active)}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                          u.is_active ? 'bg-moss-100 text-moss-600' : 'bg-rust-100 text-rust'
                        }`}
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-ink-400 text-xs">{u.created_at ? formatDate(u.created_at) : '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setResettingUser(u)}
                          className="text-xs text-amber-700 hover:text-amber-600 hover:underline inline-flex items-center gap-1"
                          title="Reset kata sandi"
                        >
                          <KeyRound size={13} />
                          <span>Reset</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="text-xs text-rust hover:underline ml-1"
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
