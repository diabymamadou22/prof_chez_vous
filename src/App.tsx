import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useAppStore } from './store/useAppStore';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { Navbar } from './components/layout/Navbar';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { WhatsAppFloat } from './components/layout/WhatsAppFloat';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { ToastContainer } from './components/ui/ToastContainer';
import { EASE_PRO, MotionAmbientBackdrop, MotionScrollRibbon } from './components/ui/MotionPrimitives';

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

  useEffect(() => {
    const cleanup = init();
    return () => cleanup();
  }, [init]);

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
    <div className="relative min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <MotionAmbientBackdrop />
      <Navbar />
      <MotionScrollRibbon />
      <ToastContainer />
      <main
        className={`relative z-10 flex-1 overflow-x-clip ${
          pathname.startsWith('/admin')
            ? 'pb-4'
            : 'pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-10'
        }`}
      >
        <AnimatePresence
          mode="wait"
          onExitComplete={() => {
            window.scrollTo(0, 0);
          }}
        >
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 20, scale: 0.985, filter: 'blur(4px)' }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              filter: 'blur(0px)',
              transition: { duration: 0.32, ease: EASE_PRO },
            }}
            exit={{
              opacity: 0,
              y: -14,
              scale: 0.99,
              filter: 'blur(3px)',
              transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
            }}
            className="will-change-[transform,opacity,filter]"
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
          </motion.div>
        </AnimatePresence>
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
