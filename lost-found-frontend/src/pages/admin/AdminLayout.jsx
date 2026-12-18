import { Outlet } from 'react-router-dom';
import AdminNav from '../../components/AdminNav.jsx';

export default function AdminLayout() {
  return (
    <div className="min-h-screen bg-paper">
      <AdminNav />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
