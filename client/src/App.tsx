import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import StatusPage from "./pages/StatusPage";
import { getAuthToken } from "./lib/api";
import { ToastProvider } from "./lib/ToastContext";
import CommandPalette from "./components/CommandPalette";
import MobileBottomNav from "./components/MobileBottomNav";
import SplashScreen from "./components/SplashScreen";
import { applyThemeToDom } from "./lib/theme";

// Lazy-load secondary and operator routes so the public StatusPage stays ultra-fast
const LandingPage = lazy(() => import("./pages/LandingPage"));
const IncidentsPage = lazy(() => import("./pages/IncidentsPage"));
const IncidentDetailPage = lazy(() => import("./pages/IncidentDetailPage"));
const DocsPage = lazy(() => import("./pages/DocsPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const ServiceDetailPage = lazy(() => import("./pages/ServiceDetailPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function RouteLoader() {
  return (
    <div className="flex-1 flex items-center justify-center min-h-[50vh] text-[var(--text-secondary)]">
      <span className="glass-pill inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-medium shadow-[var(--glass-shadow-sm)]">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
        Loading…
      </span>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = getAuthToken();
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  useEffect(() => {
    applyThemeToDom();
  }, []);

  return (
    <ToastProvider>
      <SplashScreen />
      <BrowserRouter>
        <div className="liquid-plasma" aria-hidden="true">
          <span className="liquid-plasma-orb" />
        </div>
        <div className="relative z-10 min-h-screen flex flex-col pb-14 md:pb-0">
          <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public Root & Status Routes (Public visitors only see status page) */}
              <Route path="/" element={<StatusPage />} />
              <Route path="/status" element={<Navigate to="/" replace />} />
              <Route path="/overview" element={getAuthToken() ? <LandingPage /> : <Navigate to="/" replace />} />
              <Route path="/about" element={<Navigate to="/" replace />} />

              {/* Public Service & Telemetry Diagnostics Route */}
              <Route path="/service/:id" element={<ServiceDetailPage />} />
              <Route path="/status/service/:id" element={<ServiceDetailPage />} />

              {/* Incidents Ledger & Detail Routes (Integrated into Status Page for public; standalone for authenticated operator) */}
              <Route path="/incidents" element={getAuthToken() ? <IncidentsPage /> : <Navigate to="/" replace />} />
              <Route path="/incidents/:id" element={getAuthToken() ? <IncidentDetailPage /> : <Navigate to="/" replace />} />

              {/* Internal Documentation (Operator only; unauthenticated redirected to /) */}
              <Route
                path="/docs"
                element={getAuthToken() ? <DocsPage /> : <Navigate to="/" replace />}
              />
              <Route path="/api-docs" element={<Navigate to="/" replace />} />

              {/* Operator Authentication Gate */}
              <Route path="/login" element={<LoginPage />} />

              {/* Protected Operator Command Deck Routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/analytics"
                element={
                  <ProtectedRoute>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/settings"
                element={
                  <ProtectedRoute>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Meaningful 404 Route */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
          <CommandPalette />
          <MobileBottomNav />
        </div>
      </BrowserRouter>
    </ToastProvider>
  );
}
