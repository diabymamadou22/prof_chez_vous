import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, GraduationCap, Shield } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { PWAInstallButton } from './PWAInstallButton';
import { SPRING_TAB } from '../ui/MotionPrimitives';

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const settings = useAppStore((s) => s.settings);
  const brandClicksRef = useRef(0);
  const lastBrandClickRef = useRef(0);

  useEffect(() => {
    const mainEl = document.getElementById('app-main-scroll');
    const onScroll = () => {
      const mainY = mainEl ? mainEl.scrollTop : 0;
      setScrolled(window.scrollY > 10 || mainY > 10);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    mainEl?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      mainEl?.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleBrandClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const now = Date.now();
    if (now - lastBrandClickRef.current > 2000) {
      brandClicksRef.current = 1;
    } else {
      brandClicksRef.current += 1;
    }
    lastBrandClickRef.current = now;
    if (brandClicksRef.current >= 5) {
      e.preventDefault();
      brandClicksRef.current = 0;
      navigate('/admin');
    }
  };

  // Strictly 2 navigation tabs for desktop users: Accueil & Formations
  const navLinks = [
    { to: '/', label: 'Accueil' },
    { to: '/catalogue', label: 'Formations' },
  ];

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith('/catalogue') || location.pathname.startsWith('/formations');
  };

  const showMobileBack =
    location.pathname.startsWith('/formations/') ||
    location.pathname.startsWith('/verifier/');

  return (
    <header
      className={`max-md:static max-md:shrink-0 md:sticky md:top-0 z-40 pt-safe bg-white/95 backdrop-blur-xl border-b transition-shadow duration-300 select-none ${
        scrolled
          ? 'border-slate-200 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.18)]'
          : 'border-slate-200/80'
      }`}
    >
      <div className="max-w-7xl mx-auto h-13 sm:h-14 px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-6">
        {/* Left: Native mobile back button on detail routes + Brand wordmark */}
        <div className="flex items-center gap-1.5 min-w-0">
          {showMobileBack && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Retour"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 -ml-1.5 rounded-xl text-[#1E3A8A] hover:bg-slate-100 active:scale-92 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          <Link
            to="/"
            onClick={handleBrandClick}
            className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-bold tracking-tight text-[#1E3A8A] min-w-0 truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
          >
            <motion.span
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              className="inline-flex items-center gap-2 min-w-0"
            >
              {settings.logoUrl && (
                <img
                  src={settings.logoUrl}
                  alt=""
                  className="w-7 h-7 rounded-lg object-contain shrink-0"
                />
              )}
              <span className="truncate">{settings.siteName}</span>
            </motion.span>
          </Link>
        </div>

        {/* Center (Desktop & Tablet): 2 primary navigation links */}
        <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-8 h-full">
          {navLinks.map((link) => {
            const active = isActive(link.to);
            return (
              <Link
                key={link.label}
                to={link.to}
                className={`relative h-full inline-flex items-center text-sm font-semibold whitespace-nowrap shrink-0 transition-colors hover:text-[#1E3A8A] ${
                  active ? 'text-[#1E3A8A]' : 'text-slate-600'
                }`}
              >
                <span>{link.label}</span>
                {active && (
                  <motion.span
                    layoutId="navbar-active-bar"
                    transition={SPRING_TAB}
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#F97316]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right: Global actions (mobile shows compact install + role shortcut; desktop keeps full CTAs) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="md:hidden flex items-center gap-1.5">
            <PWAInstallButton variant="compact" />
          </div>

          <Link
            to="/enseignant"
            className={`hidden md:inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              location.pathname.startsWith('/enseignant') ||
              location.pathname.startsWith('/devenir-enseignant')
                ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
            <span>Devenir enseignant</span>
          </Link>

          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[38px] sm:min-h-[40px] ${
                location.pathname.startsWith('/admin')
                  ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                  : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1E3A8A]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Espace Admin</span>
              <span className="sm:hidden">Admin</span>
            </Link>
          )}
          {user?.role === 'formateur' && (
            <Link
              to="/formateur"
              className="hidden sm:inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Formateur
            </Link>
          )}
          {user?.role === 'parent' && (
            <Link
              to="/parent"
              className="hidden sm:inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Mon espace
            </Link>
          )}

          <div className="hidden lg:block">
            <PWAInstallButton variant="compact" />
          </div>

          <Link
            to="/inscrire"
            className="btn-pro hidden md:inline-flex items-center justify-center rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-600 whitespace-nowrap shrink-0 min-h-[40px]"
          >
            S’inscrire
          </Link>
        </div>
      </div>
    </header>
  );
}
