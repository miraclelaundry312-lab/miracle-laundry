import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { BranchProvider, useBranch } from './context/BranchContext';
import { Building2 } from 'lucide-react';
import { getBranchLaunchUrl } from './utils/branchUrl';

import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { AdminLayout } from './components/layout/AdminLayout';

import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AdminPortalPage } from './pages/AdminPortalPage';
import { MasterChainDashboardView } from './components/dashboard/MasterChainDashboardView';
import { OrdersPage } from './pages/OrdersPage';
import { CreateOrderPage } from './pages/CreateOrderPage';
import { CustomersPage } from './pages/CustomersPage';
import { ServicesPage } from './pages/ServicesPage';
import { ItemsPage } from './pages/ItemsPage';
import { GarmentCategoriesPage } from './pages/GarmentCategoriesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicReceiptPage } from './pages/PublicReceiptPage';
import { LandingWebsitePage } from './pages/LandingWebsitePage';
import { AccountsPage } from './pages/AccountsPage';
import { StaffPage } from './pages/StaffPage';
import { MachinePage } from './pages/MachinePage';
import { DeveloperBranchSetupPage } from './pages/DeveloperBranchSetupPage';
import { NotFoundPage } from './pages/NotFoundPage';

const ProtectedLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const { isAdminMode, selectedBranchId, setSelectedBranchId, branches } = useBranch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState<boolean>(
    () => localStorage.getItem('sidebar_collapsed') === 'true'
  );

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-brand-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold text-slate-400">Loading Miracle Laundry POS...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <Sidebar isCollapsed={isSidebarCollapsed} onToggleCollapse={toggleSidebar} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        <Header isSidebarCollapsed={isSidebarCollapsed} onToggleSidebar={toggleSidebar} />

        {/* Secondary Branch Switcher Bar (placed cleanly below top nav when in Admin Mode) */}
        {isAdminMode && (
          <div className="bg-indigo-50/80 dark:bg-slate-900/95 border-b border-indigo-200/70 dark:border-slate-800 px-4 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => navigate('/admin/branches')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold transition-all shrink-0"
              >
                <span>&larr; Branches</span>
              </button>
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Active Store:
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-indigo-300/70 dark:border-indigo-700/70 rounded-xl py-1 px-2.5 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <select
                value={selectedBranchId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'all') {
                    setSelectedBranchId('all');
                    navigate('/admin');
                  } else {
                    setSelectedBranchId(val);
                  }
                }}
                className="bg-transparent text-xs font-black text-slate-800 dark:text-slate-100 outline-none cursor-pointer max-w-[190px] sm:max-w-[260px] truncate"
                title="Switch Branch"
              >
                <option value="all" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold">
                  🏠 Admin Dashboard
                </option>
                {branches.map((b) => (
                  <option
                    key={b._id}
                    value={b._id}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                  >
                    🏢 {b.name} {b.isSelf ? '(HQ)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          <div key={isAdminMode ? selectedBranchId : 'local'} className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>

        {/* Mobile Bottom Bar */}
        <BottomNav />
      </div>
    </div>
  );
};

// Wrapper to activate Admin Mode (Multi-Branch Overview & Broadcast Tools)
const AdminRouteWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setIsAdminMode } = useBranch();
  React.useEffect(() => {
    setIsAdminMode(true);
  }, [setIsAdminMode]);
  return <>{children}</>;
};

// Wrapper to ensure Single-Branch POS Mode (Hides Multi-Branch Switcher)
const BranchRouteWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setIsAdminMode } = useBranch();
  React.useEffect(() => {
    setIsAdminMode(false);
  }, [setIsAdminMode]);
  return <>{children}</>;
};

// Standalone Consolidated Overview View (kept accessible from Admin Portal)
const AdminOverviewWrapper: React.FC = () => {
  const { branches, masterData, setIsAdminMode, refreshBranchData } = useBranch();

  React.useEffect(() => {
    setIsAdminMode(true);
    refreshBranchData();
  }, []);

  return (
    <MasterChainDashboardView
      data={masterData}
      onSelectBranch={(id) => {
        const branch = branches.find((b) => b._id === id);
        if (branch) {
          window.open(getBranchLaunchUrl(branch), '_blank', 'noopener,noreferrer');
        }
      }}
    />
  );
};

const isAdminStandaloneApp = (import.meta as any).env?.VITE_APP_MODE === 'admin';

export const AppContent: React.FC = () => {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/receipt/:orderNumber" element={<PublicReceiptPage />} />
      <Route path="/receipt/*" element={<PublicReceiptPage />} />
      <Route path="/receipt" element={<PublicReceiptPage />} />
      <Route path="/index.html" element={<PublicReceiptPage />} />

      {/* Local Store Branch Access Link (Single Store POS) */}
      <Route
        path="/dashboard"
        element={
          <ProtectedLayout>
            <BranchRouteWrapper>
              <DashboardPage />
            </BranchRouteWrapper>
          </ProtectedLayout>
        }
      />

      {/* Standalone Admin Portal with Side Nav: Dashboard (/admin) & Branches (/admin/branches) */}
      <Route
        path="/admin"
        element={
          <AdminLayout>
            <AdminOverviewWrapper />
          </AdminLayout>
        }
      />
      <Route
        path="/admin/branches"
        element={
          <AdminLayout>
            <AdminPortalPage />
          </AdminLayout>
        }
      />
      <Route path="/admin/overview" element={<Navigate to="/admin" replace />} />
      {/* Opened Branch Workspace (Single Login Full POS App) */}
      <Route
        path="/admin/branch"
        element={
          <ProtectedLayout>
            <AdminRouteWrapper>
              <DashboardPage />
            </AdminRouteWrapper>
          </ProtectedLayout>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedLayout>
            <AdminRouteWrapper>
              <DashboardPage />
            </AdminRouteWrapper>
          </ProtectedLayout>
        }
      />

      <Route
        path="/orders"
        element={
          <ProtectedLayout>
            <OrdersPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/orders/new"
        element={
          <ProtectedLayout>
            <CreateOrderPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/accounts"
        element={
          <ProtectedLayout>
            <AccountsPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/customers"
        element={
          <ProtectedLayout>
            <CustomersPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/staff"
        element={
          <ProtectedLayout>
            <StaffPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/machines"
        element={
          <ProtectedLayout>
            <MachinePage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/services"
        element={
          <ProtectedLayout>
            <ServicesPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/items"
        element={
          <ProtectedLayout>
            <ItemsPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/categories"
        element={
          <ProtectedLayout>
            <GarmentCategoriesPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/reports"
        element={
          <ProtectedLayout>
            <ReportsPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/settings"
        element={
          <ProtectedLayout>
            <SettingsPage />
          </ProtectedLayout>
        }
      />

      {/* Client Multi-Branch Admin Portal Link Aliases (Redirect to /admin) */}
      <Route path="/admin-portal" element={<Navigate to="/admin" replace />} />
      <Route path="/hq" element={<Navigate to="/admin" replace />} />
      <Route path="/master-admin" element={<Navigate to="/admin" replace />} />
      <Route path="/super-admin" element={<Navigate to="/admin" replace />} />

      {/* Secret Developer Branch Infrastructure & Render Setup Page (Direct Link Only) */}
      <Route
        path="/admin/network-setup"
        element={
          <AdminLayout>
            <DeveloperBranchSetupPage />
          </AdminLayout>
        }
      />
      <Route path="/dev-branches" element={<Navigate to="/admin/network-setup" replace />} />

      <Route
        path="/"
        element={isAdminStandaloneApp ? <Navigate to="/admin" replace /> : <LandingWebsitePage />}
      />
      <Route
        path="/website"
        element={isAdminStandaloneApp ? <Navigate to="/admin" replace /> : <LandingWebsitePage />}
      />
      <Route
        path="*"
        element={
          <ProtectedLayout>
            <NotFoundPage />
          </ProtectedLayout>
        }
      />
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BranchProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppContent />
            </BrowserRouter>
          </ToastProvider>
        </BranchProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
