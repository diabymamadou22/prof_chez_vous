import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BookOpen,
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderTree,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { COURSE_IMAGE_PRESETS } from '../data/seedData';
import {
  buildEnrollmentsCsv,
  buildRegisteredDirectory,
  computeAdminMetrics,
  deriveShortDescription,
  filterAndSortEnrollments,
  formatCurrency,
  getPaymentMethodLabel,
  inferCourseAgeBounds,
  sortFaqs,
  sortSchoolLevels,
  type RegisteredPersonSummary,
} from '../utils/businessRules';
import { EnrollmentStatusLabel, PaymentStatusLabel } from '../components/ui/StatusLabel';
import { SafeImage } from '../components/ui/SafeImage';
import { ContactActions } from '../components/ui/ContactActions';
import { ImageDropImporter } from '../components/ui/ImageDropImporter';
import { generateCertificatePdf } from '../utils/pdfCertificate';
import {
  MotionCounter,
  MotionModal,
  MotionPage,
} from '../components/ui/MotionPrimitives';
import type {
  AppUser,
  Category,
  CertificateRecord,
  ChildProfile,
  Course,
  CourseLevel,
  Enrollment,
  EnrollmentStatus,
  FaqItem,
  PaymentMethod,
  PaymentStatus,
  SchoolLevel,
  SessionStatus,
  TeacherApplication,
  TeacherApplicationStatus,
  Trainer,
  TrainingSession,
  UserRole,
} from '../types/domain';

type AdminTab =
  | 'overview'
  | 'enrollments'
  | 'courses'
  | 'trainers'
  | 'certificates'
  | 'faq'
  | 'settings';

const CHART_COLORS = ['#1E3A8A', '#F97316', '#059669', '#6366F1', '#DC2626'];

const ROLE_LABELS: Record<UserRole, string> = {
  parent: 'Parent',
  formateur: 'Formateur',
  admin: 'Administrateur',
};

export function AdminDashboardPage() {
  const user = useAppStore((s) => s.user);
  const isLiveFirebase = useAppStore((s) => s.isLiveFirebase);
  const registeredUsers = useAppStore((s) => s.registeredUsers);
  const children = useAppStore((s) => s.children);
  const categories = useAppStore((s) => s.categories);
  const schoolLevels = useAppStore((s) => s.schoolLevels);
  const enrollments = useAppStore((s) => s.enrollments);
  const sessions = useAppStore((s) => s.sessions);
  const teacherApplications = useAppStore((s) => s.teacherApplications);
  const courses = useAppStore((s) => s.courses);
  const trainers = useAppStore((s) => s.trainers);
  const certificates = useAppStore((s) => s.certificates);
  const faqs = useAppStore((s) => s.faqs);
  const settings = useAppStore((s) => s.settings);

  const loginWithEmail = useAppStore((s) => s.loginWithEmail);
  const loginWithGoogle = useAppStore((s) => s.loginWithGoogle);
  const adminUpdateEnrollment = useAppStore((s) => s.adminUpdateEnrollment);
  const adminEditEnrollment = useAppStore((s) => s.adminEditEnrollment);
  const adminDeleteEnrollment = useAppStore((s) => s.adminDeleteEnrollment);
  const adminUpdateSession = useAppStore((s) => s.adminUpdateSession);
  const adminDeleteSession = useAppStore((s) => s.adminDeleteSession);
  const adminAcceptTeacherApplication = useAppStore((s) => s.adminAcceptTeacherApplication);
  const adminRejectTeacherApplication = useAppStore((s) => s.adminRejectTeacherApplication);
  const adminUpdateTeacherApplication = useAppStore((s) => s.adminUpdateTeacherApplication);
  const adminDeleteTeacherApplication = useAppStore((s) => s.adminDeleteTeacherApplication);
  const adminGenerateCertificate = useAppStore((s) => s.adminGenerateCertificate);
  const adminUpdateCertificate = useAppStore((s) => s.adminUpdateCertificate);
  const adminDeleteCertificate = useAppStore((s) => s.adminDeleteCertificate);
  const adminSaveCourse = useAppStore((s) => s.adminSaveCourse);
  const adminDeleteCourse = useAppStore((s) => s.adminDeleteCourse);
  const adminSaveCategory = useAppStore((s) => s.adminSaveCategory);
  const adminDeleteCategory = useAppStore((s) => s.adminDeleteCategory);
  const adminSaveSchoolLevel = useAppStore((s) => s.adminSaveSchoolLevel);
  const adminDeleteSchoolLevel = useAppStore((s) => s.adminDeleteSchoolLevel);
  const adminUpdateUser = useAppStore((s) => s.adminUpdateUser);
  const adminDeleteUser = useAppStore((s) => s.adminDeleteUser);
  const adminUpdateChild = useAppStore((s) => s.adminUpdateChild);
  const adminDeleteChild = useAppStore((s) => s.adminDeleteChild);
  const adminSaveTrainer = useAppStore((s) => s.adminSaveTrainer);
  const adminToggleTrainerActive = useAppStore((s) => s.adminToggleTrainerActive);
  const adminDeleteTrainer = useAppStore((s) => s.adminDeleteTrainer);
  const adminSaveFaq = useAppStore((s) => s.adminSaveFaq);
  const adminToggleFaqActive = useAppStore((s) => s.adminToggleFaqActive);
  const adminDeleteFaq = useAppStore((s) => s.adminDeleteFaq);
  const adminSeedDefaultFaqs = useAppStore((s) => s.adminSeedDefaultFaqs);
  const adminSaveSettings = useAppStore((s) => s.adminSaveSettings);
  const adminSeedFirebaseCatalog = useAppStore((s) => s.adminSeedFirebaseCatalog);
  const adminCleanupDemoData = useAppStore((s) => s.adminCleanupDemoData);
  const createMultiEnrollmentFlow = useAppStore((s) => s.createMultiEnrollmentFlow);
  const addToast = useAppStore((s) => s.addToast);
  const logout = useAppStore((s) => s.logout);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [enrollSubTab, setEnrollSubTab] = useState<'dossiers' | 'clients'>('dossiers');
  const [courseSubTab, setCourseSubTab] = useState<'list' | 'taxonomy'>('list');
  const [trainerSubTab, setTrainerSubTab] = useState<'team' | 'apps'>('team');

  // Inline Firebase admin login gate state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showGateCode, setShowGateCode] = useState(false);
  const [gateBusy, setGateBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // Enrollments filters & quick direct enrollment
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<EnrollmentStatus | 'tous'>('tous');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'child_asc'>('date_desc');
  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null);
  const [editingEnrollment, setEditingEnrollment] = useState<Enrollment | null>(null);
  const [editingSession, setEditingSession] = useState<TrainingSession | null>(null);
  const [quickEnrollDraft, setQuickEnrollDraft] = useState<{
    firstName: string;
    lastName: string;
    phone: string;
    schoolLevel: string;
    courseIds: string[];
    address: string;
    preferredSchedule: string;
    contactEmail: string;
  } | null>(null);
  const [quickEnrollSaving, setQuickEnrollSaving] = useState(false);

  // Registered people filters & edit modals
  const [peopleSearch, setPeopleSearch] = useState('');
  const [peopleRoleFilter, setPeopleRoleFilter] = useState<UserRole | 'tous'>('tous');
  const [selectedPerson, setSelectedPerson] = useState<RegisteredPersonSummary | null>(null);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [editingChild, setEditingChild] = useState<ChildProfile | null>(null);

  // Teacher application filters & edit modal
  const [teacherAppFilter, setTeacherAppFilter] = useState<TeacherApplicationStatus | 'tous'>('tous');
  const [editingTeacherApp, setEditingTeacherApp] = useState<TeacherApplication | null>(null);

  // Course modal & 1-click inline quick-add state
  const [editingCourse, setEditingCourse] = useState<Partial<Course> | null>(null);
  const [objectivesText, setObjectivesText] = useState('');
  const [programText, setProgramText] = useState('');
  const [quickCourseTitle, setQuickCourseTitle] = useState('');
  const [quickCourseCategory, setQuickCourseCategory] = useState('');
  const [quickCoursePrice, setQuickCoursePrice] = useState('45000');

  // Category & School level modal + quick inline add states
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [editingLevel, setEditingLevel] = useState<Partial<SchoolLevel> | null>(null);
  const [quickCategoryName, setQuickCategoryName] = useState('');
  const [quickLevelName, setQuickLevelName] = useState('');

  // Trainer modal & 1-click inline quick-add state
  const [newTrainer, setNewTrainer] = useState<Partial<Trainer> | null>(null);
  const [quickTrainerName, setQuickTrainerName] = useState('');
  const [quickTrainerPhone, setQuickTrainerPhone] = useState('');
  const [quickTrainerSpecialty, setQuickTrainerSpecialty] = useState('');
  const [quickTrainerZone, setQuickTrainerZone] = useState('');
  const [editingCertificate, setEditingCertificate] = useState<CertificateRecord | null>(null);

  // FAQ quick-add & edit modal state
  const [quickFaqQuestion, setQuickFaqQuestion] = useState('');
  const [quickFaqAnswer, setQuickFaqAnswer] = useState('');
  const [quickFaqCategory, setQuickFaqCategory] = useState('');
  const [quickFaqSaving, setQuickFaqSaving] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FaqItem | null>(null);

  // Reusable delete confirmation state
  const [confirmDelete, setConfirmDelete] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Settings draft synced with store
  const [settingsDraft, setSettingsDraft] = useState(settings);
  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const metrics = useMemo(() => computeAdminMetrics(enrollments), [enrollments]);
  const filteredEnrollments = useMemo(
    () => filterAndSortEnrollments(enrollments, { search, status: statusFilter, sortBy }),
    [enrollments, search, statusFilter, sortBy]
  );

  const allRegistered = useMemo(
    () => buildRegisteredDirectory(registeredUsers, children, enrollments),
    [registeredUsers, children, enrollments]
  );

  const filteredPeople = useMemo(
    () =>
      buildRegisteredDirectory(registeredUsers, children, enrollments, {
        search: peopleSearch,
        role: peopleRoleFilter,
      }),
    [registeredUsers, children, enrollments, peopleSearch, peopleRoleFilter]
  );

  // Keep selectedPerson & selectedEnrollment fresh after edits/deletes
  const currentSelectedPerson = useMemo(() => {
    if (!selectedPerson) return null;
    return allRegistered.find((p) => p.user.uid === selectedPerson.user.uid) || null;
  }, [selectedPerson, allRegistered]);

  const currentSelectedEnrollment = useMemo(() => {
    if (!selectedEnrollment) return null;
    return enrollments.find((e) => e.id === selectedEnrollment.id) || null;
  }, [selectedEnrollment, enrollments]);

  const sortedLevels = useMemo(() => sortSchoolLevels(schoolLevels, false), [schoolLevels]);
  const sortedFaqs = useMemo(() => sortFaqs(faqs, false), [faqs]);

  const pendingTeacherApps = useMemo(
    () => teacherApplications.filter((a) => a.status === 'en_attente').length,
    [teacherApplications]
  );

  const filteredTeacherApps = useMemo(() => {
    if (teacherAppFilter === 'tous') return teacherApplications;
    return teacherApplications.filter((a) => a.status === teacherAppFilter);
  }, [teacherApplications, teacherAppFilter]);

  if (!user || user.role !== 'admin') {
    return (
      <MotionPage className="max-w-md mx-auto px-4 py-3 sm:py-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#1E3A8A] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A] leading-tight">
              Administration
            </h1>
          </div>
          <div className="mt-3">
            <button
              type="button"
              disabled={googleBusy || gateBusy}
              onClick={async () => {
                setGoogleBusy(true);
                await loginWithGoogle();
                setGoogleBusy(false);
              }}
              className="btn-pro w-full rounded-xl bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-60 py-2.5 px-3 text-sm font-semibold text-white min-h-[42px] flex items-center justify-center gap-2 shadow-sm"
            >
              <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {googleBusy
                  ? 'Connexion Google...'
                  : 'Connexion Google (Temps réel multi-appareils)'}
              </span>
            </button>
          </div>

          <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
            <summary className="cursor-pointer select-none text-xs font-semibold text-slate-600">
              Connexion par e-mail & mot de passe (Firebase)
            </summary>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setGateBusy(true);
                await loginWithEmail(loginEmail.trim(), loginPassword);
                setGateBusy(false);
              }}
              className="space-y-2.5 mt-2.5 pt-2.5 border-t border-slate-200"
            >
              <div>
                <label htmlFor="gate-email" className="block text-xs font-medium text-slate-700 mb-0.5">
                  E-mail administrateur
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="gate-email"
                    required
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@exemple.com"
                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[36px]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="gate-code" className="block text-xs font-medium text-slate-700 mb-0.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    id="gate-code"
                    required
                    type={showGateCode ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-10 py-1.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[36px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGateCode((prev) => !prev)}
                    aria-label={showGateCode ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  >
                    {showGateCode ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <button
                type="submit"
                disabled={gateBusy || googleBusy}
                className="w-full rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-60 py-2 text-sm font-semibold text-slate-800 min-h-[38px]"
              >
                {gateBusy ? 'Connexion...' : 'Se connecter'}
              </button>
            </form>
          </details>
        </div>
      </MotionPage>
    );
  }

  const openCourseModal = (course?: Course) => {
    const defaultCat = categories.find((c) => c.active)?.name || 'Pédagogique';
    const isPro = defaultCat.toLowerCase().includes('professionnel');
    const target: Partial<Course> = course
      ? { ...course }
      : {
          id: `course_${Date.now()}`,
          title: '',
          category: defaultCat,
          ageRange: isPro ? 'Tout public (Pro)' : '5ème - Terminale',
          minAge: isPro ? 15 : 10,
          maxAge: 20,
          level: 'Débutant',
          durationHours: 12,
          sessionsCount: 8,
          price: 55000,
          imageUrl: COURSE_IMAGE_PRESETS[0].url,
          shortDescription: '',
          description: '',
          objectives: ['Maîtriser les bases pratiques à domicile', 'Réaliser un projet complet'],
          program: [
            'Séances 1-2 : Découverte et bases essentielles',
            'Séances 3-5 : Pratique guidée et exercices',
            'Séances 6-8 : Projet final et certification',
          ],
          active: true,
          createdAt: new Date().toISOString(),
        };
    setEditingCourse(target);
    setObjectivesText((target.objectives ?? []).join('\n'));
    setProgramText((target.program ?? []).join('\n'));
  };

  const openQuickEnrollModal = () => {
    const firstLevel = sortedLevels.find((l) => l.active)?.name || '5ème';
    const firstCourse = courses.find((c) => c.active)?.id || courses[0]?.id || '';
    setQuickEnrollDraft({
      firstName: '',
      lastName: '',
      phone: '',
      schoolLevel: firstLevel,
      courseIds: firstCourse ? [firstCourse] : [],
      address: '',
      preferredSchedule: 'Mercredi 15h00 & Samedi 10h00',
      contactEmail: '',
    });
  };

  const pickPresetImageForCategory = (categoryName: string): string => {
    const lower = categoryName.toLowerCase();
    if (lower.includes('professionnel') || lower.includes('info') || lower.includes('web')) {
      return COURSE_IMAGE_PRESETS[3]?.url || COURSE_IMAGE_PRESETS[0].url;
    }
    if (lower.includes('anglais') || lower.includes('langue')) {
      return COURSE_IMAGE_PRESETS[2]?.url || COURSE_IMAGE_PRESETS[0].url;
    }
    if (lower.includes('physique') || lower.includes('science') || lower.includes('chimie')) {
      return COURSE_IMAGE_PRESETS[1]?.url || COURSE_IMAGE_PRESETS[0].url;
    }
    return COURSE_IMAGE_PRESETS[0].url;
  };

  const handleExportCsv = () => {
    const csv = buildEnrollmentsCsv(filteredEnrollments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inscriptions_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Vue d’ensemble', icon: LayoutDashboard },
    { id: 'enrollments', label: `Inscriptions (${enrollments.length})`, icon: FileSpreadsheet },
    { id: 'courses', label: `Formations (${courses.length})`, icon: BookOpen },
    {
      id: 'trainers',
      label: pendingTeacherApps > 0 ? `Formateurs (${pendingTeacherApps}!)` : `Formateurs (${trainers.length})`,
      icon: Users,
    },
    { id: 'certificates', label: `Certificats (${certificates.length})`, icon: Award },
    { id: 'faq', label: `FAQ (${faqs.length})`, icon: HelpCircle },
    { id: 'settings', label: 'Paramètres', icon: Settings },
  ];

  return (
    <MotionPage className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 py-1.5 sm:py-2">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200">
        <h1 className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A] leading-tight">
          Administration · {settings.siteName}
        </h1>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 min-h-[32px]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs (Instant Switch, Zero Delay) */}
      <nav aria-label="Sections administration" className="mt-2 flex overflow-x-auto no-scrollbar gap-1 pb-0.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 min-h-[34px] ${
                active
                  ? 'bg-[#1E3A8A] text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div>
      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-2 space-y-2.5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div className="card-pro rounded-xl border border-slate-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Clients inscrits</p>
              <p className="font-display text-xl font-bold text-[#1E3A8A] tabular-nums leading-tight mt-0.5">
                <MotionCounter value={allRegistered.length} />
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {children.length} élève(s) · {metrics.totalEnrollments} dossier(s)
              </p>
            </div>
            <div className="card-pro rounded-xl border border-slate-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Inscriptions du jour</p>
              <p className="font-display text-xl font-bold text-[#F97316] tabular-nums leading-tight mt-0.5">
                <MotionCounter value={metrics.todayEnrollments} />
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {metrics.pendingCount} en attente
              </p>
            </div>
            <div className="card-pro rounded-xl border border-slate-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Revenus confirmés</p>
              <p className="font-display text-lg font-bold text-emerald-700 tabular-nums leading-tight mt-0.5">
                <MotionCounter
                  value={metrics.confirmedRevenue}
                  formatter={(v) => formatCurrency(v, settings.currency)}
                />
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {metrics.completedCount} certifiée(s)
              </p>
            </div>
            <div className="card-pro rounded-xl border border-slate-200 bg-white p-2.5">
              <p className="text-[11px] font-medium text-slate-500">Formations</p>
              <p className="font-display text-xl font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                <MotionCounter value={courses.length} />
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {categories.filter((c) => c.active).length} catégories ·{' '}
                {schoolLevels.filter((l) => l.active).length} classes
              </p>
            </div>
          </div>

          {pendingTeacherApps > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-amber-800 shrink-0" aria-hidden="true" />
                <p className="text-xs font-medium text-amber-950">
                  <strong className="tabular-nums">{pendingTeacherApps}</strong> demande(s) d’enseignant en attente de validation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('trainers');
                  setTrainerSubTab('apps');
                }}
                className="rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap self-start sm:self-auto min-h-[32px]"
              >
                Voir les demandes
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
              <h2 className="font-display text-sm font-bold text-slate-900 mb-1.5">
                Formations les plus demandées
              </h2>
              <div className="h-44 sm:h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={metrics.topCourses} margin={{ top: 6, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      tickFormatter={(v: string) => (v.length > 18 ? `${v.slice(0, 18)}…` : v)}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                    <Tooltip />
                    <Bar
                      dataKey="inscriptions"
                      name="Inscriptions"
                      fill="#1E3A8A"
                      radius={[6, 6, 0, 0]}
                      isAnimationActive={true}
                      animationDuration={650}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
              <h2 className="font-display text-sm font-bold text-slate-900 mb-1.5">
                Répartition par statut
              </h2>
              <div className="h-44 sm:h-48 w-full">
                {(() => {
                  const activeStatusData = metrics.statusBreakdown.filter((s) => s.value > 0);
                  return (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={activeStatusData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          innerRadius={38}
                          outerRadius={64}
                          paddingAngle={3}
                          isAnimationActive={true}
                          animationDuration={650}
                        >
                          {activeStatusData.map((entry, idx) => (
                            <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" height={24} />
                      </PieChart>
                    </ResponsiveContainer>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ENROLLMENTS + REGISTERED CLIENTS */}
      {tab === 'enrollments' && (
        <div className="mt-2 space-y-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setEnrollSubTab('dossiers')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                enrollSubTab === 'dossiers'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Dossiers ({enrollments.length})
            </button>
            <button
              type="button"
              onClick={() => setEnrollSubTab('clients')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                enrollSubTab === 'clients'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Clients & Élèves ({allRegistered.length})
            </button>
          </div>

          {enrollSubTab === 'dossiers' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-2 flex flex-col lg:flex-row gap-2 items-stretch lg:items-center justify-between">
                <div className="flex flex-1 flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      aria-label="Rechercher un parent, enfant, quartier ou formation"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Rechercher élève, parent, formation, quartier..."
                      className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[36px]"
                    />
                  </div>
                  <select
                    aria-label="Filtrer par statut"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as EnrollmentStatus | 'tous')}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white min-h-[36px]"
                  >
                    <option value="tous">Tous statuts</option>
                    <option value="en_attente">En attente</option>
                    <option value="confirmee">Confirmée</option>
                    <option value="en_cours">En cours</option>
                    <option value="terminee">Terminée</option>
                    <option value="refusee">Refusée</option>
                  </select>
                  <select
                    aria-label="Trier les inscriptions"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'date_desc' | 'date_asc' | 'amount_desc' | 'child_asc'
                      )
                    }
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white min-h-[36px]"
                  >
                    <option value="date_desc">Plus récentes</option>
                    <option value="date_asc">Plus anciennes</option>
                    <option value="amount_desc">Montant décroissant</option>
                    <option value="child_asc">Nom (A-Z)</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={openQuickEnrollModal}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F97316] hover:bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap min-h-[36px]"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap min-h-[36px]"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>CSV</span>
                  </button>
                </div>
              </div>

              {/* Mobile Enrollment Cards */}
              <div className="md:hidden space-y-2">
                {filteredEnrollments.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
                    Aucune inscription trouvée.
                  </div>
                ) : (
                  filteredEnrollments.map((enr) => (
                    <div key={enr.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 text-sm truncate">{enr.childName}</p>
                          <p className="text-xs text-slate-500 truncate">{enr.parentName} · {enr.courseTitle}</p>
                        </div>
                        <span className="font-semibold text-xs text-[#1E3A8A] tabular-nums shrink-0">
                          {formatCurrency(enr.amount, settings.currency)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono text-slate-700">{enr.phone}</span>
                        <ContactActions
                          phone={enr.phone}
                          contactName={enr.parentName}
                          defaultMessage={`Bonjour ${enr.parentName}, concernant l'inscription de ${enr.childName} (${enr.courseTitle}) sur ${settings.siteName}.`}
                          compact
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label={`Changer le statut pour ${enr.childName}`}
                          value={enr.status}
                          onChange={(e) =>
                            void adminUpdateEnrollment(enr.id, {
                              status: e.target.value as EnrollmentStatus,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium"
                        >
                          <option value="en_attente">En attente</option>
                          <option value="confirmee">Confirmée</option>
                          <option value="en_cours">En cours</option>
                          <option value="terminee">Terminée</option>
                          <option value="refusee">Refusée</option>
                        </select>
                        <select
                          aria-label={`Assigner un formateur à ${enr.childName}`}
                          value={enr.trainerId || ''}
                          onChange={(e) =>
                            void adminUpdateEnrollment(enr.id, { trainerId: e.target.value })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium"
                        >
                          <option value="">Non assigné</option>
                          {trainers
                            .filter((t) => t.active)
                            .map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.fullName}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100">
                        <select
                          aria-label={`Statut de paiement pour ${enr.childName}`}
                          value={enr.paymentStatus}
                          onChange={(e) =>
                            void adminUpdateEnrollment(enr.id, {
                              paymentStatus: e.target.value as PaymentStatus,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                        >
                          <option value="en_attente">Paiement: En attente</option>
                          <option value="paye">Paiement: Payé</option>
                          <option value="echoue">Paiement: Échoué</option>
                        </select>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedEnrollment(enr)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Fiche</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Modifier l’inscription de ${enr.childName}`}
                            onClick={() => setEditingEnrollment({ ...enr })}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Supprimer l’inscription de ${enr.childName}`}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Supprimer cette inscription ?',
                                description: `L’inscription de "${enr.childName}" (${enr.courseTitle}) et ses séances associées seront supprimées.`,
                                onConfirm: async () => {
                                  await adminDeleteEnrollment(enr.id);
                                },
                              })
                            }
                            className="rounded-lg border border-red-200 p-1.5 text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Enrollments Table */}
              <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[960px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2 px-3">Apprenant</th>
                      <th className="py-2 px-3">Téléphone & Contact</th>
                      <th className="py-2 px-3">Formation</th>
                      <th className="py-2 px-3">Statut</th>
                      <th className="py-2 px-3">Formateur</th>
                      <th className="py-2 px-3">Paiement</th>
                      <th className="py-2 px-3 text-right">Montant</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredEnrollments.map((enr) => (
                      <tr key={enr.id} className="hover:bg-slate-50/70 align-middle">
                        <td className="py-2 px-3">
                          <p className="font-semibold text-slate-900 text-sm leading-tight">
                            {enr.childName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate max-w-[160px]">
                            {enr.parentName}
                          </p>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span className="font-mono text-xs font-medium text-slate-800">
                              {enr.phone}
                            </span>
                            <ContactActions
                              phone={enr.phone}
                              contactName={enr.parentName}
                              defaultMessage={`Bonjour ${enr.parentName}, concernant l'inscription de ${enr.childName} (${enr.courseTitle}) sur ${settings.siteName}.`}
                              compact
                            />
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <p className="font-medium text-slate-800 max-w-[180px] truncate">
                            {enr.courseTitle}
                          </p>
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            {enr.completedSessions}/{enr.totalSessions} · {enr.progressPercent}%
                          </p>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            aria-label={`Changer le statut pour ${enr.childName}`}
                            value={enr.status}
                            onChange={(e) =>
                              void adminUpdateEnrollment(enr.id, {
                                status: e.target.value as EnrollmentStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                          >
                            <option value="en_attente">En attente</option>
                            <option value="confirmee">Confirmée</option>
                            <option value="en_cours">En cours</option>
                            <option value="terminee">Terminée</option>
                            <option value="refusee">Refusée</option>
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            aria-label={`Assigner un formateur à ${enr.childName}`}
                            value={enr.trainerId || ''}
                            onChange={(e) => {
                              void adminUpdateEnrollment(enr.id, { trainerId: e.target.value });
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium max-w-[180px]"
                          >
                            <option value="">Non assigné</option>
                            {trainers
                              .filter((t) => t.active)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.fullName}
                                </option>
                              ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <select
                            aria-label={`Statut de paiement pour ${enr.childName}`}
                            value={enr.paymentStatus}
                            onChange={(e) =>
                              void adminUpdateEnrollment(enr.id, {
                                paymentStatus: e.target.value as PaymentStatus,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                          >
                            <option value="en_attente">En attente</option>
                            <option value="paye">Payé</option>
                            <option value="echoue">Échoué</option>
                          </select>
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-[#1E3A8A] tabular-nums whitespace-nowrap">
                          {formatCurrency(enr.amount, settings.currency)}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedEnrollment(enr)}
                              aria-label={`Voir la fiche de ${enr.childName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Fiche</span>
                            </button>
                            <button
                              type="button"
                              aria-label={`Modifier l’inscription de ${enr.childName}`}
                              onClick={() => setEditingEnrollment({ ...enr })}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Supprimer l’inscription de ${enr.childName}`}
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Supprimer cette inscription ?',
                                  description: `L’inscription de "${enr.childName}" (${enr.courseTitle}) et ses séances associées seront supprimées.`,
                                  onConfirm: async () => {
                                    await adminDeleteEnrollment(enr.id);
                                  },
                                })
                              }
                              className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {enrollSubTab === 'clients' && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-2 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Rechercher une personne inscrite"
                    value={peopleSearch}
                    onChange={(e) => setPeopleSearch(e.target.value)}
                    placeholder="Rechercher nom, téléphone, email, quartier ou élève..."
                    className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-1.5 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[36px]"
                  />
                </div>
                <select
                  aria-label="Filtrer par rôle"
                  value={peopleRoleFilter}
                  onChange={(e) => setPeopleRoleFilter(e.target.value as UserRole | 'tous')}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm bg-white min-h-[36px]"
                >
                  <option value="tous">Tous ({allRegistered.length})</option>
                  <option value="parent">Parents</option>
                  <option value="formateur">Formateurs</option>
                  <option value="admin">Admins</option>
                </select>
              </div>

              {/* Mobile Clients Cards */}
              <div className="md:hidden space-y-2">
                {filteredPeople.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
                    Aucune personne trouvée.
                  </div>
                ) : (
                  filteredPeople.map((entry) => {
                    const personPhone = entry.user.phone || entry.enrollments[0]?.phone;
                    return (
                      <div key={entry.user.uid} className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 text-sm truncate">
                              {entry.user.displayName}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {ROLE_LABELS[entry.user.role]} · {entry.user.address || entry.enrollments[0]?.address || entry.user.email}
                            </p>
                          </div>
                          <span className="font-semibold text-xs text-[#1E3A8A] tabular-nums shrink-0">
                            {formatCurrency(entry.totalSpent, settings.currency)}
                          </span>
                        </div>
                        {personPhone && (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-slate-700">{personPhone}</span>
                            <ContactActions
                              phone={personPhone}
                              contactName={entry.user.displayName}
                              defaultMessage={`Bonjour ${entry.user.displayName}, nous vous contactons depuis ${settings.siteName}.`}
                              compact
                            />
                          </div>
                        )}
                        <div className="flex items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                          <button
                            type="button"
                            onClick={() => setSelectedPerson(entry)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Profil</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Modifier ${entry.user.displayName}`}
                            onClick={() => setEditingUser({ ...entry.user })}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-700"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Supprimer ${entry.user.displayName}`}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Supprimer cet utilisateur ?',
                                description: `Voulez-vous supprimer définitivement "${entry.user.displayName}" (${entry.user.email}) ?`,
                                onConfirm: async () => {
                                  await adminDeleteUser(entry.user.uid);
                                },
                              })
                            }
                            className="rounded-lg border border-red-200 p-1.5 text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Desktop Clients Table */}
              <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[840px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-2 px-3">Personne</th>
                      <th className="py-2 px-3">Téléphone & Contact</th>
                      <th className="py-2 px-3">Rôle</th>
                      <th className="py-2 px-3">Apprenants</th>
                      <th className="py-2 px-3 text-right">Dossiers</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredPeople.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          Aucune personne trouvée.
                        </td>
                      </tr>
                    ) : (
                      filteredPeople.map((entry) => {
                        const personPhone = entry.user.phone || entry.enrollments[0]?.phone;
                        return (
                          <tr key={entry.user.uid} className="hover:bg-slate-50/70 align-middle">
                            <td className="py-2 px-3">
                              <p className="font-semibold text-slate-900 text-sm leading-tight">
                                {entry.user.displayName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {entry.user.address || entry.enrollments[0]?.address || entry.user.email}
                              </p>
                            </td>
                            <td className="py-2 px-3">
                              <div className="flex items-center gap-2 whitespace-nowrap">
                                <span className="font-mono text-xs font-medium text-slate-800">
                                  {personPhone || '—'}
                                </span>
                                {personPhone && (
                                  <ContactActions
                                    phone={personPhone}
                                    contactName={entry.user.displayName}
                                    defaultMessage={`Bonjour ${entry.user.displayName}, nous vous contactons depuis ${settings.siteName}.`}
                                    compact
                                  />
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
                                <Lock className="w-3 h-3 text-slate-400" aria-hidden="true" />
                                <span>{ROLE_LABELS[entry.user.role]}</span>
                              </span>
                            </td>
                            <td className="py-2 px-3 max-w-[200px]">
                              {entry.children.length === 0 ? (
                                <span className="text-slate-400">—</span>
                              ) : (
                                <p className="text-slate-800 truncate">
                                  {entry.children
                                    .map((ch) => `${ch.firstName} ${ch.lastName} (${ch.schoolLevel})`)
                                    .join(', ')}
                                </p>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right tabular-nums whitespace-nowrap">
                              <span className="font-semibold text-[#1E3A8A]">
                                {formatCurrency(entry.totalSpent, settings.currency)}
                              </span>
                              <span className="text-slate-400"> · {entry.enrollments.length}</span>
                            </td>
                            <td className="py-2 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedPerson(entry)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Profil</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Modifier ${entry.user.displayName}`}
                                  onClick={() => setEditingUser({ ...entry.user })}
                                  className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Supprimer ${entry.user.displayName}`}
                                  onClick={() =>
                                    setConfirmDelete({
                                      title: 'Supprimer cet utilisateur ?',
                                      description: `Voulez-vous supprimer définitivement "${entry.user.displayName}" (${entry.user.email}) ?`,
                                      onConfirm: async () => {
                                        await adminDeleteUser(entry.user.uid);
                                      },
                                    })
                                  }
                                  className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: COURSES + CATEGORIES & CLASSES */}
      {tab === 'courses' && (
        <div className="mt-2 space-y-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setCourseSubTab('list')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                courseSubTab === 'list'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Formations ({courses.length})
            </button>
            <button
              type="button"
              onClick={() => setCourseSubTab('taxonomy')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                courseSubTab === 'taxonomy'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Catégories & Classes ({categories.length + sortedLevels.length})
            </button>
          </div>

          {courseSubTab === 'list' && (
            <div className="space-y-2.5">
              {/* Instant 1-Click Quick Course Bar */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const title = quickCourseTitle.trim();
                  if (title.length < 3) return;
                  const chosenCat =
                    quickCourseCategory || categories.find((c) => c.active)?.name || 'Pédagogique';
                  const isPro = chosenCat.toLowerCase().includes('professionnel');
                  const ageRange = isPro ? 'Tout public (Pro)' : '5ème - Terminale';
                  const { minAge, maxAge } = inferCourseAgeBounds(chosenCat, ageRange);
                  const parsedPrice = Math.max(0, Number(quickCoursePrice) || 0);
                  const desc = `Formation ${title} (${chosenCat}) à domicile avec accompagnement personnalisé.`;
                  const ok = await adminSaveCourse({
                    id: `course_${Date.now()}`,
                    title,
                    category: chosenCat,
                    ageRange,
                    minAge,
                    maxAge,
                    level: 'Débutant',
                    durationHours: 12,
                    sessionsCount: 8,
                    price: parsedPrice,
                    imageUrl: pickPresetImageForCategory(chosenCat),
                    shortDescription: deriveShortDescription(desc, 280),
                    description: desc,
                    objectives: ['Maîtriser les bases pratiques à domicile', 'Réaliser un projet final'],
                    program: [
                      'Séances 1-2 : Découverte et bases essentielles',
                      'Séances 3-5 : Pratique guidée et exercices',
                      'Séances 6-8 : Projet final et évaluation',
                    ],
                    active: true,
                    createdAt: new Date().toISOString(),
                  });
                  if (ok) setQuickCourseTitle('');
                }}
                className="rounded-xl border border-slate-200 bg-white p-2.5 flex flex-col md:flex-row gap-2 items-stretch md:items-center"
              >
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  aria-label="Titre de la formation rapide"
                  placeholder="Ajout rapide (ex : Anglais Parlé, Excel Avancé...)"
                  value={quickCourseTitle}
                  onChange={(e) => setQuickCourseTitle(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[36px]"
                />
                <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                  <select
                    aria-label="Catégorie de la formation rapide"
                    value={quickCourseCategory || categories.find((c) => c.active)?.name || 'Pédagogique'}
                    onChange={(e) => setQuickCourseCategory(e.target.value)}
                    className="flex-1 sm:w-44 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm bg-white min-h-[36px]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    aria-label={`Prix en ${settings.currency}`}
                    value={quickCoursePrice}
                    onChange={(e) => setQuickCoursePrice(e.target.value)}
                    className="w-28 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-[#1E3A8A] min-h-[36px]"
                  />
                  <button
                    type="submit"
                    disabled={quickCourseTitle.trim().length < 3}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white min-h-[36px] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCourseModal()}
                    className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 min-h-[36px] shrink-0"
                  >
                    Complet
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {courses.map((course) => (
                  <div
                    key={course.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                        <SafeImage
                          src={course.imageUrl}
                          alt={course.title}
                          className="w-full h-full object-cover"
                          fallbackTitle={course.title}
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#F97316] leading-tight">
                          {course.category} · {course.ageRange} · {course.level} ·{' '}
                          {course.active ? 'Visible' : 'Masquée'}
                        </p>
                        <h3 className="font-display text-sm font-bold text-slate-900 truncate leading-tight mt-0.5">
                          {course.title}
                        </h3>
                        <p className="text-xs font-semibold text-[#1E3A8A] tabular-nums mt-0.5">
                          {formatCurrency(course.price, settings.currency)} · {course.durationHours}h (
                          {course.sessionsCount} séances)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={course.active ? `Masquer ${course.title}` : `Publier ${course.title}`}
                        title={course.active ? 'Masquer du catalogue' : 'Rendre visible'}
                        onClick={() => void adminSaveCourse({ ...course, active: !course.active })}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      >
                        {course.active ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openCourseModal(course)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        aria-label={`Supprimer ${course.title}`}
                        onClick={() =>
                          setConfirmDelete({
                            title: 'Supprimer cette formation ?',
                            description: `Voulez-vous supprimer définitivement la formation "${course.title}" du catalogue ?`,
                            onConfirm: async () => {
                              await adminDeleteCourse(course.id);
                            },
                          })
                        }
                        className="rounded-lg border border-red-200 p-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {courseSubTab === 'taxonomy' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {/* Categories Section (Single Inline Quick Add) */}
              <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <FolderTree className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                  <span>Catégories ({categories.length})</span>
                </h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const name = quickCategoryName.trim();
                    if (name.length < 2) return;
                    const ok = await adminSaveCategory({
                      id: `cat_${Date.now()}`,
                      name,
                      description: '',
                      active: true,
                      createdAt: new Date().toISOString(),
                    });
                    if (ok) setQuickCategoryName('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    aria-label="Ajout rapide d’une catégorie"
                    placeholder="Nouvelle catégorie (ex : Langues, Musique...)"
                    minLength={2}
                    maxLength={60}
                    value={quickCategoryName}
                    onChange={(e) => setQuickCategoryName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm min-h-[36px]"
                  />
                  <button
                    type="submit"
                    disabled={quickCategoryName.trim().length < 2}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white min-h-[36px] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </button>
                </form>

                <div className="divide-y divide-slate-100">
                  {categories.map((cat) => {
                    const count = courses.filter((c) => c.category === cat.name).length;
                    return (
                      <div key={cat.id} className="py-1.5 flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-slate-900 text-xs sm:text-sm">{cat.name}</p>
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              · {count} formation(s) · {cat.active ? 'Active' : 'Masquée'}
                            </span>
                          </div>
                          {cat.description && (
                            <p className="text-[11px] text-slate-500">{cat.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Modifier catégorie ${cat.name}`}
                            onClick={() => setEditingCategory(cat)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Supprimer catégorie ${cat.name}`}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Supprimer cette catégorie ?',
                                description: `La catégorie "${cat.name}" sera supprimée.`,
                                onConfirm: async () => {
                                  await adminDeleteCategory(cat.id);
                                },
                              })
                            }
                            className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* School Levels / Classes Section (Single Inline Quick Add) */}
              <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 space-y-2">
                <h2 className="font-display text-base font-bold text-slate-900 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
                  <span>Classes & Niveaux ({sortedLevels.length})</span>
                </h2>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const name = quickLevelName.trim();
                    if (!name) return;
                    const ok = await adminSaveSchoolLevel({
                      id: `lvl_${Date.now()}`,
                      name,
                      order: Math.min(100, sortedLevels.length + 1),
                      active: true,
                      createdAt: new Date().toISOString(),
                    });
                    if (ok) setQuickLevelName('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    aria-label="Ajout rapide d’une classe"
                    placeholder="Nouvelle classe (ex : 4ème, 3ème, Licence...)"
                    minLength={1}
                    maxLength={60}
                    value={quickLevelName}
                    onChange={(e) => setQuickLevelName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm min-h-[36px]"
                  />
                  <button
                    type="submit"
                    disabled={!quickLevelName.trim()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white min-h-[36px] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ajouter</span>
                  </button>
                </form>

                <div className="divide-y divide-slate-100">
                  {sortedLevels.map((lvl) => (
                    <div key={lvl.id} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                          {lvl.name}{' '}
                          <span className="text-[11px] font-normal text-slate-500 tabular-nums">
                            · Ordre {lvl.order} · {lvl.active ? 'Active' : 'Masquée'}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Modifier classe ${lvl.name}`}
                          onClick={() => setEditingLevel(lvl)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer classe ${lvl.name}`}
                          onClick={() =>
                            setConfirmDelete({
                              title: 'Supprimer cette classe ?',
                              description: `La classe "${lvl.name}" sera supprimée.`,
                              onConfirm: async () => {
                                await adminDeleteSchoolLevel(lvl.id);
                              },
                            })
                          }
                          className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: TRAINERS + TEACHER APPLICATIONS */}
      {tab === 'trainers' && (
        <div className="mt-2 space-y-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setTrainerSubTab('team')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                trainerSubTab === 'team'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Équipe ({trainers.length})
            </button>
            <button
              type="button"
              onClick={() => setTrainerSubTab('apps')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                trainerSubTab === 'apps'
                  ? 'bg-[#1E3A8A] text-white'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Candidatures ({teacherApplications.length}
              {pendingTeacherApps > 0 ? ` · ${pendingTeacherApps} en attente` : ''})
            </button>
          </div>

          {trainerSubTab === 'team' && (
            <div className="space-y-2.5">
              {/* Instant 1-Click Quick Trainer Bar */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fullName = quickTrainerName.trim();
                  const phone = quickTrainerPhone.trim();
                  if (fullName.length < 2 || phone.length < 6) return;
                  const slug =
                    fullName
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '.')
                      .replace(/(^\.|\.$)/g, '') || 'formateur';
                  const ok = await adminSaveTrainer({
                    id: `trainer_${Date.now()}`,
                    fullName,
                    email: `${slug}.${Date.now().toString().slice(-4)}@formateur.local`,
                    phone,
                    specialty: quickTrainerSpecialty.trim() || 'Soutien & Formation',
                    cityZone: quickTrainerZone.trim() || 'À préciser',
                    active: true,
                    createdAt: new Date().toISOString(),
                  });
                  if (ok) {
                    setQuickTrainerName('');
                    setQuickTrainerPhone('');
                    setQuickTrainerSpecialty('');
                    setQuickTrainerZone('');
                  }
                }}
                className="rounded-xl border border-slate-200 bg-white p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-center"
              >
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  aria-label="Nom complet du formateur"
                  placeholder="Nom complet *"
                  value={quickTrainerName}
                  onChange={(e) => setQuickTrainerName(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[36px]"
                />
                <input
                  type="tel"
                  required
                  minLength={6}
                  maxLength={30}
                  aria-label="Téléphone du formateur"
                  placeholder="Téléphone *"
                  value={quickTrainerPhone}
                  onChange={(e) => setQuickTrainerPhone(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[36px]"
                />
                <input
                  type="text"
                  maxLength={120}
                  aria-label="Spécialité du formateur"
                  placeholder="Spécialité (ex : Maths)"
                  value={quickTrainerSpecialty}
                  onChange={(e) => setQuickTrainerSpecialty(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[36px]"
                />
                <input
                  type="text"
                  maxLength={120}
                  aria-label="Secteur géographique"
                  placeholder="Zone / Quartier"
                  value={quickTrainerZone}
                  onChange={(e) => setQuickTrainerZone(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[36px]"
                />
                <button
                  type="submit"
                  disabled={quickTrainerName.trim().length < 2 || quickTrainerPhone.trim().length < 6}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white min-h-[36px]"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ajouter</span>
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 items-stretch">
                {trainers.map((t) => {
                  const assigned = enrollments.filter(
                    (e) => e.trainerId === t.id || e.trainerName === t.fullName
                  );
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-display text-sm font-bold text-slate-900 leading-tight truncate">
                              {t.fullName}
                            </h3>
                            <p className="text-xs text-[#F97316] font-medium truncate">{t.specialty}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={`Modifier formateur ${t.fullName}`}
                              onClick={() => setNewTrainer({ ...t })}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void adminToggleTrainerActive(t.id)}
                              className={`rounded-lg px-2 py-0.5 text-xs font-semibold ${
                                t.active
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}
                            >
                              {t.active ? 'Actif' : 'Inactif'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Supprimer formateur ${t.fullName}`}
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Supprimer ce formateur ?',
                                  description: `Voulez-vous supprimer définitivement le formateur "${t.fullName}" ?`,
                                  onConfirm: async () => {
                                    await adminDeleteTrainer(t.id);
                                  },
                                })
                              }
                              className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <div className="text-xs text-slate-600 space-y-1">
                          <p className="truncate">{t.cityZone}</p>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="font-mono font-medium text-slate-800 truncate">
                              {t.phone}
                            </span>
                            <ContactActions
                              phone={t.phone}
                              contactName={t.fullName}
                              defaultMessage={`Bonjour ${t.fullName}, message de l'administration ${settings.siteName}.`}
                              compact
                            />
                          </div>
                        </div>
                      </div>

                      <p className="pt-2 border-t border-slate-100 text-xs font-medium text-slate-600 tabular-nums">
                        {assigned.length} élève(s) suivi(s)
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {trainerSubTab === 'apps' && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'tous', label: `Toutes (${teacherApplications.length})` },
                    {
                      id: 'en_attente',
                      label: `En attente (${teacherApplications.filter((a) => a.status === 'en_attente').length})`,
                    },
                    {
                      id: 'acceptee',
                      label: `Acceptées (${teacherApplications.filter((a) => a.status === 'acceptee').length})`,
                    },
                    {
                      id: 'refusee',
                      label: `Refusées (${teacherApplications.filter((a) => a.status === 'refusee').length})`,
                    },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTeacherAppFilter(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors min-h-[32px] ${
                      teacherAppFilter === opt.id
                        ? 'bg-[#1E3A8A] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {filteredTeacherApps.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-500">
                  Aucune candidature d’enseignant dans cette catégorie.
                </div>
              ) : (
                <>
                  {/* Mobile Teacher Applications Cards */}
                  <div className="md:hidden space-y-2">
                    {filteredTeacherApps.map((app) => {
                      const contactMessage = `Bonjour ${app.fullName}, suite à votre candidature d'enseignant sur ${settings.siteName} (${app.specialty}), nous souhaitons échanger avec vous.`;
                      const statusLabel =
                        app.status === 'acceptee'
                          ? 'Acceptée'
                          : app.status === 'refusee'
                            ? 'Refusée'
                            : 'En attente';
                      const statusColor =
                        app.status === 'acceptee'
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                          : app.status === 'refusee'
                            ? 'text-red-800 bg-red-50 border-red-200'
                            : 'text-amber-800 bg-amber-50 border-amber-200';
                      return (
                        <div key={app.id} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 text-sm truncate">{app.fullName}</p>
                              <p className="text-xs font-semibold text-[#F97316] truncate">{app.specialty}</p>
                              <p className="text-[11px] text-slate-500 truncate">{app.cityZone} · {app.availability}</p>
                            </div>
                            <span className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold shrink-0 ${statusColor}`}>
                              {statusLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-[#1E3A8A]">{app.phone}</span>
                            <ContactActions
                              phone={app.phone}
                              contactName={app.fullName}
                              defaultMessage={contactMessage}
                              compact
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-end gap-1 pt-1.5 border-t border-slate-100">
                            {app.status !== 'acceptee' && (
                              <button
                                type="button"
                                onClick={() => void adminAcceptTeacherApplication(app.id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Accepter</span>
                              </button>
                            )}
                            {app.status === 'en_attente' && (
                              <button
                                type="button"
                                onClick={() => void adminRejectTeacherApplication(app.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700"
                              >
                                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Refuser</span>
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Modifier candidature de ${app.fullName}`}
                              onClick={() => setEditingTeacherApp({ ...app })}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-700"
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Supprimer candidature de ${app.fullName}`}
                              onClick={() =>
                                setConfirmDelete({
                                  title: 'Supprimer cette candidature ?',
                                  description: `La candidature de "${app.fullName}" sera définitivement supprimée.`,
                                  onConfirm: async () => {
                                    await adminDeleteTeacherApplication(app.id);
                                  },
                                })
                              }
                              className="rounded-lg border border-red-200 p-1.5 text-red-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop Teacher Applications Table */}
                  <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[860px]">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                          <th className="py-2 px-3">Candidat & Spécialité</th>
                          <th className="py-2 px-3">Téléphone & Contact</th>
                          <th className="py-2 px-3">Zone & Dispos</th>
                          <th className="py-2 px-3">Expérience</th>
                          <th className="py-2 px-3">Statut</th>
                          <th className="py-2 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {filteredTeacherApps.map((app) => {
                          const contactMessage = `Bonjour ${app.fullName}, suite à votre candidature d'enseignant sur ${settings.siteName} (${app.specialty}), nous souhaitons échanger avec vous.`;
                          const statusLabel =
                            app.status === 'acceptee'
                              ? 'Acceptée'
                              : app.status === 'refusee'
                                ? 'Refusée'
                                : 'En attente';
                          const statusColor =
                            app.status === 'acceptee'
                              ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                              : app.status === 'refusee'
                                ? 'text-red-800 bg-red-50 border-red-200'
                                : 'text-amber-800 bg-amber-50 border-amber-200';

                          return (
                            <tr key={app.id} className="hover:bg-slate-50/70 align-middle">
                              <td className="py-2 px-3 max-w-[230px]">
                                <p className="font-semibold text-slate-900 text-sm leading-tight truncate">
                                  {app.fullName}
                                </p>
                                <p className="text-[11px] font-semibold text-[#F97316] truncate">
                                  {app.specialty}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">{app.teachingTracks}</p>
                              </td>
                              <td className="py-2 px-3">
                                <div className="flex items-center gap-2 whitespace-nowrap">
                                  <span className="font-mono text-xs font-medium text-[#1E3A8A]">
                                    {app.phone}
                                  </span>
                                  <ContactActions
                                    phone={app.phone}
                                    contactName={app.fullName}
                                    defaultMessage={contactMessage}
                                    compact
                                  />
                                </div>
                                {app.email && (
                                  <p className="text-[11px] text-slate-500 truncate max-w-[190px] mt-0.5">
                                    {app.email}
                                  </p>
                                )}
                              </td>
                              <td className="py-2 px-3 max-w-[180px]">
                                <p className="font-medium text-slate-800 truncate">{app.cityZone}</p>
                                <p className="text-[11px] text-slate-500 truncate">{app.availability}</p>
                              </td>
                              <td className="py-2 px-3 max-w-[200px]">
                                <p className="text-slate-700 line-clamp-2 leading-snug" title={app.experience}>
                                  {app.experience}
                                </p>
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                <span
                                  className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${statusColor}`}
                                >
                                  {statusLabel}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-1">
                                  {app.status !== 'acceptee' && (
                                    <button
                                      type="button"
                                      onClick={() => void adminAcceptTeacherApplication(app.id)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-2 py-1 text-xs font-semibold text-white transition-colors"
                                    >
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Accepter</span>
                                    </button>
                                  )}
                                  {app.status === 'en_attente' && (
                                    <button
                                      type="button"
                                      aria-label={`Refuser candidature de ${app.fullName}`}
                                      onClick={() => void adminRejectTeacherApplication(app.id)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 hover:bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 transition-colors"
                                    >
                                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Refuser</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`Modifier candidature de ${app.fullName}`}
                                    onClick={() => setEditingTeacherApp({ ...app })}
                                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Supprimer candidature de ${app.fullName}`}
                                    onClick={() =>
                                      setConfirmDelete({
                                        title: 'Supprimer cette candidature ?',
                                        description: `La candidature de "${app.fullName}" sera définitivement supprimée.`,
                                        onConfirm: async () => {
                                          await adminDeleteTeacherApplication(app.id);
                                        },
                                      })
                                    }
                                    className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: CERTIFICATES */}
      {tab === 'certificates' && (
        <div className="mt-2 space-y-2">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
            <h2 className="font-display text-base font-bold text-slate-900 mb-1.5">
              Certificats émis ({certificates.length})
            </h2>
            <div className="divide-y divide-slate-100">
              {certificates.map((cert) => (
                <div
                  key={cert.certificateNumber}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-mono text-xs font-bold text-[#1E3A8A]">
                      {cert.certificateNumber}
                    </p>
                    <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                      {cert.childName} — {cert.courseTitle}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Délivré le {cert.issuedAtLabel} · Formateur : {cert.trainerName}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void generateCertificatePdf(cert, settings.siteName, settings.directorName)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] hover:bg-orange-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </button>
                    <Link
                      to={`/verifier/${cert.certificateNumber}`}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Page publique
                    </Link>
                    <button
                      type="button"
                      aria-label={`Modifier certificat ${cert.certificateNumber}`}
                      onClick={() => setEditingCertificate({ ...cert })}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Supprimer certificat ${cert.certificateNumber}`}
                      onClick={() =>
                        setConfirmDelete({
                          title: 'Supprimer ce certificat ?',
                          description: `Le certificat "${cert.certificateNumber}" (${cert.childName}) sera définitivement supprimé.`,
                          onConfirm: async () => {
                            await adminDeleteCertificate(cert.certificateNumber);
                          },
                        })
                      }
                      className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3">
            <h3 className="font-display text-sm font-bold text-slate-900 mb-1.5">
              Générer un certificat pour une inscription en cours
            </h3>
            <div className="space-y-1.5">
              {enrollments
                .filter((e) => e.status !== 'terminee' && e.status !== 'refusee')
                .map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-2 text-xs sm:text-sm"
                  >
                    <span>
                      <strong>{e.childName}</strong> — {e.courseTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => void adminGenerateCertificate(e.id)}
                      className="rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-2.5 py-1 text-xs font-semibold text-white whitespace-nowrap"
                    >
                      Certifier maintenant
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7B: PARENT FAQ MANAGEMENT */}
      {tab === 'faq' && (
        <div className="mt-2 space-y-2.5">
          {/* Quick Inline Add FAQ */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const question = quickFaqQuestion.trim();
              const answer = quickFaqAnswer.trim();
              if (question.length < 5 || answer.length < 5) {
                addToast('error', 'Veuillez saisir au moins 5 caractères pour la question et la réponse.');
                return;
              }
              setQuickFaqSaving(true);
              const nowIso = new Date().toISOString();
              const nextOrder =
                sortedFaqs.length > 0
                  ? Math.min(1000, Math.max(...sortedFaqs.map((f) => f.order)) + 1)
                  : 1;
              const ok = await adminSaveFaq({
                id: `faq_${Date.now()}`,
                question,
                answer,
                ...(quickFaqCategory.trim() ? { category: quickFaqCategory.trim() } : {}),
                order: nextOrder,
                active: true,
                createdAt: nowIso,
                updatedAt: nowIso,
              });
              setQuickFaqSaving(false);
              if (ok) {
                setQuickFaqQuestion('');
                setQuickFaqAnswer('');
                setQuickFaqCategory('');
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3 space-y-2"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#1E3A8A] flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
                <span>Ajouter une question fréquente ({sortedFaqs.length})</span>
              </h2>
              {sortedFaqs.length === 0 && (
                <button
                  type="button"
                  onClick={() => void adminSeedDefaultFaqs()}
                  className="rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] min-h-[34px] self-start sm:self-auto"
                >
                  Charger les questions par défaut
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2">
                <label htmlFor="quick-faq-question" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Question posée par les parents *
                </label>
                <input
                  id="quick-faq-question"
                  required
                  minLength={5}
                  maxLength={240}
                  type="text"
                  placeholder="Ex : Comment se déroulent les premiers cours à domicile ?"
                  value={quickFaqQuestion}
                  onChange={(e) => setQuickFaqQuestion(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="quick-faq-category" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Thème (optionnel)
                </label>
                <input
                  id="quick-faq-category"
                  maxLength={60}
                  type="text"
                  placeholder="Ex : Inscription, Tarifs, Suivi..."
                  value={quickFaqCategory}
                  onChange={(e) => setQuickFaqCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm min-h-[36px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="quick-faq-answer" className="block text-xs font-medium text-slate-600 mb-0.5">
                Réponse claire pour les parents *
              </label>
              <textarea
                id="quick-faq-answer"
                required
                minLength={5}
                maxLength={2000}
                rows={2}
                placeholder="Rédigez une réponse simple et rassurante visible immédiatement sur la page d’accueil..."
                value={quickFaqAnswer}
                onChange={(e) => setQuickFaqAnswer(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={quickFaqSaving || quickFaqQuestion.trim().length < 5 || quickFaqAnswer.trim().length < 5}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-white min-h-[36px]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{quickFaqSaving ? 'Enregistrement...' : 'Ajouter à la FAQ'}</span>
              </button>
            </div>
          </form>

          {/* Existing FAQ List */}
          {sortedFaqs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center space-y-2.5">
              <p className="text-xs sm:text-sm text-slate-600">
                Aucune question fréquente enregistrée pour le moment. La section FAQ reste masquée sur l’accueil tant qu’elle est vide.
              </p>
              <button
                type="button"
                onClick={() => void adminSeedDefaultFaqs()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white min-h-[36px]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Charger les 5 questions par défaut</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {sortedFaqs.map((faq) => (
                <div key={faq.id} className="p-2.5 sm:p-3 flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-slate-900 text-xs sm:text-sm leading-snug">
                      {faq.question}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {faq.answer}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      Ordre {faq.order} · {faq.category || 'Général'} ·{' '}
                      <span className={faq.active ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                        {faq.active ? 'Visible' : 'Masquée'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={faq.active ? `Masquer ${faq.question}` : `Afficher ${faq.question}`}
                      title={faq.active ? 'Masquer sur l’accueil' : 'Afficher sur l’accueil'}
                      onClick={() => void adminToggleFaqActive(faq.id)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 min-w-[34px] min-h-[34px] inline-flex items-center justify-center"
                    >
                      {faq.active ? (
                        <Eye className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Modifier ${faq.question}`}
                      onClick={() => setEditingFaq(faq)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 min-w-[34px] min-h-[34px] inline-flex items-center justify-center"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Supprimer ${faq.question}`}
                      onClick={() =>
                        setConfirmDelete({
                          title: 'Supprimer cette question ?',
                          description: `La question "${faq.question}" sera supprimée de la FAQ sur tous les appareils.`,
                          onConfirm: async () => {
                            await adminDeleteFaq(faq.id);
                          },
                        })
                      }
                      className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 min-w-[34px] min-h-[34px] inline-flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: COMPLETE PLATFORM SETTINGS */}
      {tab === 'settings' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void adminSaveSettings(settingsDraft);
          }}
          className="mt-2 max-w-4xl rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5 space-y-2.5"
        >
          <h2 className="font-display text-base sm:text-lg font-bold text-[#1E3A8A] leading-tight">
            Paramètres de la plateforme
          </h2>

          {/* Section 1: Identity & Brand */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-1 w-full">
              1. Identité, Logo & Page d’accueil
            </legend>
            <div className="space-y-2">
              <div>
                <label htmlFor="set-name" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Nom de la plateforme
                </label>
                <input
                  id="set-name"
                  required
                  minLength={2}
                  maxLength={80}
                  type="text"
                  value={settingsDraft.siteName}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, siteName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <ImageDropImporter
                label="Logo de la plateforme (importé depuis votre appareil)"
                value={settingsDraft.logoUrl || '/icon.svg'}
                onChange={(nextLogo) => setSettingsDraft({ ...settingsDraft, logoUrl: nextLogo })}
                fallbackTitle={settingsDraft.siteName}
                defaultResetUrl="/icon.svg"
                defaultResetLabel="Logo par défaut"
                maxWidth={400}
                maxHeight={400}
                maxChars={120_000}
                preserveAlpha
                compact
                helperText="Importez votre logo (PNG, SVG ou JPG) depuis votre téléphone ou ordinateur."
              />
            </div>

            <div>
              <label htmlFor="set-slogan" className="block text-xs font-medium text-slate-600 mb-0.5">
                Slogan de la plateforme (utilisé sur les certificats et métadonnées)
              </label>
              <input
                id="set-slogan"
                required
                minLength={5}
                maxLength={200}
                type="text"
                value={settingsDraft.slogan}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, slogan: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
              />
            </div>
          </fieldset>

          {/* Section 2: Contacts & Territory */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-1 w-full">
              2. Contacts, Siège & Zones desservies
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="set-phone" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Téléphone support
                </label>
                <input
                  id="set-phone"
                  required
                  minLength={6}
                  maxLength={30}
                  type="text"
                  value={settingsDraft.contactPhone}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, contactPhone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="set-wa" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Numéro WhatsApp (sans +)
                </label>
                <input
                  id="set-wa"
                  required
                  minLength={6}
                  maxLength={30}
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="set-email" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Email officiel
                </label>
                <input
                  id="set-email"
                  required
                  minLength={3}
                  maxLength={200}
                  type="email"
                  value={settingsDraft.contactEmail}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, contactEmail: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="set-address" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Adresse du siège / bureau
                </label>
                <input
                  id="set-address"
                  type="text"
                  maxLength={250}
                  value={settingsDraft.officeAddress || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, officeAddress: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="set-hours" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Horaires d’ouverture & support
                </label>
                <input
                  id="set-hours"
                  type="text"
                  maxLength={160}
                  value={settingsDraft.openingHours || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, openingHours: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-cities" className="block text-xs font-medium text-slate-600 mb-0.5">
                Villes et quartiers couverts à domicile
              </label>
              <input
                id="set-cities"
                type="text"
                maxLength={250}
                value={settingsDraft.serviceCities || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, serviceCities: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
              />
            </div>
          </fieldset>

          {/* Section 3: Pricing, Certificates & Legal */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-bold text-slate-900 border-b border-slate-100 pb-1 w-full">
              3. Tarification, Certificats & Mentions légales
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="set-currency" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Devise affichée
                </label>
                <input
                  id="set-currency"
                  required
                  minLength={1}
                  maxLength={16}
                  type="text"
                  value={settingsDraft.currency}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, currency: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="set-fee" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Frais de déplacement à domicile
                </label>
                <input
                  id="set-fee"
                  required
                  type="number"
                  min={0}
                  max={1000000}
                  value={settingsDraft.homeFee}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setSettingsDraft({
                      ...settingsDraft,
                      homeFee: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
              <div>
                <label htmlFor="set-director" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Direction / Signataire certificats PDF
                </label>
                <input
                  id="set-director"
                  type="text"
                  value={settingsDraft.directorName || ''}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, directorName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="set-legal" className="block text-xs font-medium text-slate-600 mb-0.5">
                Mention légale / Agrément
              </label>
              <input
                id="set-legal"
                type="text"
                value={settingsDraft.legalNotice || ''}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, legalNotice: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm min-h-[36px]"
              />
            </div>
          </fieldset>

          <button
            type="submit"
            className="rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-5 py-2 text-xs sm:text-sm font-semibold text-white min-h-[36px]"
          >
            Enregistrer toutes les informations
          </button>
        </form>
      )}

      {/* TAB 6B: DATA BACKUP & EXAMPLE CLEANUP */}
      {tab === 'settings' && (
        <div className="mt-2.5 max-w-4xl rounded-xl border border-slate-200 bg-white p-3 sm:p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#1E3A8A] leading-tight">
                4. Données, Sauvegarde & Lancement
              </h3>
              <p className="text-xs text-slate-600">
                Exportez vos données à tout moment ou supprimez les données d’exemple avant le lancement.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const snapshot = {
                  exportedAt: new Date().toISOString(),
                  settings,
                  categories,
                  schoolLevels,
                  courses,
                  trainers,
                  teacherApplications,
                  registeredUsers,
                  children,
                  enrollments,
                  sessions,
                  certificates,
                  faqs,
                };
                const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
                  type: 'application/json;charset=utf-8',
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `savoirchezvous-backup-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
                addToast('success', 'Sauvegarde JSON téléchargée.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 min-h-[36px]"
            >
              <Download className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>Exporter sauvegarde (.json)</span>
            </button>

            {isLiveFirebase && (courses.length === 0 || categories.length === 0 || schoolLevels.length === 0) && (
              <button
                type="button"
                onClick={() => void adminSeedFirebaseCatalog()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1E3A8A] min-h-[36px]"
              >
                <span>Restaurer le catalogue par défaut</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setConfirmDelete({
                  title: 'Supprimer les données d’exemple ?',
                  description:
                    'Les élèves, inscriptions, candidatures et certificats de démonstration initiaux seront supprimés. Vos formations et vraies inscriptions seront conservées.',
                  onConfirm: async () => {
                    await adminCleanupDemoData();
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/60 hover:bg-red-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-red-700 min-h-[36px]"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Supprimer les données d’exemple</span>
            </button>
          </div>
        </div>
      )}

      </div>

      {/* PERSON PROFILE MODAL */}
      <MotionModal
        open={Boolean(currentSelectedPerson)}
        onClose={() => setSelectedPerson(null)}
        labelledBy="person-modal-title"
        maxWidthClass="max-w-xl"
        compact
      >
        {currentSelectedPerson && (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold text-[#F97316]">
                  {ROLE_LABELS[currentSelectedPerson.user.role]}
                </p>
                <h2 id="person-modal-title" className="font-display text-lg font-bold text-[#1E3A8A] leading-tight">
                  {currentSelectedPerson.user.displayName}
                </h2>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditingUser({ ...currentSelectedPerson.user })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Modifier</span>
                </button>
                <button
                  type="button"
                  aria-label="Fermer la fiche personne"
                  onClick={() => setSelectedPerson(null)}
                  className="p-1 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 text-xs sm:text-sm">
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{currentSelectedPerson.user.email}</dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Téléphone</dt>
                <dd className="font-medium text-slate-900">
                  {currentSelectedPerson.user.phone || currentSelectedPerson.enrollments[0]?.phone || '—'}
                </dd>
              </div>
              {(currentSelectedPerson.user.phone || currentSelectedPerson.enrollments[0]?.phone) && (
                <div className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                  <dt className="text-slate-500">Contacter</dt>
                  <dd>
                    <ContactActions
                      phone={currentSelectedPerson.user.phone || currentSelectedPerson.enrollments[0]?.phone}
                      contactName={currentSelectedPerson.user.displayName}
                      defaultMessage={`Bonjour ${currentSelectedPerson.user.displayName}, nous vous contactons depuis ${settings.siteName}.`}
                      size="sm"
                    />
                  </dd>
                </div>
              )}
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Adresse</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {currentSelectedPerson.user.address || currentSelectedPerson.enrollments[0]?.address || '—'}
                </dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Date d’inscription</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {currentSelectedPerson.user.createdAt.slice(0, 10)}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="text-xs font-bold text-slate-700 mb-1">
                Enfants / Apprenants associés ({currentSelectedPerson.children.length})
              </h3>
              {currentSelectedPerson.children.length === 0 ? (
                <p className="text-xs text-slate-500">Aucun enfant enregistré.</p>
              ) : (
                <div className="space-y-1">
                  {currentSelectedPerson.children.map((ch) => (
                    <div
                      key={ch.id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {ch.firstName} {ch.lastName}
                        </span>
                        <span className="text-slate-600 ml-1.5">
                          · {ch.schoolLevel} · Né(e) le {ch.birthDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Modifier ${ch.firstName} ${ch.lastName}`}
                          onClick={() => setEditingChild({ ...ch })}
                          className="rounded-md border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Supprimer ${ch.firstName} ${ch.lastName}`}
                          onClick={() =>
                            setConfirmDelete({
                              title: 'Supprimer cet apprenant ?',
                              description: `Supprimer "${ch.firstName} ${ch.lastName}" de la fiche ?`,
                              onConfirm: async () => {
                                await adminDeleteChild(ch.id);
                              },
                            })
                          }
                          className="rounded-md border border-red-200 bg-white p-1 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold text-slate-700 mb-1">
                Formations inscrites ({currentSelectedPerson.enrollments.length})
              </h3>
              {currentSelectedPerson.enrollments.length === 0 ? (
                <p className="text-xs text-slate-500">Aucune inscription à une formation.</p>
              ) : (
                <div className="space-y-1">
                  {currentSelectedPerson.enrollments.map((enr) => (
                    <div
                      key={enr.id}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {enr.childName} — {enr.courseTitle}
                        </p>
                        <p className="text-slate-500">
                          {enr.preferredSchedule} · Formateur : {enr.trainerName || 'Non assigné'}
                        </p>
                      </div>
                      <span className="font-semibold text-[#1E3A8A] tabular-nums">
                        {formatCurrency(enr.amount, settings.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedPerson(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </MotionModal>

      {/* DETAIL MODAL FOR ENROLLMENT */}
      <MotionModal
        open={Boolean(currentSelectedEnrollment)}
        onClose={() => setSelectedEnrollment(null)}
        labelledBy="detail-modal-title"
        maxWidthClass="max-w-lg"
        compact
      >
        {currentSelectedEnrollment && (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="detail-modal-title" className="font-display text-lg font-bold text-[#1E3A8A] leading-tight">
                  Fiche complète — {currentSelectedEnrollment.childName}
                </h2>
                <p className="text-xs text-slate-500">{currentSelectedEnrollment.courseTitle}</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditingEnrollment({ ...currentSelectedEnrollment })}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Modifier</span>
                </button>
                <button
                  type="button"
                  aria-label="Fermer la fiche"
                  onClick={() => setSelectedEnrollment(null)}
                  className="p-1 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <EnrollmentStatusLabel status={currentSelectedEnrollment.status} />
              <PaymentStatusLabel status={currentSelectedEnrollment.paymentStatus} />
            </div>

            <dl className="divide-y divide-slate-100 text-xs sm:text-sm">
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Parent</dt>
                <dd className="font-medium text-slate-900">{currentSelectedEnrollment.parentName}</dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Email / Tél</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {currentSelectedEnrollment.parentEmail} · {currentSelectedEnrollment.phone}
                </dd>
              </div>
              <div className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                <dt className="text-slate-500">Appeler / Écrire</dt>
                <dd>
                  <ContactActions
                    phone={currentSelectedEnrollment.phone}
                    contactName={currentSelectedEnrollment.parentName}
                    defaultMessage={`Bonjour ${currentSelectedEnrollment.parentName}, concernant l'inscription de ${currentSelectedEnrollment.childName} (${currentSelectedEnrollment.courseTitle}) sur ${settings.siteName}.`}
                    size="sm"
                  />
                </dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Adresse</dt>
                <dd className="font-medium text-slate-900 text-right">{currentSelectedEnrollment.address}</dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Horaires</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {currentSelectedEnrollment.preferredSchedule}
                </dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Paiement</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {getPaymentMethodLabel(currentSelectedEnrollment.paymentMethod)}
                </dd>
              </div>
              <div className="py-1 flex justify-between gap-2">
                <dt className="text-slate-500">Formateur</dt>
                <dd className="font-semibold text-[#1E3A8A]">
                  {currentSelectedEnrollment.trainerName || 'Non assigné'}
                </dd>
              </div>
            </dl>

            {/* Associated Training Sessions with Edit / Delete */}
            {(() => {
              const enrSessions = sessions.filter(
                (s) => s.enrollmentId === currentSelectedEnrollment.id
              );
              if (enrSessions.length === 0) return null;
              return (
                <div>
                  <h3 className="text-xs font-bold text-slate-700 mb-1">
                    Séances enregistrées ({enrSessions.length})
                  </h3>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {enrSessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900">
                            Séance {sess.sessionNumber} · {sess.scheduledDate} ({sess.status})
                          </p>
                          {sess.summary && (
                            <p className="text-slate-600 truncate">{sess.summary}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label={`Modifier séance ${sess.sessionNumber}`}
                            onClick={() => setEditingSession({ ...sess })}
                            className="rounded-md border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100"
                          >
                            <Pencil className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Supprimer séance ${sess.sessionNumber}`}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Supprimer cette séance ?',
                                description: `La séance ${sess.sessionNumber} du ${sess.scheduledDate} sera supprimée.`,
                                onConfirm: async () => {
                                  await adminDeleteSession(sess.id);
                                },
                              })
                            }
                            className="rounded-md border border-red-200 bg-white p-1 text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="flex flex-wrap justify-end gap-1.5 pt-2 border-t border-slate-100">
              {currentSelectedEnrollment.status !== 'terminee' && (
                <button
                  type="button"
                  onClick={async () => {
                    await adminGenerateCertificate(currentSelectedEnrollment.id);
                    setSelectedEnrollment(null);
                  }}
                  className="rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Clôturer & générer certificat
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedEnrollment(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </MotionModal>

      {/* COURSE MODAL (STREAMLINED WITH DEVICE IMAGE IMPORT) */}
      <MotionModal
        open={Boolean(editingCourse)}
        onClose={() => setEditingCourse(null)}
        labelledBy="course-modal-title"
        maxWidthClass="max-w-2xl"
        compact
      >
        {editingCourse && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const categoryName = editingCourse.category || 'Pédagogique';
              const ageLabel = editingCourse.ageRange?.trim() || '5ème - Terminale';
              const { minAge, maxAge } = inferCourseAgeBounds(categoryName, ageLabel);
              const rawDescription = (editingCourse.description || '').trim();
              const fullDescription =
                rawDescription ||
                `Formation ${editingCourse.title || ''} (${categoryName}) à domicile avec accompagnement personnalisé.`.trim();
              const shortDescription = deriveShortDescription(fullDescription, 280);
              const program = programText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);
              const objectives = objectivesText
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean);

              const ok = await adminSaveCourse({
                ...(editingCourse as Course),
                imageUrl: editingCourse.imageUrl || pickPresetImageForCategory(categoryName),
                category: categoryName,
                minAge,
                maxAge,
                ageRange: ageLabel,
                shortDescription,
                description: fullDescription,
                objectives:
                  objectives.length > 0
                    ? objectives
                    : ['Maîtriser les bases pratiques à domicile', 'Réaliser un projet final'],
                program: program.length > 0 ? program : ['Séances 1-8 : Programme complet'],
                active: editingCourse.active ?? true,
              });
              if (ok) {
                setEditingCourse(null);
              }
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="course-modal-title" className="font-display text-lg font-bold text-[#1E3A8A]">
                {courses.some((c) => c.id === editingCourse.id)
                  ? 'Modifier la formation'
                  : 'Nouvelle formation'}
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingCourse(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="course-title" className="block text-xs font-medium text-slate-600 mb-0.5">
                Titre de la formation
              </label>
              <input
                id="course-title"
                required
                minLength={3}
                maxLength={140}
                type="text"
                placeholder="Ex : Mathématiques Terminale ou Informatique & Bureautique"
                value={editingCourse.title || ''}
                onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="course-cat" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Catégorie
                </label>
                <select
                  id="course-cat"
                  required
                  value={editingCourse.category || ''}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    const isPro = nextCat.toLowerCase().includes('professionnel');
                    setEditingCourse({
                      ...editingCourse,
                      category: nextCat,
                      ...(isPro && (!editingCourse.ageRange || editingCourse.ageRange === '5ème - Terminale')
                        ? { ageRange: 'Tout public (Pro)' }
                        : !isPro && editingCourse.ageRange === 'Tout public (Pro)'
                        ? { ageRange: '5ème - Terminale' }
                        : {}),
                    });
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.name}>
                      {cat.name}
                    </option>
                  ))}
                  {editingCourse.category &&
                    !categories.some((c) => c.name === editingCourse.category) && (
                      <option value={editingCourse.category}>{editingCourse.category}</option>
                    )}
                </select>
              </div>
              <div>
                <label htmlFor="course-level" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Niveau
                </label>
                <select
                  id="course-level"
                  value={editingCourse.level || 'Débutant'}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, level: e.target.value as CourseLevel })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="Débutant">Débutant</option>
                  <option value="Intermédiaire">Intermédiaire</option>
                  <option value="Avancé">Avancé</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="course-age-label" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Public / Classes
                </label>
                <input
                  id="course-age-label"
                  required
                  minLength={3}
                  maxLength={40}
                  type="text"
                  placeholder="Ex : 5ème - Terminale"
                  value={editingCourse.ageRange || ''}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, ageRange: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="course-price" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Prix ({settings.currency})
                </label>
                <input
                  id="course-price"
                  required
                  type="number"
                  min={0}
                  max={10000000}
                  value={editingCourse.price ?? 0}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, price: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-[#1E3A8A]"
                />
              </div>
              <div>
                <label htmlFor="course-hours" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Durée (h)
                </label>
                <input
                  id="course-hours"
                  required
                  type="number"
                  min={1}
                  max={500}
                  value={editingCourse.durationHours ?? 12}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, durationHours: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="course-sessions" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Séances
                </label>
                <input
                  id="course-sessions"
                  required
                  type="number"
                  min={1}
                  max={200}
                  value={editingCourse.sessionsCount ?? 8}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, sessionsCount: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <ImageDropImporter
              label="Image de la formation (importée depuis votre appareil)"
              value={editingCourse.imageUrl || ''}
              onChange={(nextUrl) => setEditingCourse({ ...editingCourse, imageUrl: nextUrl })}
              fallbackTitle={editingCourse.title || 'Formation'}
              presets={COURSE_IMAGE_PRESETS}
              compact
            />

            <div>
              <label htmlFor="course-desc" className="block text-xs font-medium text-slate-600 mb-0.5">
                Description (optionnelle)
              </label>
              <textarea
                id="course-desc"
                maxLength={2000}
                rows={2}
                placeholder="Expliquez simplement ce que l'élève ou le participant va apprendre (rempli automatiquement si vide)..."
                value={editingCourse.description || ''}
                onChange={(e) =>
                  setEditingCourse({ ...editingCourse, description: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>

            <details className="rounded-lg border border-slate-200 bg-slate-50/60 p-2">
              <summary className="cursor-pointer select-none text-xs font-semibold text-slate-700">
                Options avancées (objectifs & programme)
              </summary>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                <div>
                  <label htmlFor="course-obj" className="block text-xs font-medium text-slate-600 mb-0.5">
                    Objectifs (1 par ligne)
                  </label>
                  <textarea
                    id="course-obj"
                    rows={2}
                    value={objectivesText}
                    onChange={(e) => setObjectivesText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div>
                  <label htmlFor="course-prog" className="block text-xs font-medium text-slate-600 mb-0.5">
                    Programme (1 étape par ligne)
                  </label>
                  <textarea
                    id="course-prog"
                    rows={2}
                    value={programText}
                    onChange={(e) => setProgramText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            </details>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingCourse.active ?? true}
                onChange={(e) => setEditingCourse({ ...editingCourse, active: e.target.checked })}
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Formation visible publiquement dans le catalogue</span>
            </label>

            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingCourse(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer la formation
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* CATEGORY MODAL */}
      <MotionModal
        open={Boolean(editingCategory)}
        onClose={() => setEditingCategory(null)}
        labelledBy="cat-modal-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingCategory && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminSaveCategory(editingCategory as Category);
              if (ok) {
                setEditingCategory(null);
              }
            }}
            className="space-y-2"
          >
            <h2 id="cat-modal-title" className="font-display text-lg font-bold text-[#1E3A8A]">
              Catégorie de formation
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">
                Nom de la catégorie
              </label>
              <input
                required
                minLength={2}
                maxLength={60}
                type="text"
                placeholder="Ex : Sciences & Expériences"
                value={editingCategory.name || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Description</label>
              <textarea
                rows={2}
                maxLength={300}
                placeholder="Brève description de cette catégorie..."
                value={editingCategory.description || ''}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, description: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingCategory.active ?? true}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, active: e.target.checked })
                }
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Catégorie active dans le catalogue</span>
            </label>
            <div className="flex justify-end gap-1.5 pt-1.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#F97316] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* SCHOOL LEVEL / CLASS MODAL */}
      <MotionModal
        open={Boolean(editingLevel)}
        onClose={() => setEditingLevel(null)}
        labelledBy="level-modal-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingLevel && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminSaveSchoolLevel(editingLevel as SchoolLevel);
              if (ok) {
                setEditingLevel(null);
              }
            }}
            className="space-y-2"
          >
            <h2 id="level-modal-title" className="font-display text-lg font-bold text-[#1E3A8A]">
              Classe / Niveau scolaire
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">
                Nom de la classe
              </label>
              <input
                required
                minLength={1}
                maxLength={60}
                type="text"
                placeholder="Ex : Grande Section, CM2, 3ème..."
                value={editingLevel.name || ''}
                onChange={(e) => setEditingLevel({ ...editingLevel, name: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">
                Ordre d’affichage (0 - 100)
              </label>
              <input
                required
                type="number"
                min={0}
                max={100}
                value={editingLevel.order ?? 1}
                onChange={(e) =>
                  setEditingLevel({ ...editingLevel, order: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingLevel.active ?? true}
                onChange={(e) => setEditingLevel({ ...editingLevel, active: e.target.checked })}
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Classe proposée à l’inscription</span>
            </label>
            <div className="flex justify-end gap-1.5 pt-1.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingLevel(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* NEW TRAINER MODAL */}
      <MotionModal
        open={Boolean(newTrainer)}
        onClose={() => setNewTrainer(null)}
        labelledBy="trainer-modal-title"
        maxWidthClass="max-w-md"
        compact
      >
        {newTrainer && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminSaveTrainer(newTrainer as Trainer);
              if (ok) {
                setNewTrainer(null);
              }
            }}
            className="space-y-2"
          >
            <h2 id="trainer-modal-title" className="font-display text-lg font-bold text-[#1E3A8A]">
              {trainers.some((t) => t.id === newTrainer.id)
                ? 'Modifier le formateur'
                : 'Ajouter un formateur'}
            </h2>
            <input
              required
              minLength={2}
              maxLength={120}
              type="text"
              placeholder="Nom complet"
              value={newTrainer.fullName || ''}
              onChange={(e) => setNewTrainer({ ...newTrainer, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
            />
            <input
              maxLength={200}
              type="email"
              placeholder="Email (optionnel)"
              value={newTrainer.email || ''}
              onChange={(e) => setNewTrainer({ ...newTrainer, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
            />
            <input
              required
              minLength={6}
              maxLength={30}
              type="tel"
              placeholder="Téléphone"
              value={newTrainer.phone || ''}
              onChange={(e) => setNewTrainer({ ...newTrainer, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
            />
            <input
              required
              minLength={2}
              maxLength={120}
              type="text"
              placeholder="Spécialité (ex: Mathématiques & Physique)"
              value={newTrainer.specialty || ''}
              onChange={(e) => setNewTrainer({ ...newTrainer, specialty: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
            />
            <input
              required
              minLength={2}
              maxLength={120}
              type="text"
              placeholder="Secteur géographique"
              value={newTrainer.cityZone || ''}
              onChange={(e) => setNewTrainer({ ...newTrainer, cityZone: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
            />
            {registeredUsers.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">
                  Compte connecté associé (optionnel, pour accès Formateur)
                </label>
                <select
                  value={newTrainer.userId || ''}
                  onChange={(e) => setNewTrainer({ ...newTrainer, userId: e.target.value || undefined })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="">Aucun compte lié pour l’instant</option>
                  {registeredUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newTrainer.active ?? true}
                onChange={(e) => setNewTrainer({ ...newTrainer, active: e.target.checked })}
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Formateur actif</span>
            </label>
            <div className="flex justify-end gap-1.5 pt-1.5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setNewTrainer(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* QUICK DIRECT ENROLLMENT MODAL (PHONE / WHATSAPP LEAD) */}
      <MotionModal
        open={Boolean(quickEnrollDraft)}
        onClose={() => setQuickEnrollDraft(null)}
        labelledBy="quick-enroll-title"
        maxWidthClass="max-w-lg"
        compact
      >
        {quickEnrollDraft && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const targetCourses = courses.filter((c) =>
                quickEnrollDraft.courseIds.includes(c.id)
              );
              if (targetCourses.length === 0) {
                addToast('error', 'Veuillez sélectionner au moins une formation.');
                return;
              }
              setQuickEnrollSaving(true);
              const created = await createMultiEnrollmentFlow({
                firstName: quickEnrollDraft.firstName,
                lastName: quickEnrollDraft.lastName,
                phone: quickEnrollDraft.phone,
                schoolLevel: quickEnrollDraft.schoolLevel,
                courses: targetCourses,
                address: quickEnrollDraft.address.trim() || 'À préciser par téléphone',
                preferredSchedule: quickEnrollDraft.preferredSchedule.trim() || 'À convenir',
                contactEmail: quickEnrollDraft.contactEmail || undefined,
                asClientLead: true,
              });
              setQuickEnrollSaving(false);
              if (created && created.length > 0) {
                setQuickEnrollDraft(null);
                setTab('enrollments');
                setEnrollSubTab('dossiers');
              }
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="quick-enroll-title" className="font-display text-lg font-bold text-[#1E3A8A] leading-tight">
                  Nouvelle inscription directe
                </h2>
                <p className="text-[11px] text-slate-500">
                  Enregistrez rapidement un élève ou client reçu par téléphone ou WhatsApp.
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setQuickEnrollDraft(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="qe-first" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Prénom
                </label>
                <input
                  id="qe-first"
                  required
                  minLength={2}
                  maxLength={60}
                  type="text"
                  placeholder="Ex : Moussa"
                  value={quickEnrollDraft.firstName}
                  onChange={(e) =>
                    setQuickEnrollDraft({ ...quickEnrollDraft, firstName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="qe-last" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Nom
                </label>
                <input
                  id="qe-last"
                  required
                  minLength={2}
                  maxLength={60}
                  type="text"
                  placeholder="Ex : Koné"
                  value={quickEnrollDraft.lastName}
                  onChange={(e) =>
                    setQuickEnrollDraft({ ...quickEnrollDraft, lastName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="qe-phone" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Téléphone / WhatsApp <span className="text-red-600">*</span> (obligatoire)
                </label>
                <input
                  id="qe-phone"
                  required
                  minLength={8}
                  maxLength={30}
                  type="tel"
                  inputMode="tel"
                  placeholder="+223 70 00 00 00"
                  value={quickEnrollDraft.phone}
                  onChange={(e) =>
                    setQuickEnrollDraft({ ...quickEnrollDraft, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="qe-level" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Classe / Niveau
                </label>
                <select
                  id="qe-level"
                  required
                  value={quickEnrollDraft.schoolLevel}
                  onChange={(e) =>
                    setQuickEnrollDraft({ ...quickEnrollDraft, schoolLevel: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  {sortedLevels
                    .filter((l) => l.active)
                    .map((lvl) => (
                      <option key={lvl.id} value={lvl.name}>
                        {lvl.name}
                      </option>
                    ))}
                  <option value="Formation Pro">Formation Pro</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="block text-xs font-medium text-slate-600">
                  Formation(s) choisie(s) ({quickEnrollDraft.courseIds.length})
                </span>
                {quickEnrollDraft.courseIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuickEnrollDraft({ ...quickEnrollDraft, courseIds: [] })}
                    className="text-[11px] font-medium text-slate-500 hover:text-red-600"
                  >
                    Tout décocher
                  </button>
                )}
              </div>
              <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100 bg-white">
                {courses.map((c) => {
                  const checked = quickEnrollDraft.courseIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                        checked ? 'bg-blue-50/70 text-[#1E3A8A] font-semibold' : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const nextIds = checked
                              ? quickEnrollDraft.courseIds.filter((id) => id !== c.id)
                              : [...quickEnrollDraft.courseIds, c.id];
                            setQuickEnrollDraft({ ...quickEnrollDraft, courseIds: nextIds });
                          }}
                          className="rounded border-slate-300 text-[#1E3A8A]"
                        />
                        <span className="truncate">{c.title}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-[11px] text-slate-500">
                        {formatCurrency(c.price, settings.currency)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="qe-addr" className="block text-xs font-medium text-slate-600 mb-0.5">
                Quartier & Adresse à domicile (optionnel)
              </label>
              <input
                id="qe-addr"
                maxLength={250}
                type="text"
                placeholder="Ex : Cocody Angré (ou laisser vide)"
                value={quickEnrollDraft.address}
                onChange={(e) =>
                  setQuickEnrollDraft({ ...quickEnrollDraft, address: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="qe-sched" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Horaires souhaités
                </label>
                <input
                  id="qe-sched"
                  maxLength={120}
                  type="text"
                  value={quickEnrollDraft.preferredSchedule}
                  onChange={(e) =>
                    setQuickEnrollDraft({
                      ...quickEnrollDraft,
                      preferredSchedule: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="qe-email" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Email (optionnel)
                </label>
                <input
                  id="qe-email"
                  type="email"
                  maxLength={200}
                  placeholder="client@exemple.com"
                  value={quickEnrollDraft.contactEmail}
                  onChange={(e) =>
                    setQuickEnrollDraft({ ...quickEnrollDraft, contactEmail: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuickEnrollDraft(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={quickEnrollSaving}
                className="rounded-lg bg-[#F97316] hover:bg-orange-600 disabled:opacity-60 px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                {quickEnrollSaving ? 'Enregistrement...' : 'Enregistrer l’inscription'}
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT USER MODAL */}
      <MotionModal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        labelledBy="edit-user-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingUser && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminUpdateUser(editingUser.uid, {
                displayName: editingUser.displayName,
                email: editingUser.email,
                phone: editingUser.phone,
                address: editingUser.address,
              });
              if (ok) setEditingUser(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-user-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                Modifier la personne inscrite
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom complet</label>
              <input
                required
                minLength={2}
                maxLength={120}
                type="text"
                value={editingUser.displayName}
                onChange={(e) => setEditingUser({ ...editingUser, displayName: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Email</label>
              <input
                required
                type="email"
                maxLength={200}
                value={editingUser.email}
                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Téléphone</label>
                <input
                  type="text"
                  maxLength={30}
                  value={editingUser.phone || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">
                  Rôle (non modifiable)
                </label>
                <div className="flex items-center gap-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span>{ROLE_LABELS[editingUser.role]}</span>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Adresse</label>
              <input
                type="text"
                maxLength={250}
                value={editingUser.address || ''}
                onChange={(e) => setEditingUser({ ...editingUser, address: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT CHILD MODAL */}
      <MotionModal
        open={Boolean(editingChild)}
        onClose={() => setEditingChild(null)}
        labelledBy="edit-child-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingChild && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminUpdateChild(editingChild.id, {
                firstName: editingChild.firstName,
                lastName: editingChild.lastName,
                birthDate: editingChild.birthDate,
                schoolLevel: editingChild.schoolLevel,
              });
              if (ok) setEditingChild(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-child-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                Modifier l’élève / apprenant
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingChild(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Prénom</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  type="text"
                  value={editingChild.firstName}
                  onChange={(e) => setEditingChild({ ...editingChild, firstName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom</label>
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  type="text"
                  value={editingChild.lastName}
                  onChange={(e) => setEditingChild({ ...editingChild, lastName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Date de naissance</label>
                <input
                  required
                  maxLength={20}
                  type="text"
                  value={editingChild.birthDate}
                  onChange={(e) => setEditingChild({ ...editingChild, birthDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Classe / Niveau</label>
                <input
                  required
                  maxLength={60}
                  type="text"
                  value={editingChild.schoolLevel}
                  onChange={(e) => setEditingChild({ ...editingChild, schoolLevel: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingChild(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT ENROLLMENT MODAL */}
      <MotionModal
        open={Boolean(editingEnrollment)}
        onClose={() => setEditingEnrollment(null)}
        labelledBy="edit-enr-title"
        maxWidthClass="max-w-2xl"
        compact
      >
        {editingEnrollment && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const matchedTrainer = trainers.find((t) => t.id === editingEnrollment.trainerId);
              const matchedCourse = courses.find((c) => c.id === editingEnrollment.courseId);
              const totalSessions = Math.max(1, Number(editingEnrollment.totalSessions) || 1);
              const completedSessions = Math.max(
                0,
                Math.min(totalSessions, Number(editingEnrollment.completedSessions) || 0)
              );
              const progressPercent = Math.max(
                0,
                Math.min(100, Number(editingEnrollment.progressPercent) || 0)
              );
              const ok = await adminEditEnrollment(editingEnrollment.id, {
                childName: editingEnrollment.childName,
                parentName: editingEnrollment.parentName,
                parentEmail: editingEnrollment.parentEmail,
                phone: editingEnrollment.phone,
                address: editingEnrollment.address,
                preferredSchedule: editingEnrollment.preferredSchedule,
                courseId: editingEnrollment.courseId,
                courseTitle: matchedCourse?.title || editingEnrollment.courseTitle,
                amount: Number(editingEnrollment.amount),
                status: editingEnrollment.status,
                paymentStatus: editingEnrollment.paymentStatus,
                paymentMethod: editingEnrollment.paymentMethod,
                trainerId: matchedTrainer ? matchedTrainer.id : '',
                trainerUserId: matchedTrainer ? matchedTrainer.userId || matchedTrainer.id : '',
                trainerName: matchedTrainer ? matchedTrainer.fullName : '',
                completedSessions,
                totalSessions,
                progressPercent,
                trainerNotes: editingEnrollment.trainerNotes || '',
              });
              if (ok) setEditingEnrollment(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-enr-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                Modifier l’inscription
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingEnrollment(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom de l’élève</label>
                <input
                  required
                  minLength={2}
                  maxLength={160}
                  type="text"
                  value={editingEnrollment.childName}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, childName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom du parent / demandeur</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingEnrollment.parentName}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, parentName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Email</label>
                <input
                  required
                  type="email"
                  maxLength={200}
                  value={editingEnrollment.parentEmail}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, parentEmail: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Téléphone</label>
                <input
                  required
                  minLength={6}
                  maxLength={30}
                  type="text"
                  value={editingEnrollment.phone}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Formation</label>
                <select
                  value={editingEnrollment.courseId}
                  onChange={(e) => {
                    const c = courses.find((x) => x.id === e.target.value);
                    setEditingEnrollment({
                      ...editingEnrollment,
                      courseId: e.target.value,
                      courseTitle: c?.title || editingEnrollment.courseTitle,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                  {!courses.some((c) => c.id === editingEnrollment.courseId) && (
                    <option value={editingEnrollment.courseId}>{editingEnrollment.courseTitle}</option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Formateur assigné</label>
                <select
                  value={editingEnrollment.trainerId || ''}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, trainerId: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="">Non assigné</option>
                  {trainers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Adresse</label>
                <input
                  required
                  minLength={5}
                  maxLength={300}
                  type="text"
                  value={editingEnrollment.address}
                  onChange={(e) =>
                    setEditingEnrollment({ ...editingEnrollment, address: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Horaires préférés</label>
                <input
                  required
                  minLength={3}
                  maxLength={200}
                  type="text"
                  value={editingEnrollment.preferredSchedule}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      preferredSchedule: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Statut</label>
                <select
                  value={editingEnrollment.status}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      status: e.target.value as EnrollmentStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="en_attente">En attente</option>
                  <option value="confirmee">Confirmée</option>
                  <option value="en_cours">En cours</option>
                  <option value="terminee">Terminée</option>
                  <option value="refusee">Refusée</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Paiement</label>
                <select
                  value={editingEnrollment.paymentStatus}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      paymentStatus: e.target.value as PaymentStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="en_attente">En attente</option>
                  <option value="paye">Payé</option>
                  <option value="echoue">Échoué</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Méthode</label>
                <select
                  value={editingEnrollment.paymentMethod}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      paymentMethod: e.target.value as PaymentMethod,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="especes">Espèces</option>
                  <option value="mobile_money">Mobile Money</option>
                  <option value="carte">Carte</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">
                  Montant ({settings.currency})
                </label>
                <input
                  required
                  type="number"
                  min={0}
                  max={10000000}
                  value={editingEnrollment.amount}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      amount: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Séances faites</label>
                <input
                  required
                  type="number"
                  min={0}
                  max={200}
                  value={editingEnrollment.completedSessions}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      completedSessions: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Total séances</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={200}
                  value={editingEnrollment.totalSessions}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      totalSessions: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Progression (%)</label>
                <input
                  required
                  type="number"
                  min={0}
                  max={100}
                  value={editingEnrollment.progressPercent}
                  onChange={(e) =>
                    setEditingEnrollment({
                      ...editingEnrollment,
                      progressPercent: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Notes formateur</label>
              <textarea
                rows={2}
                maxLength={1000}
                value={editingEnrollment.trainerNotes || ''}
                onChange={(e) =>
                  setEditingEnrollment({ ...editingEnrollment, trainerNotes: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>

            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingEnrollment(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT SESSION MODAL */}
      <MotionModal
        open={Boolean(editingSession)}
        onClose={() => setEditingSession(null)}
        labelledBy="edit-session-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingSession && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminUpdateSession(editingSession.id, {
                sessionNumber: editingSession.sessionNumber,
                scheduledDate: editingSession.scheduledDate,
                status: editingSession.status,
                summary: editingSession.summary || '',
              });
              if (ok) setEditingSession(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-session-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                Modifier la séance
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingSession(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">N° Séance</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={200}
                  value={editingSession.sessionNumber}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      sessionNumber: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Statut</label>
                <select
                  value={editingSession.status}
                  onChange={(e) =>
                    setEditingSession({
                      ...editingSession,
                      status: e.target.value as SessionStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="planifiee">Planifiée</option>
                  <option value="effectuee">Effectuée</option>
                  <option value="annulee">Annulée</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Date prévue / réalisée</label>
              <input
                required
                minLength={4}
                maxLength={40}
                type="text"
                value={editingSession.scheduledDate}
                onChange={(e) =>
                  setEditingSession({ ...editingSession, scheduledDate: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Compte-rendu</label>
              <textarea
                rows={2}
                maxLength={500}
                value={editingSession.summary || ''}
                onChange={(e) =>
                  setEditingSession({ ...editingSession, summary: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingSession(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT TEACHER APPLICATION MODAL */}
      <MotionModal
        open={Boolean(editingTeacherApp)}
        onClose={() => setEditingTeacherApp(null)}
        labelledBy="edit-tapp-title"
        maxWidthClass="max-w-lg"
        compact
      >
        {editingTeacherApp && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminUpdateTeacherApplication(editingTeacherApp.id, {
                fullName: editingTeacherApp.fullName,
                phone: editingTeacherApp.phone,
                email: editingTeacherApp.email,
                specialty: editingTeacherApp.specialty,
                teachingTracks: editingTeacherApp.teachingTracks,
                cityZone: editingTeacherApp.cityZone,
                experience: editingTeacherApp.experience,
                availability: editingTeacherApp.availability,
                status: editingTeacherApp.status,
              });
              if (ok) setEditingTeacherApp(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-tapp-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A]">
                Modifier la candidature enseignant
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingTeacherApp(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom complet</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingTeacherApp.fullName}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, fullName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Téléphone</label>
                <input
                  required
                  minLength={6}
                  maxLength={30}
                  type="text"
                  value={editingTeacherApp.phone}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, phone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Email</label>
                <input
                  type="email"
                  maxLength={200}
                  value={editingTeacherApp.email || ''}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, email: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Statut</label>
                <select
                  value={editingTeacherApp.status}
                  onChange={(e) =>
                    setEditingTeacherApp({
                      ...editingTeacherApp,
                      status: e.target.value as TeacherApplicationStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="en_attente">En attente</option>
                  <option value="acceptee">Acceptée</option>
                  <option value="refusee">Refusée</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Spécialité</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingTeacherApp.specialty}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, specialty: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Parcours</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingTeacherApp.teachingTracks}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, teachingTracks: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Zone</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingTeacherApp.cityZone}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, cityZone: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Disponibilités</label>
                <input
                  required
                  minLength={2}
                  maxLength={200}
                  type="text"
                  value={editingTeacherApp.availability}
                  onChange={(e) =>
                    setEditingTeacherApp({ ...editingTeacherApp, availability: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Expérience</label>
              <textarea
                required
                minLength={2}
                maxLength={300}
                rows={2}
                value={editingTeacherApp.experience}
                onChange={(e) =>
                  setEditingTeacherApp({ ...editingTeacherApp, experience: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingTeacherApp(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT CERTIFICATE MODAL */}
      <MotionModal
        open={Boolean(editingCertificate)}
        onClose={() => setEditingCertificate(null)}
        labelledBy="edit-cert-title"
        maxWidthClass="max-w-md"
        compact
      >
        {editingCertificate && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminUpdateCertificate(editingCertificate.certificateNumber, {
                childName: editingCertificate.childName,
                courseTitle: editingCertificate.courseTitle,
                trainerName: editingCertificate.trainerName,
                issuedAtLabel: editingCertificate.issuedAtLabel,
                valid: editingCertificate.valid,
              });
              if (ok) setEditingCertificate(null);
            }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 id="edit-cert-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A] leading-tight">
                  Modifier le certificat
                </h2>
                <p className="text-[11px] font-mono text-slate-500">
                  {editingCertificate.certificateNumber}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingCertificate(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Nom de l’apprenant</label>
              <input
                required
                minLength={2}
                maxLength={160}
                type="text"
                value={editingCertificate.childName}
                onChange={(e) =>
                  setEditingCertificate({ ...editingCertificate, childName: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-0.5">Formation</label>
              <input
                required
                minLength={3}
                maxLength={140}
                type="text"
                value={editingCertificate.courseTitle}
                onChange={(e) =>
                  setEditingCertificate({ ...editingCertificate, courseTitle: e.target.value })
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Formateur</label>
                <input
                  required
                  minLength={2}
                  maxLength={120}
                  type="text"
                  value={editingCertificate.trainerName}
                  onChange={(e) =>
                    setEditingCertificate({ ...editingCertificate, trainerName: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-0.5">Date d’émission</label>
                <input
                  required
                  minLength={4}
                  maxLength={40}
                  type="text"
                  value={editingCertificate.issuedAtLabel}
                  onChange={(e) =>
                    setEditingCertificate({
                      ...editingCertificate,
                      issuedAtLabel: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingCertificate.valid}
                onChange={(e) =>
                  setEditingCertificate({ ...editingCertificate, valid: e.target.checked })
                }
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Certificat valide</span>
            </label>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingCertificate(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* EDIT FAQ MODAL */}
      <MotionModal
        open={Boolean(editingFaq)}
        onClose={() => setEditingFaq(null)}
        labelledBy="edit-faq-title"
        maxWidthClass="max-w-lg"
        compact
      >
        {editingFaq && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await adminSaveFaq(editingFaq);
              if (ok) setEditingFaq(null);
            }}
            className="space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-faq-title" className="font-display text-base sm:text-lg font-bold text-[#1E3A8A] leading-tight">
                Modifier la question FAQ
              </h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEditingFaq(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="edit-faq-question" className="block text-xs font-medium text-slate-600 mb-0.5">
                Question *
              </label>
              <input
                id="edit-faq-question"
                required
                minLength={5}
                maxLength={240}
                type="text"
                value={editingFaq.question}
                onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[38px]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="edit-faq-category" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Thème (optionnel)
                </label>
                <input
                  id="edit-faq-category"
                  maxLength={60}
                  type="text"
                  placeholder="Ex : Tarifs, Organisation..."
                  value={editingFaq.category || ''}
                  onChange={(e) =>
                    setEditingFaq({ ...editingFaq, category: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[38px]"
                />
              </div>
              <div>
                <label htmlFor="edit-faq-order" className="block text-xs font-medium text-slate-600 mb-0.5">
                  Ordre d’affichage
                </label>
                <input
                  id="edit-faq-order"
                  required
                  type="number"
                  min={0}
                  max={1000}
                  value={editingFaq.order}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setEditingFaq({
                      ...editingFaq,
                      order: Number.isFinite(parsed) && parsed >= 0 ? Math.min(1000, parsed) : 0,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm min-h-[38px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-faq-answer" className="block text-xs font-medium text-slate-600 mb-0.5">
                Réponse *
              </label>
              <textarea
                id="edit-faq-answer"
                required
                minLength={5}
                maxLength={2000}
                rows={4}
                value={editingFaq.answer}
                onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={editingFaq.active}
                onChange={(e) => setEditingFaq({ ...editingFaq, active: e.target.checked })}
                className="accent-[#1E3A8A] w-4 h-4"
              />
              <span>Visible sur la page d’accueil</span>
            </label>

            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingFaq(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E3A8A] hover:bg-blue-900 px-4 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                Enregistrer
              </button>
            </div>
          </form>
        )}
      </MotionModal>

      {/* CONFIRM DELETE MODAL */}
      <MotionModal
        open={Boolean(confirmDelete)}
        onClose={() => !deleteBusy && setConfirmDelete(null)}
        labelledBy="confirm-delete-title"
        maxWidthClass="max-w-sm"
        compact
      >
        {confirmDelete && (
          <div className="space-y-2.5">
            <h2 id="confirm-delete-title" className="font-display text-base sm:text-lg font-bold text-red-700 leading-tight">
              {confirmDelete.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">{confirmDelete.description}</p>
            <div className="flex justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={async () => {
                  setDeleteBusy(true);
                  await confirmDelete.onConfirm();
                  setDeleteBusy(false);
                  setConfirmDelete(null);
                }}
                className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white"
              >
                {deleteBusy ? 'Suppression...' : 'Supprimer'}
              </button>
            </div>
          </div>
        )}
      </MotionModal>
    </MotionPage>
  );
}
