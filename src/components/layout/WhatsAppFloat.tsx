import { MessageCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAppStore } from '../../store/useAppStore';

export function WhatsAppFloat() {
  const { pathname } = useLocation();
  const whatsappNumber = useAppStore((s) => s.settings.whatsappNumber);

  if (pathname.startsWith('/admin')) {
    return null;
  }

  const cleanNumber = whatsappNumber.replace(/[^0-9]/g, '');
  if (cleanNumber.length < 6) {
    return null;
  }
  const href = `https://wa.me/${cleanNumber}?text=${encodeURIComponent(
    'Bonjour, je souhaite avoir des informations et m’inscrire à une formation.'
  )}`;

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contacter l’équipe sur WhatsApp"
      initial={{ opacity: 0, scale: 0.78, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 22, delay: 0.15 }}
      whileHover={{ scale: 1.07, y: -3 }}
      whileTap={{ scale: 0.93 }}
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] right-3 md:bottom-4 md:right-4 z-30 inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 sm:px-3.5 h-10 sm:h-11 shadow-lg hover:shadow-emerald-600/30 transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
    >
      <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">WhatsApp</span>
    </motion.a>
  );
}
