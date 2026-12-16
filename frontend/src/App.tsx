import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './shared/AuthProvider';
import { LoginScreen } from './shared/LoginScreen';
import { AppShell } from './layout/AppShell';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { MastersPage } from './modules/masters/MastersPage';
import { PurchasesPage } from './modules/purchases/PurchasesPage';
import { InventoryPage } from './modules/inventory/InventoryPage';
import { SalesPage } from './modules/sales/SalesPage';
import { AccountingPage } from './modules/accounting/AccountingPage';
import { HrPage } from './modules/hr/HrPage';
import { SecurityPage } from './modules/security/SecurityPage';

export default function App() {
  const { session } = useAuth();

  if (!session) {
    return <LoginScreen />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/masters" element={<MastersPage />} />
        <Route path="/purchases" element={<PurchasesPage />} />
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/sales" element={<SalesPage />} />
        <Route path="/accounting" element={<AccountingPage />} />
        <Route path="/hr" element={<HrPage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
