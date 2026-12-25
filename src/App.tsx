import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ProductsPage from './pages/Products';
import CategoriesPage from './pages/Categories';
import ModelsPage from './pages/Models';
import BatchTabsPage from './pages/BatchTabs';
import OrdersPage from './pages/Orders';
import OrderInfoPage from './pages/OrderInfo';
import FinancialResumePage from './pages/FinancialResume';
import ReviewsPage from './pages/Reviews';
import ClientReviewPage from './pages/ClientReview';
import TestimonialsPage from './pages/Testimonials';
import UsersPage from './pages/Users';
import ImpexPage from './pages/Impex';
import EbayPage from './pages/Ebay';
import OemCatalogPage from './pages/OemCatalog';
import ResalePricingPage from './pages/ResalePricing';
import AiCompatibilityPage from './pages/AiCompatibility';
import ImpexQuotesPage from './pages/ImpexQuotes';
import ProductMastersPage from './pages/ProductMasters';
import KitsPage from './pages/Kits';
import DiagramsPage from './pages/Diagrams';
import CustomerRequestsPage from './pages/CustomerRequests';
import CustomerQuotesPage from './pages/CustomerQuotes';
import AnalyticsPage from './pages/Analytics';
import AuditLogPage from './pages/AuditLog';
import GlobalToaster from './Utils/Toast';

function App() {
  return (
    <AuthProvider>
      <GlobalToaster />
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/review/:token" element={<ClientReviewPage />} />
          <Route path="/testimonios" element={<TestimonialsPage />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/models" element={<ModelsPage />} />
              <Route path="/batches" element={<BatchTabsPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/orders/:id" element={<OrderInfoPage />} />
              <Route path="/financial" element={<FinancialResumePage />} />
              <Route path="/reviews" element={<ReviewsPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/impex" element={<ImpexPage />} />
              <Route path="/ebay" element={<EbayPage />} />
              <Route path="/oem" element={<OemCatalogPage />} />
              <Route path="/resale-pricing" element={<ResalePricingPage />} />
              <Route path="/ai" element={<AiCompatibilityPage />} />
              <Route path="/impex-cotizaciones" element={<ImpexQuotesPage />} />
              <Route path="/fichas" element={<ProductMastersPage />} />
              <Route path="/kits" element={<KitsPage />} />
              <Route path="/diagramas" element={<DiagramsPage />} />
              <Route path="/solicitudes" element={<CustomerRequestsPage />} />
              <Route path="/cotizaciones-clientes" element={<CustomerQuotesPage />} />
              <Route path="/analitica" element={<AnalyticsPage />} />
              <Route path="/historial" element={<AuditLogPage />} />
            </Route>
          </Route>

          {/* Redirect root to dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App