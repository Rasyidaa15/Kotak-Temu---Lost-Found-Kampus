import { Outlet } from 'react-router-dom';
import UserNav from '../../components/UserNav.jsx';

export default function UserLayout() {
  return (
    <div className="min-h-screen bg-paper">
      <UserNav />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
