import { Link, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Clock, Plus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { formatCurrency } from '../utils/businessRules';
import { SafeImage } from '../components/ui/SafeImage';
import { CourseSelectionBar } from '../components/ui/CourseSelectionBar';
import { EASE_PRO, MotionCounter, MotionPage, MotionSplitHeading } from '../components/ui/MotionPrimitives';

export function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const courses = useAppStore((s) => s.courses);
  const settings = useAppStore((s) => s.settings);
  const draftCourseIds = useAppStore((s) => s.draftCourseIds);
  const toggleDraftCourseId = useAppStore((s) => s.toggleDraftCourseId);

  const course = courses.find((c) => c.id === id);
  const isDraftSelected = course ? draftCourseIds.includes(course.id) : false;

  if (!course) {
    return (
      <MotionPage className="max-w-2xl mx-auto px-4 py-8 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Formation introuvable</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Cette formation n’est plus disponible dans notre catalogue.
        </p>
        <Link
          to="/catalogue"
          className="btn-pro mt-4 inline-flex items-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Retour aux formations</span>
        </Link>
      </MotionPage>
    );
  }

  const programSteps = course.program.length > 0 ? course.program : course.objectives;

  return (
    <MotionPage className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-5 space-y-3">
      <Link
        to="/catalogue"
        className="group inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#1E3A8A] transition-colors min-h-[36px]"
      >
        <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
        <span>Retour aux formations</span>
      </Link>

      <motion.article
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE_PRO }}
        className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Course Essentials */}
        <div className="lg:col-span-7 p-4 sm:p-6 space-y-3.5 order-2 lg:order-1">
          <div>
            <p className="text-xs font-semibold text-[#F97316]">
              {course.category} · {course.ageRange}
            </p>
            <MotionSplitHeading>
              <h1 className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#1E3A8A] leading-tight">
                {course.title}
              </h1>
            </MotionSplitHeading>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {course.description || course.shortDescription}
          </p>

          {programSteps.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                Au programme
              </h2>
              <ul className="space-y-1.5">
                {programSteps.map((step, index) => (
                  <motion.li
                    key={step}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.08 + index * 0.055, ease: EASE_PRO }}
                    className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 leading-snug"
                  >
                    <span className="font-mono text-xs font-bold text-[#F97316] tabular-nums mt-0.5 shrink-0">
                      0{index + 1}
                    </span>
                    <span>{step}</span>
                  </motion.li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Media, Price & Direct Enrollment CTA */}
        <aside className="lg:col-span-5 bg-slate-50/70 border-b lg:border-b-0 lg:border-l border-slate-200 flex flex-col order-1 lg:order-2">
          <div className="group card-img-gleam aspect-[16/9] max-h-52 sm:max-h-56 lg:max-h-none bg-slate-100 border-b border-slate-200 overflow-hidden">
            <motion.div
              initial={{ scale: 1.07 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.65, ease: EASE_PRO }}
              className="w-full h-full"
            >
              <SafeImage
                src={course.imageUrl}
                alt={course.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                fallbackTitle={course.title}
              />
            </motion.div>
          </div>

          <div className="p-4 sm:p-6 space-y-3 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <p className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tabular-nums leading-none">
                <MotionCounter
                  value={course.price}
                  formatter={(v) => formatCurrency(v, settings.currency)}
                />
              </p>
              <p className="text-xs sm:text-sm text-slate-600 inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
                <span>
                  {course.durationHours}h · {course.sessionsCount} séances · {course.level}
                </span>
              </p>
            </div>

            <div className="space-y-2">
              <Link
                to={
                  draftCourseIds.length > 0
                    ? `/inscrire?courses=${encodeURIComponent(
                        Array.from(new Set([...draftCourseIds, course.id])).join(',')
                      )}`
                    : `/inscrire?course=${course.id}`
                }
                className="group btn-pro w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-4 py-3 text-sm font-semibold text-white min-h-[44px]"
              >
                <span>S’inscrire</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => toggleDraftCourseId(course.id)}
                aria-pressed={isDraftSelected}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors min-h-[42px] ${
                  isDraftSelected
                    ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
                }`}
              >
                {isDraftSelected ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Ajoutée à ma sélection ({draftCourseIds.length})</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Ajouter pour inscription groupée</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </aside>
      </motion.article>
      <CourseSelectionBar />
    </MotionPage>
  );
}
