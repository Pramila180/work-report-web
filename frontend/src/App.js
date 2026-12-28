import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import Login           from './pages/Login';
import UserDashboard   from './pages/user/UserDashboard';
import TeamFeed        from './pages/user/TeamFeed';
import DailyReport     from './pages/user/DailyReport';
import MyReports       from './pages/user/MyReports';
import AdminDashboard  from './pages/admin/AdminDashboard';
import AdminReports    from './pages/admin/AdminReports';
import UserManagement  from './pages/admin/UserManagement';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/user/team'} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RootRedirect />} />

          {/* Employee routes */}
          <Route path="/user/*" element={
            <ProtectedRoute role="user">
              <Layout>
                <Routes>
                  <Route path="team"       element={<TeamFeed />} />
                  <Route path="dashboard"  element={<UserDashboard />} />
                  <Route path="report"     element={<DailyReport />} />
                  <Route path="my-reports" element={<MyReports />} />
                  <Route path="*"          element={<Navigate to="team" replace />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          } />

          {/* Admin routes */}
          <Route path="/admin/*" element={
            <ProtectedRoute role="admin">
              <Layout>
                <Routes>
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="reports"   element={<AdminReports />} />
                  <Route path="users"     element={<UserManagement />} />
                  <Route path="*"         element={<Navigate to="dashboard" replace />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
