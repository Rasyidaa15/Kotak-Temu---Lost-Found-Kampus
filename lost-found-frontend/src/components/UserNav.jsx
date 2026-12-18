import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { PackagePlus, Search, History, Bell, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';
import { getUnreadNotificationsCount } from '../api/notifications.js';

const TABS = [
  { to: '/app/lapor', label: 'Lapor barang', icon: PackagePlus },
  { to: '/app/cari', label: 'Cari barang', icon: Search },
  { to: '/app/riwayat', label: 'Riwayat', icon: History },
  { to: '/app/notifikasi', label: 'Notifikasi', icon: Bell, hasBadge: true },
];

export default function UserNav() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    function checkUnread() {
      getUnreadNotificationsCount()
        .then((cnt) => {
          if (mounted) setUnreadCount(cnt || 0);
        })
        .catch(() => {});
    }

    checkUnread();
    const interval = setInterval(checkUnread, 30000); // Poll tiap 30 detik
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-paper/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <NavLink to="/app" className="stamp text-lg text-ink-900">
          Kotak Temu
        </NavLink>
        <div className="flex items-center gap-2 text-sm">
          {isAdmin && (
            <NavLink
              to="/admin"
              className="hidden items-center gap-1.5 rounded-ticket border border-ink-400 px-3 py-1.5 text-ink-600 hover:bg-surface sm:flex text-xs font-semibold"
            >
              <ShieldCheck size={14} /> Panel admin
            </NavLink>
          )}
          <ThemeToggle />
          <NavLink to="/app/profil" className="hidden text-ink-600 hover:text-ink-900 sm:inline text-xs font-medium">
            {user?.name}
          </NavLink>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            aria-label="Keluar"
            title="Keluar"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-400 hover:bg-ink-50 hover:text-rust transition-colors"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
      <nav className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2 no-scrollbar">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                isActive ? 'bg-solid text-white shadow-xs' : 'text-ink-600 hover:bg-ink-100/60'
              }`
            }
          >
            <tab.icon size={14} />
            <span>{tab.label}</span>
            {tab.hasBadge && unreadCount > 0 && (
              <span className="ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rust px-1 text-[10px] font-bold text-white">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
