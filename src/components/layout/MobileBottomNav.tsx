import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { BookOpen, ClipboardCheck, GraduationCap, Home } from 'lucide-react';
import { SPRING_TAB } from '../ui/MotionPrimitives';

export function MobileBottomNav() {
  const { pathname } = useLocation();

  if (pathname.startsWith('/admin')) {
    return null;
  }

  const tabs = [
    {
      to: '/',
      label: 'Accueil',
      icon: Home,
      active: pathname === '/',
      accent: false,
    },
    {
      to: '/catalogue',
      label: 'Formations',
      icon: BookOpen,
      active:
        pathname.startsWith('/catalogue') || pathname.startsWith('/formations'),
      accent: false,
    },
    {
      to: '/inscrire',
      label: 'S’inscrire',
      icon: ClipboardCheck,
      active: pathname.startsWith('/inscrire'),
      accent: true,
    },
    {
      to: '/enseignant',
      label: 'Enseigner',
      icon: GraduationCap,
      active:
        pathname.startsWith('/enseignant') ||
        pathname.startsWith('/devenir-enseignant'),
      accent: false,
    },
  ];

  return (
    <nav
      aria-label="Navigation mobile"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-white/92 backdrop-blur-xl border-t border-slate-200/80 shadow-[0_-8px_28px_-16px_rgba(15,23,42,0.16)] select-none"
    >
      <div className="grid grid-cols-4 h-14 max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              aria-current={tab.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl min-h-[44px] active:scale-92 transition-transform ${
                tab.active
                  ? tab.accent
                    ? 'text-[#F97316]'
                    : 'text-[#1E3A8A]'
                  : tab.accent
                    ? 'text-orange-600/85 hover:text-[#F97316]'
                    : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {tab.active && (
                <>
                  <motion.span
                    layoutId="mobile-bottom-tab-bar"
                    transition={SPRING_TAB}
                    aria-hidden="true"
                    className={`absolute top-0 left-4 right-4 h-[2.5px] rounded-b-full ${
                      tab.accent ? 'bg-[#F97316]' : 'bg-[#1E3A8A]'
                    }`}
                  />
                  <motion.span
                    layoutId="mobile-bottom-tab-bg"
                    transition={SPRING_TAB}
                    aria-hidden="true"
                    className={`absolute inset-x-1.5 inset-y-1 rounded-xl ${
                      tab.accent ? 'bg-orange-50/90' : 'bg-blue-50/80'
                    }`}
                  />
                </>
              )}
              <Icon
                className="relative z-10 w-[20px] h-[20px] shrink-0"
                strokeWidth={tab.active ? 2.3 : 1.9}
                aria-hidden="true"
              />
              <span
                className={`relative z-10 text-[10.5px] leading-none whitespace-nowrap tracking-tight ${
                  tab.active ? 'font-bold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
