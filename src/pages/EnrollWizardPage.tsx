import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { childStepSchema, logisticsStepSchema } from '../utils/validation';
import {
  computeSelectedCoursesSummary,
  formatCurrency,
  sortSchoolLevels,
} from '../utils/businessRules';
import {
  EASE_PRO,
  MotionCounter,
  MotionPage,
  MotionSuccessBadge,
  SPRING_SNAPPY,
} from '../components/ui/MotionPrimitives';
import type { z } from 'zod';
import type { Enrollment } from '../types/domain';

type ChildStepValues = z.infer<typeof childStepSchema>;
type LogisticsStepValues = z.infer<typeof logisticsStepSchema>;

const STEPS = [
  { number: 1, label: 'Apprenant' },
  { number: 2, label: 'Formations' },
  { number: 3, label: 'Contact' },
];

export function EnrollWizardPage() {
  const [searchParams] = useSearchParams();

  const allCourses = useAppStore((s) => s.courses);
  const courses = useMemo(() => allCourses.filter((c) => c.active), [allCourses]);
  const allCategories = useAppStore((s) => s.categories);
  const categories = useMemo(() => allCategories.filter((c) => c.active), [allCategories]);
  const allLevels = useAppStore((s) => s.schoolLevels);
  const schoolLevels = useMemo(() => sortSchoolLevels(allLevels, true), [allLevels]);
  const settings = useAppStore((s) => s.settings);
  const user = useAppStore((s) => s.user);
  const draftCourseIds = useAppStore((s) => s.draftCourseIds);
  const clearDraftCourseIds = useAppStore((s) => s.clearDraftCourseIds);
  const createMultiEnrollmentFlow = useAppStore((s) => s.createMultiEnrollmentFlow);

  const paramCourse = searchParams.get('course');
  const paramCourses = searchParams.get('courses');
  const paramLevel = searchParams.get('level');

  const initialLevel =
    (paramLevel && schoolLevels.find((l) => l.name === paramLevel)?.name) ||
    schoolLevels[0]?.name ||
    '5ème';

  const [step, setStep] = useState(1);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>(() => {
    const activeIds = new Set(courses.map((c) => c.id));
    if (paramCourses) {
      const parsed = paramCourses
        .split(',')
        .map((s) => s.trim())
        .filter((id) => activeIds.has(id));
      if (parsed.length > 0) return Array.from(new Set(parsed));
    }
    if (paramCourse && activeIds.has(paramCourse)) {
      return [paramCourse];
    }
    const validDraft = draftCourseIds.filter((id) => activeIds.has(id));
    if (validDraft.length > 0) return validDraft;
    return courses[0] ? [courses[0].id] : [];
  });
  const [courseCatFilter, setCourseCatFilter] = useState<string>('Toutes');
  const [submitting, setSubmitting] = useState(false);
  const [submittedEnrollments, setSubmittedEnrollments] = useState<Enrollment[] | null>(null);
  const [step2Error, setStep2Error] = useState<string>('');
  const seededUrlKeyRef = useRef<string>('');

  const [childData, setChildData] = useState<ChildStepValues>({
    firstName: '',
    lastName: '',
    birthDate: '',
    schoolLevel: initialLevel,
  });

  const childForm = useForm<ChildStepValues>({
    resolver: zodResolver(childStepSchema),
    defaultValues: childData,
  });

  const logisticsForm = useForm<LogisticsStepValues>({
    resolver: zodResolver(logisticsStepSchema),
    defaultValues: {
      address: user?.address || '',
      preferredSchedule: '',
      phone: user?.phone || '',
      email: user?.email || '',
    },
  });

  // Only apply URL selection when URL query params change or courses first hydrate — never lock user toggles
  useEffect(() => {
    if (courses.length === 0) return;
    const activeIds = new Set(courses.map((c) => c.id));
    const urlKey = `${paramCourses || ''}::${paramCourse || ''}`;

    if (urlKey !== '::' && seededUrlKeyRef.current !== urlKey) {
      const fromMulti = (paramCourses || '')
        .split(',')
        .map((s) => s.trim())
        .filter((id) => activeIds.has(id));
      const fromSingle = paramCourse && activeIds.has(paramCourse) ? [paramCourse] : [];
      const combined = Array.from(new Set([...fromMulti, ...fromSingle]));
      if (combined.length > 0) {
        seededUrlKeyRef.current = urlKey;
        setSelectedCourseIds(combined);
        return;
      }
    }

    setSelectedCourseIds((prev) => {
      const cleaned = prev.filter((id) => activeIds.has(id));
      if (cleaned.length > 0) return cleaned.length === prev.length ? prev : cleaned;
      if (seededUrlKeyRef.current === '') {
        const validDraft = draftCourseIds.filter((id) => activeIds.has(id));
        if (validDraft.length > 0) return validDraft;
        return courses[0] ? [courses[0].id] : [];
      }
      return [];
    });
  }, [paramCourse, paramCourses, courses, draftCourseIds]);

  useEffect(() => {
    const matched =
      (paramLevel && schoolLevels.find((l) => l.name === paramLevel)?.name) ||
      (schoolLevels.some((l) => l.name === childForm.getValues('schoolLevel'))
        ? undefined
        : schoolLevels[0]?.name);
    if (matched) {
      childForm.setValue('schoolLevel', matched);
      setChildData((prev) => ({ ...prev, schoolLevel: matched }));
    }
  }, [paramLevel, schoolLevels, childForm]);

  useEffect(() => {
    if (!user || user.role === 'admin') return;
    if (!logisticsForm.getValues('phone') && user.phone) {
      logisticsForm.setValue('phone', user.phone);
    }
    if (!logisticsForm.getValues('address') && user.address) {
      logisticsForm.setValue('address', user.address);
    }
    if (!logisticsForm.getValues('email') && user.email) {
      logisticsForm.setValue('email', user.email);
    }
  }, [user, logisticsForm]);

  const selectedCourses = useMemo(
    () => courses.filter((c) => selectedCourseIds.includes(c.id)),
    [courses, selectedCourseIds]
  );

  const selectionSummary = useMemo(
    () => computeSelectedCoursesSummary(selectedCourses, settings.homeFee || 0),
    [selectedCourses, settings.homeFee]
  );

  const filteredStepCourses = useMemo(() => {
    if (courseCatFilter === 'Toutes') return courses;
    return courses.filter((c) => c.category === courseCatFilter);
  }, [courses, courseCatFilter]);

  const toggleCourseSelection = (courseId: string) => {
    setStep2Error('');
    setSelectedCourseIds((prev) =>
      prev.includes(courseId) ? prev.filter((id) => id !== courseId) : [...prev, courseId]
    );
  };

  const scrollTop = () => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStep1 = (values: ChildStepValues) => {
    setChildData(values);
    setStep(2);
    scrollTop();
  };

  const handleStep2Continue = () => {
    if (selectedCourses.length === 0) {
      setStep2Error('Veuillez choisir au moins une formation pour continuer.');
      return;
    }
    setStep2Error('');
    setStep(3);
    scrollTop();
  };

  const handleSubmitFinal = async (values: LogisticsStepValues) => {
    if (selectedCourses.length === 0) {
      setStep(2);
      setStep2Error('Veuillez choisir au moins une formation.');
      return;
    }
    setSubmitting(true);
    const created = await createMultiEnrollmentFlow({
      firstName: childData.firstName,
      lastName: childData.lastName,
      birthDate: childData.birthDate || '2005-01-01',
      schoolLevel: childData.schoolLevel,
      courses: selectedCourses,
      address: values.address,
      preferredSchedule: values.preferredSchedule,
      phone: values.phone,
      contactEmail: values.email,
      paymentMethod: 'especes',
      asClientLead: user?.role === 'admin',
    });
    setSubmitting(false);
    if (created && created.length > 0) {
      clearDraftCourseIds();
      setSubmittedEnrollments(created);
      scrollTop();
    }
  };

  const cleanWhatsapp = settings.whatsappNumber.replace(/[^0-9]/g, '');

  if (submittedEnrollments && submittedEnrollments.length > 0) {
    const first = submittedEnrollments[0];
    const coursesListText = submittedEnrollments.map((e) => e.courseTitle).join(', ');
    const totalAmount = submittedEnrollments.reduce((acc, e) => acc + e.amount, 0);
    const waText = encodeURIComponent(
      `Bonjour, je viens d'envoyer ma demande d'inscription pour ${first.childName} (${coursesListText}). Mon numéro : ${first.phone}.`
    );

    return (
      <MotionPage className="max-w-2xl mx-auto px-4 sm:px-6 py-5">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm text-center space-y-4">
          <MotionSuccessBadge>
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </MotionSuccessBadge>
          <h1 className="font-display text-2xl font-bold text-[#1E3A8A]">
            {submittedEnrollments.length > 1
              ? `${submittedEnrollments.length} inscriptions envoyées`
              : 'Demande d’inscription envoyée'}
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Merci <strong>{first.childName}</strong>. Notre équipe vous contactera au{' '}
            <strong>{first.phone}</strong>.
          </p>

          <dl className="text-left rounded-xl border border-slate-200 bg-slate-50/60 px-4 divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4">
              <dt className="text-slate-500 shrink-0">
                {submittedEnrollments.length > 1 ? 'Formations choisies' : 'Formation'}
              </dt>
              <dd className="font-semibold text-[#1E3A8A] sm:text-right space-y-1">
                {submittedEnrollments.map((enr) => (
                  <div key={enr.id} className="flex items-center justify-between sm:justify-end gap-2">
                    <span>{enr.courseTitle}</span>
                    {submittedEnrollments.length > 1 && (
                      <span className="text-xs font-medium text-slate-500 tabular-nums">
                        ({formatCurrency(enr.amount, settings.currency)})
                      </span>
                    )}
                  </div>
                ))}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Montant total</dt>
              <dd className="font-bold text-[#1E3A8A] tabular-nums">
                {formatCurrency(totalAmount, settings.currency)}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Niveau</dt>
              <dd className="font-medium text-slate-900">{childData.schoolLevel}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Téléphone</dt>
              <dd className="font-mono font-semibold text-[#1E3A8A]">{first.phone}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Adresse</dt>
              <dd className="font-medium text-slate-900 text-right">{first.address}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Disponibilités</dt>
              <dd className="font-medium text-slate-900 text-right">{first.preferredSchedule}</dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            {cleanWhatsapp.length >= 6 && (
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-pro w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Confirmer sur WhatsApp</span>
              </a>
            )}
            <Link
              to="/catalogue"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 min-h-[44px]"
            >
              Voir les formations
            </Link>
          </div>
        </div>
      </MotionPage>
    );
  }

  return (
    <MotionPage className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
      <div className="mb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A]">
            Inscription aux formations
          </h1>
          <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
            {STEPS.map((s) => (
              <motion.span
                key={s.number}
                animate={{
                  scale: step === s.number ? 1.05 : 1,
                }}
                transition={SPRING_SNAPPY}
                className={
                  step === s.number
                    ? 'text-[#F97316] font-bold'
                    : step > s.number
                      ? 'text-[#1E3A8A] font-semibold'
                      : 'text-slate-400'
                }
              >
                {s.number}. {s.label}
              </motion.span>
            ))}
          </div>
        </div>
        <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
          <motion.div
            className="relative overflow-hidden progress-shimmer h-full w-full bg-gradient-to-r from-[#F97316] to-amber-500 origin-left"
            initial={false}
            animate={{ scaleX: step / 3 }}
            transition={{ type: 'spring', stiffness: 300, damping: 28 }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm overflow-hidden">
        <AnimatePresence mode="wait">
          {/* Step 1: Student Info */}
          {step === 1 && (
            <motion.form
              key="step-1"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: EASE_PRO }}
              onSubmit={childForm.handleSubmit(handleStep1)}
              className="space-y-4"
            >
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                1. Informations de l’apprenant
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="child-firstName" className="block text-sm font-medium text-slate-700 mb-1">
                    Prénom
                  </label>
                  <input
                    id="child-firstName"
                    type="text"
                    {...childForm.register('firstName')}
                    placeholder="Ex : Kofi"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                  />
                  {childForm.formState.errors.firstName && (
                    <p className="mt-1 text-xs text-red-600">
                      {childForm.formState.errors.firstName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="child-lastName" className="block text-sm font-medium text-slate-700 mb-1">
                    Nom de famille
                  </label>
                  <input
                    id="child-lastName"
                    type="text"
                    {...childForm.register('lastName')}
                    placeholder="Ex : Diallo"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                  />
                  {childForm.formState.errors.lastName && (
                    <p className="mt-1 text-xs text-red-600">
                      {childForm.formState.errors.lastName.message}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="child-schoolLevel" className="block text-sm font-medium text-slate-700 mb-1">
                  Classe ou niveau
                </label>
                <select
                  id="child-schoolLevel"
                  {...childForm.register('schoolLevel')}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                >
                  {schoolLevels.map((lvl) => (
                    <option key={lvl.id} value={lvl.name}>
                      {lvl.name}
                    </option>
                  ))}
                </select>
                {childForm.formState.errors.schoolLevel && (
                  <p className="mt-1 text-xs text-red-600">
                    {childForm.formState.errors.schoolLevel.message}
                  </p>
                )}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="btn-pro inline-flex items-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                >
                  <span>Continuer</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.form>
          )}

          {/* Step 2: Single OR Multi Course Selection */}
          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: EASE_PRO }}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                    2. Choisir une ou plusieurs formations
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cochez une seule formation ou combinez plusieurs formations pour {childData.firstName || 'cet apprenant'}.
                  </p>
                </div>

                {selectedCourseIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCourseIds([]);
                      setStep2Error('');
                    }}
                    className="self-start sm:self-auto text-xs font-semibold text-slate-500 hover:text-red-600 transition-colors"
                  >
                    Tout désélectionner ({selectedCourseIds.length})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['Toutes', ...categories.map((c) => c.name)].map((catName) => (
                  <motion.button
                    key={catName}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => setCourseCatFilter(catName)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      courseCatFilter === catName
                        ? 'bg-[#1E3A8A] text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {catName}
                  </motion.button>
                ))}
              </div>

              {filteredStepCourses.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 text-center space-y-2">
                  <p className="text-sm text-slate-600">
                    Aucune formation disponible dans cette catégorie.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCourseCatFilter('Toutes')}
                    className="rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Afficher toutes les formations
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5">
                  {filteredStepCourses.map((course) => {
                    const isSelected = selectedCourseIds.includes(course.id);
                    return (
                      <motion.button
                        key={course.id}
                        type="button"
                        aria-pressed={isSelected}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.985 }}
                        transition={SPRING_SNAPPY}
                        onClick={() => toggleCourseSelection(course.id)}
                        className={`w-full text-left rounded-xl border p-3.5 transition-colors flex items-center justify-between gap-3 ${
                          isSelected
                            ? 'border-[#1E3A8A] bg-blue-50/60 shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            aria-hidden="true"
                            className={`mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? 'bg-[#1E3A8A] border-[#1E3A8A] text-white'
                                : 'border-slate-300 bg-white text-transparent'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F97316]">
                              {course.category} · {course.ageRange}
                            </p>
                            <p className="font-display text-sm sm:text-base font-bold text-slate-900 mt-0.5 truncate">
                              {course.title}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                              {course.durationHours}h · {course.sessionsCount} séances
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-display text-sm sm:text-base font-bold text-[#1E3A8A] tabular-nums">
                            <MotionCounter
                              value={course.price}
                              formatter={(v) => formatCurrency(v, settings.currency)}
                            />
                          </p>
                          <span
                            className={`mt-0.5 inline-block text-[11px] font-semibold ${
                              isSelected ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {isSelected ? 'Sélectionnée' : 'Cliquer pour choisir'}
                          </span>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {selectedCourses.length > 0 && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[#1E3A8A]">
                      {selectionSummary.count}{' '}
                      {selectionSummary.count > 1 ? 'formations sélectionnées' : 'formation sélectionnée'}
                    </span>
                    <span className="font-display text-sm sm:text-base font-bold text-[#1E3A8A] tabular-nums">
                      Total : {formatCurrency(selectionSummary.grandTotal, settings.currency)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {selectedCourses.map((c) => c.title).join(' + ')} ·{' '}
                    <span className="tabular-nums">
                      {selectionSummary.totalHours}h · {selectionSummary.totalSessions} séances
                    </span>
                    {selectionSummary.homeFee > 0 && (
                      <span>
                        {' '}
                        (dont {formatCurrency(selectionSummary.homeFee, settings.currency)} frais à domicile)
                      </span>
                    )}
                  </p>
                </div>
              )}

              {step2Error && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {step2Error}
                </p>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    scrollTop();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Précédent</span>
                </button>
                <button
                  type="button"
                  onClick={handleStep2Continue}
                  className="btn-pro inline-flex items-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                >
                  <span>
                    Continuer{selectedCourses.length > 1 ? ` (${selectedCourses.length})` : ''}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )}

          {/* Step 3: Contact Details & Submit */}
          {step === 3 && (
            <motion.form
              key="step-3"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -18 }}
              transition={{ duration: 0.22, ease: EASE_PRO }}
              onSubmit={logisticsForm.handleSubmit(handleSubmitFinal)}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2.5 border-b border-slate-100">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  3. Vos coordonnées
                </h2>
                <p className="text-xs font-semibold text-[#1E3A8A] tabular-nums">
                  {selectedCourses.length === 1
                    ? `${selectedCourses[0].title} · ${formatCurrency(selectionSummary.grandTotal, settings.currency)}`
                    : `${selectedCourses.length} formations · ${formatCurrency(selectionSummary.grandTotal, settings.currency)}`}
                </p>
              </div>

              {selectedCourses.length > 1 && (
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Formations : </span>
                  {selectedCourses.map((c) => c.title).join(', ')}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="wiz-phone" className="block text-sm font-medium text-slate-700 mb-1">
                    Téléphone / WhatsApp <span className="text-red-600">* (obligatoire)</span>
                  </label>
                  <input
                    id="wiz-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    {...logisticsForm.register('phone')}
                    placeholder="+223 70 00 00 00"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                  />
                  {logisticsForm.formState.errors.phone && (
                    <p className="mt-1 text-xs text-red-600">
                      {logisticsForm.formState.errors.phone.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="wiz-email" className="block text-sm font-medium text-slate-700 mb-1">
                    Email <span className="text-xs text-slate-400">(optionnel)</span>
                  </label>
                  <input
                    id="wiz-email"
                    type="email"
                    {...logisticsForm.register('email')}
                    placeholder="nom@exemple.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                  />
                  {logisticsForm.formState.errors.email && (
                    <p className="mt-1 text-xs text-red-600">
                      {logisticsForm.formState.errors.email.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="wiz-address" className="block text-sm font-medium text-slate-700 mb-1">
                    Adresse ou Quartier
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      id="wiz-address"
                      type="text"
                      {...logisticsForm.register('address')}
                      placeholder="Ex : ACI 2000, Badalabougou"
                      className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                    />
                  </div>
                  {logisticsForm.formState.errors.address && (
                    <p className="mt-1 text-xs text-red-600">
                      {logisticsForm.formState.errors.address.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="wiz-schedule" className="block text-sm font-medium text-slate-700 mb-1">
                    Horaires souhaités
                  </label>
                  <input
                    id="wiz-schedule"
                    type="text"
                    {...logisticsForm.register('preferredSchedule')}
                    placeholder="Ex : Mercredi 15h et Samedi matin"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
                  />
                  {logisticsForm.formState.errors.preferredSchedule && (
                    <p className="mt-1 text-xs text-red-600">
                      {logisticsForm.formState.errors.preferredSchedule.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setStep(2);
                    scrollTop();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px]"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Précédent</span>
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-pro inline-flex items-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 disabled:opacity-60 px-6 py-2.5 text-sm font-semibold text-white shadow-sm min-h-[44px]"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Envoi...'
                      : selectedCourses.length > 1
                        ? `Envoyer (${selectedCourses.length} formations)`
                        : 'Envoyer la demande'}
                  </span>
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </MotionPage>
  );
}
