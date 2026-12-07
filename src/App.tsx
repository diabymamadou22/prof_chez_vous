import { useEffect, useRef } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { useAppStore } from './store/useAppStore';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { Navbar } from './components/layout/Navbar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { WhatsAppFloat } from './components/layout/WhatsAppFloat';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { ToastContainer } from './components/ui/ToastContainer';
import { MotionAmbientBackdrop, MotionScrollRibbon } from './components/ui/MotionPrimitives';

import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { EnrollWizardPage } from './pages/EnrollWizardPage';
import { TeacherApplyPage } from './pages/TeacherApplyPage';
import { ParentDashboardPage } from './pages/ParentDashboardPage';
import { TrainerDashboardPage } from './pages/TrainerDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';

function AppRoutes() {
  const init = useAppStore((s) => s.init);
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const cleanup = init();
    return () => cleanup();
  }, [init]);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        navigate('/admin');
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [navigate]);

  return (
    <div className="relative flex flex-col bg-[#F8FAFC] text-slate-900 max-md:fixed max-md:inset-0 max-md:h-[100dvh] max-md:w-full max-md:overflow-hidden md:min-h-screen">
      <MotionAmbientBackdrop />
      <Navbar />
      <MotionScrollRibbon />
      <ToastContainer />
      <main
        ref={mainRef}
        id="app-main-scroll"
        className={`relative z-10 flex-1 overflow-x-hidden max-md:overflow-y-auto max-md:overscroll-y-contain max-md:[-webkit-overflow-scrolling:touch] max-md:[touch-action:pan-y] md:overflow-x-clip ${
          pathname.startsWith('/admin')
            ? 'pb-6'
            : 'pb-20 md:pb-10'
        }`}
      >
        <Routes location={location}>
          <Route path="/" element={<HomePage />} />
          <Route path="/catalogue" element={<CatalogPage />} />
          <Route path="/formations/:id" element={<CourseDetailPage />} />
          <Route path="/connexion" element={<Navigate to="/" replace />} />
          <Route path="/inscrire" element={<EnrollWizardPage />} />
          <Route path="/enseignant" element={<TeacherApplyPage />} />
          <Route path="/devenir-enseignant" element={<TeacherApplyPage />} />
          <Route path="/parent" element={<ParentDashboardPage />} />
          <Route path="/formateur" element={<TrainerDashboardPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/verifier" element={<VerifyCertificatePage />} />
          <Route path="/verifier/:numero" element={<VerifyCertificatePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <WhatsAppFloat />
      <OfflineIndicator />
      <MobileBottomNav />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
