import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ProfilePage from "./pages/ProfilePage";
import MessagesPage from "./pages/MessagesPage";
import RecordsPage from "./pages/RecordsPage";
import CategoriesPage from "./pages/CategoriesPage";
import SkillsPage from "./pages/SkillsPage";
import DemandsPage from "./pages/DemandsPage";
import ProjectsPage from "./pages/ProjectsPage";
import LegalPage from "./pages/LegalPage";
import NotFoundPage from "./pages/NotFoundPage";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminLayout from "./pages/admin/AdminLayout";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminUserDetailPage from "./pages/admin/AdminUserDetailPage";
import AdminContentPage from "./pages/admin/AdminContentPage";
import AdminLogsPage from "./pages/admin/AdminLogsPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminBansPage from "./pages/admin/AdminBansPage";
import { AuthProvider } from "./context/AuthContext";
import { AdminAuthProvider } from "./context/AdminAuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ReportProvider } from "./context/ReportContext";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <ToastProvider>
          <ReportProvider>
            <AdminAuthProvider>
              <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/terms" element={<LegalPage docKey="terms" />} />
              <Route path="/privacy" element={<LegalPage docKey="privacy" />} />
              <Route path="/me" element={<ProfilePage />} />
              <Route path="/users/:id" element={<ProfilePage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/messages/:id" element={<MessagesPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/skills" element={<SkillsPage />} />
              <Route path="/demands" element={<DemandsPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              {/* 通知里的项目链接是 /projects/:id，由列表页接管并打开详情 */}
              <Route path="/projects/:id" element={<ProjectsPage />} />

              {/* 管理后台：与学生端共用一套静态资源，登录态完全独立 */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="users/:id" element={<AdminUserDetailPage />} />
                <Route path="content" element={<AdminContentPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="bans" element={<AdminBansPage />} />
                <Route path="logs" element={<AdminLogsPage />} />
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AdminAuthProvider>
          </ReportProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
