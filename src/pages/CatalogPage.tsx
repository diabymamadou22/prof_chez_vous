import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Clock, Plus, Search, X } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import { useAppStore } from '../store/useAppStore';
import { filterCourses, formatCurrency } from '../utils/businessRules';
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
} from '../components/ui/MotionPrimitives';

type SortOption = 'default' | 'price_asc' | 'price_desc' | 'duration_desc';

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const courses = useAppStore((s) => s.courses);
  const storeCategories = useAppStore((s) => s.categories).filter((c) => c.active);
  const settings = useAppStore((s) => s.settings);
  const draftCourseIds = useAppStore((s) => s.draftCourseIds);
  const toggleDraftCourseId = useAppStore((s) => s.toggleDraftCourseId);

  const [category, setCategory] = useState(searchParams.get('cat') || 'Toutes');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  useEffect(() => {
    const paramCat = searchParams.get('cat');
    const paramQuery = searchParams.get('q');
    if (paramCat !== null) setCategory(paramCat || 'Toutes');
    if (paramQuery !== null) setSearch(paramQuery);
  }, [searchParams]);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchParams.has('q')) {
      const next = new URLSearchParams(searchParams);
      if (value.trim()) {
        next.set('q', value);
      } else {
        next.delete('q');
      }
      setSearchParams(next, { replace: true });
    }
  };

  const handleCategoryChange = (value: string) => {
    setCategory(value);
    if (searchParams.has('cat')) {
      const next = new URLSearchParams(searchParams);
      if (value && value !== 'Toutes') {
        next.set('cat', value);
      } else {
        next.delete('cat');
      }
      setSearchParams(next, { replace: true });
    }
  };

  const categoryOptions = useMemo(() => {
    const names = storeCategories.map((c) => c.name);
    const courseCats = courses.filter((c) => c.active).map((c) => c.category);
    return ['Toutes', ...Array.from(new Set([...names, ...courseCats]))];
  }, [storeCategories, courses]);

  const filtered = useMemo(() => {
    const base = filterCourses(courses, {
      onlyActive: true,
      category,
      search,
    });

    const sorted = [...base];
    switch (sortBy) {
      case 'price_asc':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'price_desc':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'duration_desc':
        sorted.sort((a, b) => b.durationHours - a.durationHours);
        break;
      default:
        break;
    }
    return sorted;
  }, [courses, category, search, sortBy]);

  const hasActiveFilters = Boolean(category !== 'Toutes' || search);

  const resetFilters = () => {
    setCategory('Toutes');
    setSearch('');
    setSortBy('default');
    setSearchParams({});
  };

  return (
    <MotionPage className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
      {/* Header & Compact Filter Toolbar */}
      <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <div className="flex items-baseline gap-2.5">
          <MotionSplitHeading>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A]">
              Catalogue des formations
            </h1>
          </MotionSplitHeading>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            (<MotionCounter value={filtered.length} />)
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              autoComplete="off"
              aria-label="Rechercher une formation par titre ou catégorie"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && search) {
                  e.preventDefault();
                  handleSearchChange('');
                }
              }}
              placeholder="Rechercher par titre ou catégorie..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 py-1.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[40px] transition-shadow focus:shadow-[0_0_0_3px_rgba(30,58,138,0.1)] [&::-webkit-search-cancel-button]:hidden"
            />
            <AnimatePresence>
              {search && (
                <motion.button
                  type="button"
                  aria-label="Effacer la recherche"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => handleSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <select
            aria-label="Filtrer par catégorie"
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800 focus:border-[#1E3A8A] focus:outline-none min-h-[40px]"
          >
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'Toutes' ? 'Toutes catégories' : cat}
              </option>
            ))}
          </select>

          <select
            id="catalog-sort"
            aria-label="Trier les formations"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-800 focus:border-[#1E3A8A] focus:outline-none min-h-[40px]"
          >
            <option value="default">Recommandées</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="duration_desc">Durée la plus longue</option>
          </select>
        </div>
      </div>

      {/* Uniform Grid */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_PRO }}
          className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-3"
        >
          <p className="font-display text-base font-semibold text-slate-900">
            {search.trim()
              ? `Aucune formation trouvée pour « ${search.trim()} »`
              : 'Aucune formation trouvée'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="btn-pro rounded-xl bg-[#1E3A8A] px-4 py-2 text-xs sm:text-sm font-semibold text-white"
            >
              Réinitialiser les filtres
            </button>
          )}
        </motion.div>
      ) : (
        <LayoutGroup>
          <MotionStaggerList
            key={category}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch"
          >
            {filtered.map((course) => (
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
        </LayoutGroup>
      )}
      <CourseSelectionBar />
    </MotionPage>
  );
}
