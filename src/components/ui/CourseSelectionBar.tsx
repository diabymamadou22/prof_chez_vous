import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CheckSquare, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { computeSelectedCoursesSummary, formatCurrency } from '../../utils/businessRules';
import { SPRING_SNAPPY } from './MotionPrimitives';

export function CourseSelectionBar() {
  const courses = useAppStore((s) => s.courses);
  const draftCourseIds = useAppStore((s) => s.draftCourseIds);
  const clearDraftCourseIds = useAppStore((s) => s.clearDraftCourseIds);
  const settings = useAppStore((s) => s.settings);

  const selectedCourses = useMemo(
    () => courses.filter((c) => c.active && draftCourseIds.includes(c.id)),
    [courses, draftCourseIds]
  );

  const summary = useMemo(
    () => computeSelectedCoursesSummary(selectedCourses, settings.homeFee || 0),
    [selectedCourses, settings.homeFee]
  );

  const enrollHref = `/inscrire?courses=${encodeURIComponent(selectedCourses.map((c) => c.id).join(','))}`;

  return (
    <AnimatePresence>
      {selectedCourses.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={SPRING_SNAPPY}
          className="fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom,0px))] md:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-2xl"
        >
          <div className="rounded-2xl border border-[#1E3A8A]/20 bg-[#1E3A8A] text-white px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-xl shadow-blue-950/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <CheckSquare className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold leading-tight truncate">
                  {summary.count} {summary.count > 1 ? 'formations choisies' : 'formation choisie'}
                </p>
                <p className="text-[11px] sm:text-xs text-blue-100 tabular-nums truncate">
                  Total : {formatCurrency(summary.coursesTotal, settings.currency)}
                  {summary.homeFee > 0 ? ` (+ ${formatCurrency(summary.homeFee, settings.currency)} déplacement)` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={clearDraftCourseIds}
                aria-label="Vider la sélection"
                className="p-2 rounded-xl text-blue-200 hover:text-white hover:bg-white/10 transition-colors min-h-[38px] min-w-[38px] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
              <Link
                to={enrollHref}
                className="btn-pro inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] hover:bg-orange-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap min-h-[38px]"
              >
                <span>Continuer ({summary.count})</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
