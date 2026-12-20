import { useCallback, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { Layout } from "./components/Layout";
import { ToastContainer, type ToastMessage } from "./components/Toast";
import { LandingPage } from "./pages/LandingPage";
import { HowItWorksPage } from "./pages/HowItWorksPage";
import { LoginPage } from "./pages/LoginPage";
import { ReportPage } from "./pages/ReportPage";
import { TrackComplaintPage } from "./pages/TrackComplaintPage";
import { DashboardPage } from "./pages/DashboardPage";
import { IssueDetailPage } from "./pages/IssueDetailPage";

export default function App() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage["type"], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/login" element={<LoginPage onNotify={notify} />} />
          <Route
            path="/report"
            element={
              <Layout>
                <ReportPage onNotify={notify} />
              </Layout>
            }
          />
          <Route
            path="/track"
            element={
              <Layout>
                <TrackComplaintPage onNotify={notify} />
              </Layout>
            }
          />
          <Route
            path="/dashboard"
            element={<DashboardPage onNotify={notify} />}
          />
          <Route
            path="/issues/:id"
            element={
              <Layout>
                <IssueDetailPage onNotify={notify} />
              </Layout>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer toasts={toasts} onDismiss={dismiss} />
      </BrowserRouter>
    </AuthProvider>
  );
}
