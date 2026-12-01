import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Submissions from './pages/Submissions';
import SubmissionReview from './pages/SubmissionReview';
import AccessRequests from './pages/AccessRequests';
import Records from './pages/Records';
import RecordDetail from './pages/RecordDetail';

function RequireAdmin() {
  const { profile, loading } = useAuth();
  if (loading) return <div className="center-screen">Loading…</div>;
  if (!profile) return <Navigate to="/login" replace />;
  return <Outlet />;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<RequireAdmin />}>
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="submissions" element={<Submissions />} />
              <Route path="submissions/:id" element={<SubmissionReview />} />
              <Route path="requests" element={<AccessRequests />} />
              <Route path="records" element={<Records />} />
              <Route path="records/:id" element={<RecordDetail />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}