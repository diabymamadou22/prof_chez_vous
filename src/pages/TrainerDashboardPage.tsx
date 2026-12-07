import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  LogOut,
  MapPin,
  Phone,
  Save,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { EnrollmentStatusLabel } from '../components/ui/StatusLabel';
import { computeTrainerMetrics } from '../utils/businessRules';
import { ContactActions } from '../components/ui/ContactActions';
import {
  EASE_PRO,
  MotionCardItem,
  MotionPage,
  MotionStaggerList,
  SPRING_TAB,
} from '../components/ui/MotionPrimitives';

type TrainerFilterTab = 'toutes' | 'actives' | 'terminees';

export function TrainerDashboardPage() {
  const user = useAppStore((s) => s.user);
  const claimedTrainerId = useAppStore((s) => s.claimedTrainerId);
  const isDemoMode = useAppStore((s) => s.isDemoMode);
  const enrollments = useAppStore((s) => s.enrollments);
  const trainerMarkSessionDone = useAppStore((s) => s.trainerMarkSessionDone);
  const trainerUpdateProgress = useAppStore((s) => s.trainerUpdateProgress);
  const trainerCompleteTraining = useAppStore((s) => s.trainerCompleteTraining);
  const logout = useAppStore((s) => s.logout);

  const [filterTab, setFilterTab] = useState<TrainerFilterTab>('toutes');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState<Record<string, string>>({});
  const [progressDrafts, setProgressDrafts] = useState<Record<string, number>>({});
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});

  const assignedEnrollments = useMemo(() => {
    if (!user) return [];
    if (user.role === 'admin') return enrollments;
    return enrollments.filter(
      (e) =>
        e.trainerUserId === user.uid ||
        e.trainerId === user.uid ||
        (claimedTrainerId && e.trainerId === claimedTrainerId) ||
        e.trainerName === user.displayName
    );
  }, [user, claimedTrainerId, enrollments]);

  const metrics = useMemo(() => computeTrainerMetrics(assignedEnrollments), [assignedEnrollments]);

  const filteredEnrollments = useMemo(() => {
    if (filterTab === 'actives') {
      return assignedEnrollments.filter((e) => e.status !== 'terminee' && e.status !== 'refusee');
    }
    if (filterTab === 'terminees') {
      return assignedEnrollments.filter((e) => e.status === 'terminee');
    }
    return assignedEnrollments;
  }, [assignedEnrollments, filterTab]);

  if (!user || (user.role !== 'formateur' && user.role !== 'admin')) {
    return (
      <MotionPage className="max-w-xl mx-auto px-4 py-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#1E3A8A]">Espace Formateur</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Connectez-vous avec votre compte formateur pour suivre vos élèves et valider vos séances.
        </p>
        <Link
          to="/"
          className="btn-pro mt-4 inline-flex items-center justify-center rounded-xl bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Retour à l’accueil
        </Link>
      </MotionPage>
    );
  }

  const filterOptions: { id: TrainerFilterTab; label: string; count: number }[] = [
    { id: 'toutes', label: 'Toutes', count: assignedEnrollments.length },
    { id: 'actives', label: 'Actives', count: metrics.activeTrainings },
    { id: 'terminees', label: 'Terminées', count: metrics.completedTrainings },
  ];

  return (
    <MotionPage className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 space-y-3.5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#F97316]">
            Espace Formateur à domicile
          </p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A] mt-0.5 truncate">
            Bonjour, {user.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
            {metrics.totalStudents} élève(s) · {metrics.activeTrainings} formation(s) active(s)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {isDemoMode && (
            <span className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 min-h-[38px] inline-flex items-center">
              Aperçu local
            </span>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 min-h-[40px]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards (2x2 Mobile, 4 cols Desktop) */}
      <section aria-label="Indicateurs de performance formateur" className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_PRO }}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              Élèves suivis
            </span>
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tabular-nums leading-none">
              {metrics.totalStudents}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums">
              {assignedEnrollments.length} dossier(s) assigné(s)
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.04, ease: EASE_PRO }}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              Formations actives
            </span>
            <span className="w-8 h-8 rounded-xl bg-orange-50 text-[#F97316] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F97316] tabular-nums leading-none">
              {metrics.activeTrainings}
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500 tabular-nums">
              {metrics.completedTrainings} terminée(s)
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.08, ease: EASE_PRO }}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              Séances validées
            </span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums leading-none">
              {metrics.completedSessions}
              <span className="text-sm font-medium text-slate-400"> / {metrics.totalSessions}</span>
            </p>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-500">
              Séances cumulées
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, delay: 0.12, ease: EASE_PRO }}
          className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm flex flex-col justify-between gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500">
              Progression moy.
            </span>
            <span className="w-8 h-8 rounded-xl bg-indigo-50 text-[#1E3A8A] flex items-center justify-center shrink-0">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </span>
          </div>
          <div>
            <p className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums leading-none">
              {metrics.averageProgress}%
            </p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                className="h-full w-full bg-[#1E3A8A] origin-left"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: Math.max(0, Math.min(1, metrics.averageProgress / 100)) }}
                transition={{ duration: 0.5, ease: EASE_PRO }}
              />
            </div>
          </div>
        </motion.div>
      </section>

      {/* Filter Tabs */}
      {assignedEnrollments.length > 0 && (
        <div
          role="tablist"
          aria-label="Filtrer les formations assignées"
          className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 w-full sm:w-fit"
        >
          {filterOptions.map((opt) => {
            const active = filterTab === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterTab(opt.id)}
                className={`relative flex-1 sm:flex-initial px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                  active ? 'text-[#1E3A8A]' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="trainer-filter-pill"
                    transition={SPRING_TAB}
                    className="absolute inset-0 rounded-lg bg-white shadow-sm"
                  />
                )}
                <span className="relative z-10 tabular-nums">
                  {opt.label} ({opt.count})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Enrollments List */}
      {filteredEnrollments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            {assignedEnrollments.length === 0
              ? 'Aucun élève assigné pour le moment'
              : 'Aucune formation dans cette vue'}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {assignedEnrollments.length === 0
              ? 'L’administration vous assignera bientôt des élèves dans votre secteur géographique.'
              : 'Sélectionnez un autre filtre ci-dessus pour consulter vos dossiers.'}
          </p>
        </div>
      ) : (
        <MotionStaggerList key={filterTab} className="grid grid-cols-1 gap-3.5">
          {filteredEnrollments.map((enr) => {
            const isFinished = enr.status === 'terminee' || enr.status === 'refusee';
            const isBusy = busyId === enr.id;
            const currentProgress = progressDrafts[enr.id] ?? enr.progressPercent;
            const currentNotes = notesDrafts[enr.id] ?? enr.trainerNotes ?? '';
            const currentSessionSummary = sessionNotes[enr.id] ?? '';

            return (
              <MotionCardItem
                key={enr.id}
                hoverLift={false}
                className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <EnrollmentStatusLabel status={enr.status} />
                      <span className="text-xs font-bold text-[#1E3A8A] tabular-nums lg:hidden">
                        {enr.completedSessions}/{enr.totalSessions} séances · {enr.progressPercent}%
                      </span>
                    </div>
                    <h2 className="mt-2 font-display text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      {enr.childName} — {enr.courseTitle}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      Parent : {enr.parentName} ({enr.parentEmail})
                    </p>
                    <div className="mt-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-y-1.5 gap-x-4 text-xs sm:text-sm text-slate-700">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <MapPin className="w-4 h-4 text-[#F97316] shrink-0" aria-hidden="true" />
                        <span className="truncate">{enr.address}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-4 h-4 text-[#1E3A8A] shrink-0" aria-hidden="true" />
                        <span>{enr.preferredSchedule}</span>
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`tel:${enr.phone.replace(/[^+\d]/g, '')}`}
                          className="inline-flex items-center gap-1.5 font-medium text-emerald-700 hover:underline w-fit"
                        >
                          <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{enr.phone}</span>
                        </a>
                        <ContactActions
                          phone={enr.phone}
                          contactName={enr.parentName}
                          defaultMessage={`Bonjour ${enr.parentName}, je suis votre formateur pour ${enr.childName} (${enr.courseTitle}).`}
                          size="xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="hidden lg:block rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-right shrink-0">
                    <p className="text-xs text-slate-500">Séances validées</p>
                    <p className="font-display text-xl font-bold text-[#1E3A8A] tabular-nums">
                      {enr.completedSessions} / {enr.totalSessions}
                    </p>
                    <p className="text-xs font-semibold text-[#F97316] tabular-nums">
                      Progression : {enr.progressPercent}%
                    </p>
                  </div>
                </div>

                {/* Full-width mobile & desktop progress bar */}
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <motion.div
                    className="h-full w-full bg-[#1E3A8A] origin-left"
                    initial={false}
                    animate={{ scaleX: Math.max(0, Math.min(1, enr.progressPercent / 100)) }}
                    transition={{ duration: 0.45, ease: EASE_PRO }}
                  />
                </div>

                {!isFinished ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 pt-2.5 border-t border-slate-100">
                    <div className="space-y-2.5">
                      <label
                        htmlFor={`sess-sum-${enr.id}`}
                        className="block text-xs sm:text-sm font-semibold text-slate-800"
                      >
                        Compte-rendu de la séance du jour
                      </label>
                      <input
                        id={`sess-sum-${enr.id}`}
                        type="text"
                        value={currentSessionSummary}
                        onChange={(e) =>
                          setSessionNotes((prev) => ({ ...prev, [enr.id]: e.target.value }))
                        }
                        placeholder="Ex : Notion acquise, exercices validés."
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[44px]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(enr.id);
                          const ok = await trainerMarkSessionDone(enr.id, currentSessionSummary);
                          setBusyId(null);
                          if (ok) {
                            setSessionNotes((prev) => ({ ...prev, [enr.id]: '' }));
                          }
                        }}
                        className="btn-pro w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>Marquer une séance effectuée</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor={`prog-${enr.id}`}
                          className="text-xs sm:text-sm font-semibold text-slate-800"
                        >
                          Évaluation & progression globale
                        </label>
                        <span className="text-sm font-bold text-[#1E3A8A] tabular-nums">
                          {currentProgress}%
                        </span>
                      </div>
                      <input
                        id={`prog-${enr.id}`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={currentProgress}
                        onChange={(e) =>
                          setProgressDrafts((prev) => ({
                            ...prev,
                            [enr.id]: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-[#F97316]"
                      />
                      <textarea
                        rows={2}
                        aria-label={`Notes pédagogiques pour ${enr.childName}`}
                        value={currentNotes}
                        onChange={(e) =>
                          setNotesDrafts((prev) => ({ ...prev, [enr.id]: e.target.value }))
                        }
                        placeholder="Appréciation pédagogique visible par les parents..."
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
                      />
                      <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(enr.id);
                            await trainerUpdateProgress(enr.id, currentProgress, currentNotes);
                            setBusyId(null);
                          }}
                          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 min-h-[44px]"
                        >
                          <Save className="w-4 h-4" aria-hidden="true" />
                          <span>Enregistrer progression</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyId(enr.id);
                            await trainerCompleteTraining(enr.id, currentNotes);
                            setBusyId(null);
                          }}
                          className="btn-pro w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[44px]"
                        >
                          <Award className="w-4 h-4" aria-hidden="true" />
                          <span>Déclarer terminée (Certificat)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs sm:text-sm text-emerald-800">
                    <span className="inline-flex items-center gap-2 font-semibold">
                      <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Formation clôturée — Certificat {enr.certificateNumber} délivré
                    </span>
                  </div>
                )}
              </MotionCardItem>
            );
          })}
        </MotionStaggerList>
      )}
    </MotionPage>
  );
}
