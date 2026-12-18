import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, ShieldCheck, Package, Tags, Users, LogOut, ArrowLeftRight, FileSearch, Shield, ScrollText, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { client } from '../api/client.js';

const TABS = [
  { to: '/admin', label: 'Statistik', end: true, icon: LayoutDashboard },
  { to: '/admin/klaim', label: 'Verifikasi klaim', icon: ShieldCheck, badge: 'pendingClaims' },
  { to: '/admin/barang', label: 'Kelola barang', icon: Package },
  { to: '/admin/kategori', label: 'Kelola kategori', icon: Tags },
  { to: '/admin/user', label: 'Kelola user', icon: Users },
  { to: '/admin/kehilangan', label: 'Laporan Kehilangan', icon: FileSearch },
  { to: '/admin/moderasi', label: 'Moderasi', icon: Shield, badge: 'pendingModeration' },
  { to: '/admin/audit-logs', label: 'Log Aktivitas', icon: ScrollText },
  { to: '/admin/ulasan', label: 'Ulasan', icon: Star },
];

export default function AdminNav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [badges, setBadges] = useState({ pendingClaims: 0, pendingModeration: 0 });

  useEffect(() => {
    fetchBadges();
    const id = setInterval(fetchBadges, 60000);
    return () => clearInterval(id);
  }, []);

  async function fetchBadges() {
    try {
      const [claimsRes, modRes] = await Promise.allSettled([
        client.get('/claims/pending?limit=1'),
        client.get('/admin/moderation?limit=1'),
      ]);
      const claimCount = claimsRes.status === 'fulfilled'
        ? (Array.isArray(claimsRes.value.data) ? claimsRes.value.data.length : claimsRes.value.data?.total ?? 0)
        : 0;
      const modCount = modRes.status === 'fulfilled'
        ? (Array.isArray(modRes.value.data) ? modRes.value.data.length : modRes.value.data?.total ?? 0)
        : 0;
      setBadges({ pendingClaims: claimCount, pendingModeration: modCount });
    } catch {
      // ignore badge fetch errors
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <span className="stamp text-lg text-white">Kotak Temu &middot; Admin</span>
        <div className="flex items-center gap-2 text-sm text-white/80">
          <NavLink
            to="/app"
            className="hidden items-center gap-1.5 rounded-ticket border border-white/20 px-3 py-1.5 hover:bg-white/10 sm:flex"
          >
            <ArrowLeftRight size={14} /> Tampilan user
          </NavLink>
          <ThemeToggle className="border-white/20 text-white/80 hover:bg-white/10" />
          <span className="hidden sm:inline">{user?.name}</span>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Keluar"
            title="Keluar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 hover:text-rust"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
      <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
        {TABS.map((tab) => {
          const badgeCount = tab.badge ? badges[tab.badge] : 0;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                  isActive ? 'bg-amber text-onaccent' : 'text-white/70 hover:bg-white/10'
                }`
              }
            >
              <tab.icon size={14} />
              {tab.label}
              {badgeCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rust text-[9px] font-bold text-white">
                  {badgeCount > 9 ? '9+' : badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>
    </header>
  );
}
