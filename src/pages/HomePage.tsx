import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Clock, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useAppStore } from '../store/useAppStore';
import { formatCurrency } from '../utils/businessRules';
import { SafeImage } from '../components/ui/SafeImage';
import { CourseSelectionBar } from '../components/ui/CourseSelectionBar';
import {
  EASE_PRO,
  MotionCardItem,
  MotionCounter,
  MotionPage,
  MotionSplitHeading,
  MotionStaggerList,
  SPRING_SNAPPY,
  SPRING_TAB,
} from '../components/ui/MotionPrimitives';

export function HomePage() {
  const courses = useAppStore((s) => s.courses).filter((c) => c.active);
  const storeCategories = useAppStore((s) => s.categories).filter((c) => c.active);
  const settings = useAppStore((s) => s.settings);
  const draftCourseIds = useAppStore((s) => s.draftCourseIds);
  const toggleDraftCourseId = useAppStore((s) => s.toggleDraftCourseId);

  const [activeTab, setActiveTab] = useState<string>('Toutes');

  const categoryTabs = useMemo(() => {
    const names = storeCategories.map((c) => c.name);
    const courseCats = courses.map((c) => c.category);
    return ['Toutes', ...Array.from(new Set([...names, ...courseCats]))];
  }, [storeCategories, courses]);

  useEffect(() => {
    if (!categoryTabs.includes(activeTab)) {
      setActiveTab('Toutes');
    }
  }, [categoryTabs, activeTab]);

  const displayedCourses = useMemo(() => {
    const byCategory =
      activeTab === 'Toutes' ? courses : courses.filter((c) => c.category === activeTab);
    return byCategory.slice(0, 6);
  }, [courses, activeTab]);

  return (
    <MotionPage className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
      {/* Unified Header & Category Tabs */}
      <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-200/80 pb-3">
        <MotionSplitHeading>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A] leading-tight">
            Nos formations
          </h1>
        </MotionSplitHeading>
        <motion.span
          aria-hidden="true"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.65, ease: EASE_PRO, delay: 0.1 }}
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-28 origin-left bg-gradient-to-r from-[#1E3A8A] via-[#F97316] to-transparent rounded-full"
        />

        <div
          role="tablist"
          aria-label="Filtrer les formations"
          className="flex items-center gap-5 overflow-x-auto no-scrollbar snap-x"
        >
          {categoryTabs.map((cat) => {
            const active = activeTab === cat;
            return (
              <motion.button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={() => setActiveTab(cat)}
                className={`relative snap-start min-h-[40px] inline-flex items-center pb-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#1E3A8A]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{cat}</span>
                {active && (
                  <motion.span
                    layoutId="home-category-underline"
                    transition={SPRING_TAB}
                    className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[#F97316]"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Uniform Course Grid */}
      {displayedCourses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Aucune formation active dans cette catégorie.
        </div>
      ) : (
        <MotionStaggerList
          key={activeTab}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch"
        >
          {displayedCourses.map((course) => (
            <MotionCardItem
              key={course.id}
              className="card-pro group rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col"
            >
              <Link
                to={`/formations/${course.id}`}
                className="card-img-gleam relative block aspect-[16/9] overflow-hidden bg-slate-100"
              >
                <SafeImage
                  src={course.imageUrl}
                  alt={course.title}
                  className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
                  fallbackTitle={course.title}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1E3A8A]/35 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/95 text-[#1E3A8A] shadow-md opacity-0 translate-y-2 scale-90 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 transition-all duration-300 ease-out"
                >
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>

              <div className="p-4 flex flex-col flex-1">
                <p className="text-xs text-slate-500 truncate">
                  <span className="font-semibold text-[#F97316]">{course.category}</span>
                  {' · '}
                  <span>{course.ageRange}</span>
                </p>

                <Link
                  to={`/formations/${course.id}`}
                  className="mt-1 inline-flex items-start justify-between gap-2 group/title"
                >
                  <h2 className="font-display text-base font-bold text-slate-900 leading-snug line-clamp-1 group-hover/title:text-[#1E3A8A] transition-colors">
                    {course.title}
                  </h2>
                  <ArrowRight
                    className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 opacity-0 -translate-x-1 group-hover/title:opacity-100 group-hover/title:translate-x-0 group-hover/title:text-[#1E3A8A] transition-all duration-200"
                    aria-hidden="true"
                  />
                </Link>

                <p className="mt-1 text-xs text-slate-600 line-clamp-2 flex-1 leading-relaxed">
                  {course.shortDescription}
                </p>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-display text-base font-bold text-[#1E3A8A] tabular-nums">
                      <MotionCounter
                        value={course.price}
                        formatter={(v) => formatCurrency(v, settings.currency)}
                      />
                    </p>
                    <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {course.durationHours}h · {course.sessionsCount} séances
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => toggleDraftCourseId(course.id)}
                      aria-pressed={draftCourseIds.includes(course.id)}
                      aria-label={
                        draftCourseIds.includes(course.id)
                          ? `Retirer ${course.title} de la sélection`
                          : `Ajouter ${course.title} à la sélection`
                      }
                      title={
                        draftCourseIds.includes(course.id)
                          ? 'Retirer de la sélection'
                          : 'Sélectionner plusieurs formations'
                      }
                      className={`inline-flex items-center justify-center rounded-xl border w-9 h-9 transition-colors ${
                        draftCourseIds.includes(course.id)
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-[#1E3A8A] hover:text-[#1E3A8A]'
                      }`}
                    >
                      {draftCourseIds.includes(course.id) ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      )}
                    </motion.button>
                    <Link
                      to={
                        draftCourseIds.length > 0
                          ? `/inscrire?courses=${encodeURIComponent(
                              Array.from(new Set([...draftCourseIds, course.id])).join(',')
                            )}`
                          : `/inscrire?course=${course.id}`
                      }
                      className="btn-pro rounded-xl bg-[#F97316] hover:bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    >
                      S’inscrire
                    </Link>
                  </div>
                </div>
              </div>
            </MotionCardItem>
          ))}
        </MotionStaggerList>
      )}

      {courses.length > 6 && (
        <div className="flex justify-end pt-1">
          <Link
            to="/catalogue"
            className="group/all inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1E3A8A] hover:text-[#F97316] transition-colors"
          >
            <span>Voir tout le catalogue</span>
            <ArrowRight
              className="w-4 h-4 transition-transform duration-200 group-hover/all:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>
      )}
      <CourseSelectionBar />
    </MotionPage>
  );
}
