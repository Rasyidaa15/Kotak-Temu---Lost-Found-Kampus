import { Navigate, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

import UserLayout from './pages/user/UserLayout.jsx';
import ReportItem from './pages/user/ReportItem.jsx';
import SearchItems from './pages/user/SearchItems.jsx';
import ItemDetail from './pages/user/ItemDetail.jsx';
import History from './pages/user/History.jsx';
import Notifications from './pages/user/Notifications.jsx';
import Profile from './pages/user/Profile.jsx';

import AdminLayout from './pages/admin/AdminLayout.jsx';
import Stats from './pages/admin/Stats.jsx';
import VerifyClaims from './pages/admin/VerifyClaims.jsx';
import ManageItems from './pages/admin/ManageItems.jsx';
import ManageCategories from './pages/admin/ManageCategories.jsx';
import ManageUsers from './pages/admin/ManageUsers.jsx';
import AdminAuditLogs from './pages/admin/AdminAuditLogs.jsx';
import AdminLostReports from './pages/admin/AdminLostReports.jsx';
import AdminFeedback from './pages/admin/AdminFeedback.jsx';
import AdminModeration from './pages/admin/AdminModeration.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <UserLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="cari" replace />} />
        <Route path="lapor" element={<ReportItem />} />
        <Route path="cari" element={<SearchItems />} />
        <Route path="barang/:id" element={<ItemDetail />} />
        <Route path="riwayat" element={<History />} />
        <Route path="notifikasi" element={<Notifications />} />
        <Route path="profil" element={<Profile />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Stats />} />
        <Route path="klaim" element={<VerifyClaims />} />
        <Route path="barang" element={<ManageItems />} />
        <Route path="kategori" element={<ManageCategories />} />
        <Route path="user" element={<ManageUsers />} />
        <Route path="kehilangan" element={<AdminLostReports />} />
        <Route path="moderasi" element={<AdminModeration />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="ulasan" element={<AdminFeedback />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

