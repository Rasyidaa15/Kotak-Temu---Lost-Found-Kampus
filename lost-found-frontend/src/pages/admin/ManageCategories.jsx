import { useEffect, useState } from 'react';
import { listCategories, createCategory, renameCategory, deleteCategory } from '../../api/categories.js';
import Loading from '../../components/Loading.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function ManageCategories() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    listCategories()
      .then(setCategories)
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const created = await createCategory(name.trim());
      setCategories((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit(cat) {
    setEditingId(cat.id);
    setEditName(cat.name);
  }

  async function saveEdit(id) {
    if (!editName.trim()) return;
    setBusy(true);
    try {
      await renameCategory(id, editName.trim());
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, name: editName.trim() } : c)).sort((a, b) => a.name.localeCompare(b.name))
      );
      toast.success('Kategori diperbarui');
      setEditingId(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Hapus kategori ini? Kategori yang masih dipakai barang tidak bisa dihapus.')) return;
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      toast.success('Kategori dihapus');
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900">Kelola kategori</h1>
        <p className="mt-1 text-sm text-ink-400">Kategori dipakai saat user melapor barang temuan.</p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nama kategori baru"
          className="input"
        />
        <button
          type="submit"
          disabled={busy}
          className="whitespace-nowrap rounded-ticket bg-ink-700 px-4 py-2 text-sm font-medium text-white hover:bg-ink-600 disabled:opacity-60"
        >
          Tambah
        </button>
      </form>

      {loading ? (
        <Loading />
      ) : (
        <ul className="divide-y divide-ink-100 rounded-ticket border border-ink-100 bg-white">
          {categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
              {editingId === c.id ? (
                <>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="input flex-1 text-sm"
                    autoFocus
                  />
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => saveEdit(c.id)} disabled={busy} className="text-xs text-moss-600 hover:underline">
                      Simpan
                    </button>
                    <button onClick={() => setEditingId(null)} className="text-xs text-ink-400 hover:underline">
                      Batal
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-ink-700">{c.name}</span>
                  <div className="flex shrink-0 gap-3">
                    <button onClick={() => startEdit(c)} className="text-xs text-ink-600 hover:underline">
                      Ubah nama
                    </button>
                    <button onClick={() => handleDelete(c.id)} className="text-xs text-rust hover:underline">
                      Hapus
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
