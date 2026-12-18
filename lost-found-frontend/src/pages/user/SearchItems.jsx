import { useEffect, useState } from 'react';
import { listItems } from '../../api/items.js';
import { listCategories } from '../../api/categories.js';
import ItemCard from '../../components/ItemCard.jsx';
import Loading from '../../components/Loading.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import AiSearchAssistant from '../../components/AiSearchAssistant.jsx';
import DatePicker from '../../components/DatePicker.jsx';
import { useToast } from '../../context/ToastContext.jsx';

const initialFilters = { category_id: '', color: '', location: '', from: '', to: '' };

export default function SearchItems() {
  const toast = useToast();
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listCategories().then(setCategories).catch(() => toast.error('Gagal memuat kategori'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function runSearch(activeFilters = filters) {
    setLoading(true);
    try {
      const data = await listItems(activeFilters);
      setItems(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch(initialFilters);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleSubmit(e) {
    e.preventDefault();
    runSearch(filters);
  }

  function handleReset() {
    setFilters(initialFilters);
    runSearch(initialFilters);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl text-ink-900">Cari barang hilang</h1>
        <p className="mt-1 text-sm text-ink-400">
          Menampilkan barang yang sudah dilaporkan ditemukan dan belum diambil pemiliknya.
        </p>
      </div>

      <AiSearchAssistant />

      <form onSubmit={handleSubmit} className="ticket grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select
          value={filters.category_id}
          onChange={(e) => setFilters({ ...filters, category_id: e.target.value })}
          className="input"
        >
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input
          value={filters.color}
          onChange={(e) => setFilters({ ...filters, color: e.target.value })}
          placeholder="Warna"
          className="input"
        />
        <input
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value })}
          placeholder="Lokasi"
          className="input"
        />
        <DatePicker
          value={filters.from}
          onChange={(val) => setFilters({ ...filters, from: val })}
          placeholder="Dari tanggal"
          title="Dari tanggal"
          disableFuture={true}
        />
        <div className="flex gap-2">
          <button type="submit" className="flex-1 rounded-ticket bg-solid px-3 py-2 text-sm font-medium text-white hover:bg-solid-600">
            Cari
          </button>
          <button type="button" onClick={handleReset} className="rounded-ticket border border-ink-100 px-3 py-2 text-sm text-ink-400 hover:text-ink-700">
            Reset
          </button>
        </div>
      </form>

      {loading ? (
        <Loading />
      ) : items.length === 0 ? (
        <EmptyState title="Belum ada barang yang cocok" hint="Coba ubah filter pencarianmu." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
