import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Info, AlertCircle, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { SPRING_SNAPPY } from './MotionPrimitives';

export function ToastContainer() {
  const toasts = useAppStore((s) => s.toasts);
  const removeToast = useAppStore((s) => s.removeToast);

  return (
    <div
      aria-live="polite"
      className="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const styles =
            toast.type === 'success'
              ? 'bg-emerald-950 text-white border-emerald-700'
              : toast.type === 'error'
                ? 'bg-red-950 text-white border-red-700'
                : 'bg-blue-950 text-white border-blue-800';

          const Icon =
            toast.type === 'success'
              ? CheckCircle2
              : toast.type === 'error'
                ? AlertCircle
                : Info;

          return (
            <motion.div
              key={toast.id}
              layout
              role="status"
              initial={{ opacity: 0, x: 42, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 28, scale: 0.92 }}
              transition={SPRING_SNAPPY}
              className={`relative overflow-hidden pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-xl ${styles}`}
            >
              <Icon className="w-5 h-5 shrink-0 mt-0.5 text-orange-400" aria-hidden="true" />
              <p className="text-sm font-medium flex-1 leading-snug">{toast.message}</p>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                aria-label="Fermer la notification"
                className="p-1 rounded-md hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <motion.span
                aria-hidden="true"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: 0 }}
                transition={{ duration: 4.5, ease: 'linear' }}
                className="absolute bottom-0 left-0 right-0 h-[3px] origin-left bg-orange-400/90"
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
