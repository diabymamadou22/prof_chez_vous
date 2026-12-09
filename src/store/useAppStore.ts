import { create } from 'zustand';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import {
  createCertificateDoc,
  createEnrollmentWithChildBatch,
  createMultiEnrollmentsBatch,
  createNotificationDoc,
  createSessionDoc,
  createTeacherApplicationDoc,
  deleteCategoryDoc,
  deleteCertificateDoc,
  deleteChildDoc,
  deleteCourseDoc,
  deleteEnrollmentDoc,
  deleteFaqDoc,
  deleteSchoolLevelDoc,
  deleteSessionDoc,
  deleteTeacherApplicationDoc,
  deleteTrainerDoc,
  deleteUserDoc,
  markNotificationReadDoc,
  saveCategoryDoc,
  saveCourseDoc,
  saveFaqDoc,
  saveSchoolLevelDoc,
  saveSiteSettingsDoc,
  saveTrainerDoc,
  seedInitialCoursesIfEmpty,
  seedInitialFaqsIfEmpty,
  subscribeCategories,
  subscribeFaqs,
  subscribePublicCourses,
  subscribeRoleCollections,
  subscribeSchoolLevels,
  subscribeSiteSettings,
  updateCertificateDoc,
  updateChildDoc,
  updateEnrollmentDoc,
  updateSessionDoc,
  updateTeacherApplicationDoc,
  updateTeacherApplicationStatusDoc,
  updateLeadEnrollmentsContactDoc,
  updateUserDoc,
  upsertUserProfile,
} from '../services/firestoreApi';
import {
  SEED_CATEGORIES,
  SEED_CERTIFICATES,
  SEED_CHILDREN,
  SEED_COURSES,
  SEED_DEMO_USERS,
  SEED_ENROLLMENTS,
  SEED_FAQS,
  SEED_NOTIFICATIONS,
  SEED_REGISTERED_USERS,
  SEED_SCHOOL_LEVELS,
  SEED_SESSIONS,
  SEED_SETTINGS,
  SEED_TEACHER_APPLICATIONS,
  SEED_TRAINERS,
} from '../data/seedData';
import type {
  AppNotification,
  AppUser,
  Category,
  CertificateRecord,
  ChildProfile,
  Course,
  Enrollment,
  EnrollmentStatus,
  FaqItem,
  PaymentMethod,
  PaymentStatus,
  SchoolLevel,
  SiteSettings,
  TeacherApplication,
  Trainer,
  TrainingSession,
  UserRole,
} from '../types/domain';
import {
  calculateProgressPercent,
  createNumericApplicantId,
  createUniqueId,
  generateCertificateNumber,
  getStatusLabel,
  isValidPhoneNumber,
} from '../utils/businessRules';
import {
  clearOfflineLivePrivateData,
  enqueueOfflineAdminAction,
  enqueueOfflineEnrollment,
  enqueueOfflineTeacherApplication,
  enqueueOfflineTrainerAction,
  getTotalOfflinePendingCount,
  loadOfflineAdminActionQueue,
  loadOfflineLiveSnapshot,
  loadOfflineQueue,
  loadOfflineTeacherQueue,
  loadOfflineTrainerActionQueue,
  removeOfflineAdminAction,
  removeOfflineQueueItem,
  removeOfflineTeacherQueueItem,
  removeOfflineTrainerAction,
  saveOfflineLiveSnapshot,
  type OfflineAdminAction,
} from '../utils/offlineQueue';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface SandboxState {
  registeredUsers: AppUser[];
  children: ChildProfile[];
  categories: Category[];
  schoolLevels: SchoolLevel[];
  courses: Course[];
  faqs: FaqItem[];
  trainers: Trainer[];
  teacherApplications: TeacherApplication[];
  enrollments: Enrollment[];
  sessions: TrainingSession[];
  certificates: CertificateRecord[];
  notifications: AppNotification[];
  settings: SiteSettings;
}

const SANDBOX_STORAGE_KEY = 'savoirchezvous_sandbox_v2';
const LEGACY_DEMO_ROLE_KEY = 'savoirchezvous_demo_role_v1';

if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem(LEGACY_DEMO_ROLE_KEY);
  } catch {
    // ignore storage errors
  }
}

function loadSandboxState(): SandboxState {
  const defaults: SandboxState = {
    registeredUsers: SEED_REGISTERED_USERS,
    children: SEED_CHILDREN,
    categories: SEED_CATEGORIES,
    schoolLevels: SEED_SCHOOL_LEVELS,
    courses: SEED_COURSES,
    faqs: SEED_FAQS,
    trainers: SEED_TRAINERS,
    teacherApplications: SEED_TEACHER_APPLICATIONS,
    enrollments: SEED_ENROLLMENTS,
    sessions: SEED_SESSIONS,
    certificates: SEED_CERTIFICATES,
    notifications: SEED_NOTIFICATIONS,
    settings: SEED_SETTINGS,
  };
  try {
    const raw = localStorage.getItem(SANDBOX_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SandboxState>;
      return {
        registeredUsers:
          parsed.registeredUsers && parsed.registeredUsers.length > 0
            ? parsed.registeredUsers
            : defaults.registeredUsers,
        children: parsed.children ?? defaults.children,
        categories:
          parsed.categories && parsed.categories.length > 0
            ? parsed.categories
            : defaults.categories,
        schoolLevels:
          parsed.schoolLevels && parsed.schoolLevels.length > 0
            ? parsed.schoolLevels
            : defaults.schoolLevels,
        courses: parsed.courses ?? defaults.courses,
        faqs: parsed.faqs ?? defaults.faqs,
        trainers: parsed.trainers ?? defaults.trainers,
        teacherApplications: parsed.teacherApplications ?? defaults.teacherApplications,
        enrollments: parsed.enrollments ?? defaults.enrollments,
        sessions: parsed.sessions ?? defaults.sessions,
        certificates: parsed.certificates ?? defaults.certificates,
        notifications: parsed.notifications ?? defaults.notifications,
        settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function saveSandboxState(state: SandboxState) {
  try {
    localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function isTransientNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('client is offline') ||
    msg.includes('could not reach') ||
    msg.includes('network') ||
    msg.includes('failed to fetch')
  );
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine;
}

function formatActionError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
    return `${fallback} Vérifiez que vous êtes connecté avec un compte autorisé et que les champs respectent les longueurs requises.`;
  }
  if (isTransientNetworkError(error)) {
    return 'Connexion instable ou hors ligne. Vos modifications seront synchronisées automatiquement.';
  }
  return error.message || fallback;
}

interface AppStore {
  authReady: boolean;
  isLiveFirebase: boolean;
  isDemoMode: boolean;
  claimedTrainerId: string | null;
  user: AppUser | null;
  registeredUsers: AppUser[];
  categories: Category[];
  schoolLevels: SchoolLevel[];
  courses: Course[];
  faqs: FaqItem[];
  children: ChildProfile[];
  trainers: Trainer[];
  teacherApplications: TeacherApplication[];
  enrollments: Enrollment[];
  sessions: TrainingSession[];
  certificates: CertificateRecord[];
  notifications: AppNotification[];
  settings: SiteSettings;
  draftCourseIds: string[];
  toasts: ToastItem[];
  pendingSyncCount: number;

  init: () => () => void;
  syncOfflineQueue: () => Promise<number>;
  addToast: (type: ToastItem['type'], message: string) => void;
  removeToast: (id: string) => void;
  toggleDraftCourseId: (courseId: string) => void;
  setDraftCourseIds: (courseIds: string[]) => void;
  clearDraftCourseIds: () => void;

  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    phone: string;
  }) => Promise<boolean>;
  logout: () => Promise<void>;

  createMultiEnrollmentFlow: (input: {
    firstName: string;
    lastName: string;
    birthDate?: string;
    schoolLevel: string;
    courses: Course[];
    address: string;
    preferredSchedule: string;
    phone: string;
    contactEmail?: string;
    paymentMethod?: PaymentMethod;
    asClientLead?: boolean;
  }) => Promise<Enrollment[] | null>;

  submitTeacherApplication: (input: {
    fullName: string;
    phone: string;
    email?: string;
    specialty: string;
    teachingTracks: string;
    cityZone: string;
    experience: string;
    availability: string;
  }) => Promise<TeacherApplication | null>;

  trainerMarkSessionDone: (enrollmentId: string, summary: string) => Promise<boolean>;
  trainerUpdateProgress: (enrollmentId: string, progressPercent: number, notes: string) => Promise<boolean>;
  trainerCompleteTraining: (enrollmentId: string, notes: string) => Promise<CertificateRecord | null>;

  adminUpdateEnrollment: (
    enrollmentId: string,
    updates: {
      status?: EnrollmentStatus;
      paymentStatus?: PaymentStatus;
      trainerId?: string;
    }
  ) => Promise<boolean>;
  adminEditEnrollment: (enrollmentId: string, updates: Partial<Enrollment>) => Promise<boolean>;
  adminDeleteEnrollment: (enrollmentId: string) => Promise<boolean>;
  adminUpdateSession: (
    sessionId: string,
    updates: Partial<Pick<TrainingSession, 'sessionNumber' | 'scheduledDate' | 'status' | 'summary'>>
  ) => Promise<boolean>;
  adminDeleteSession: (sessionId: string) => Promise<boolean>;
  adminGenerateCertificate: (enrollmentId: string) => Promise<CertificateRecord | null>;
  adminUpdateCertificate: (
    certNumber: string,
    updates: Partial<Pick<CertificateRecord, 'childName' | 'courseTitle' | 'trainerName' | 'issuedAtLabel' | 'valid'>>
  ) => Promise<boolean>;
  adminDeleteCertificate: (certNumber: string) => Promise<boolean>;
  adminSaveCourse: (course: Course) => Promise<boolean>;
  adminDeleteCourse: (courseId: string) => Promise<boolean>;
  adminSaveCategory: (category: Category) => Promise<boolean>;
  adminDeleteCategory: (categoryId: string) => Promise<boolean>;
  adminSaveSchoolLevel: (level: SchoolLevel) => Promise<boolean>;
  adminDeleteSchoolLevel: (levelId: string) => Promise<boolean>;
  adminUpdateUser: (
    uid: string,
    updates: Partial<Pick<AppUser, 'displayName' | 'email' | 'phone' | 'address'>>
  ) => Promise<boolean>;
  adminDeleteUser: (uid: string) => Promise<boolean>;
  adminUpdateChild: (
    childId: string,
    updates: Partial<Pick<ChildProfile, 'firstName' | 'lastName' | 'birthDate' | 'schoolLevel'>>
  ) => Promise<boolean>;
  adminDeleteChild: (childId: string) => Promise<boolean>;
  adminSaveTrainer: (trainer: Trainer) => Promise<boolean>;
  adminToggleTrainerActive: (trainerId: string) => Promise<boolean>;
  adminDeleteTrainer: (trainerId: string) => Promise<boolean>;
  adminAcceptTeacherApplication: (appId: string) => Promise<boolean>;
  adminRejectTeacherApplication: (appId: string) => Promise<boolean>;
  adminUpdateTeacherApplication: (
    appId: string,
    updates: Partial<Omit<TeacherApplication, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<boolean>;
  adminDeleteTeacherApplication: (appId: string) => Promise<boolean>;
  adminSaveFaq: (faq: FaqItem) => Promise<boolean>;
  adminToggleFaqActive: (faqId: string) => Promise<boolean>;
  adminDeleteFaq: (faqId: string) => Promise<boolean>;
  adminSeedDefaultFaqs: () => Promise<boolean>;
  adminSaveSettings: (settings: SiteSettings) => Promise<boolean>;
  adminSeedFirebaseCatalog: () => Promise<void>;
  adminCleanupDemoData: () => Promise<boolean>;
  markNotificationRead: (notifId: string) => Promise<void>;
}

const initialSandbox = loadSandboxState();
const initialLiveSnapshot = loadOfflineLiveSnapshot();
let isSyncingOffline = false;
let liveCoursesHydrated = false;
let liveCategoriesHydrated = false;
let liveLevelsHydrated = false;
let liveFaqsHydrated = false;
let firestoreBootstrapped = false;
let autoSeedAttempted = false;
let activeInitCleanup: (() => void) | null = null;

async function executeOfflineAdminAction(action: OfflineAdminAction): Promise<void> {
  switch (action.kind) {
    case 'save_course':
      await saveCourseDoc(action.course);
      return;
    case 'delete_course':
      await deleteCourseDoc(action.courseId);
      return;
    case 'save_category':
      await saveCategoryDoc(action.category);
      return;
    case 'delete_category':
      await deleteCategoryDoc(action.categoryId);
      return;
    case 'save_school_level':
      await saveSchoolLevelDoc(action.level);
      return;
    case 'delete_school_level':
      await deleteSchoolLevelDoc(action.levelId);
      return;
    case 'save_trainer':
      await saveTrainerDoc(action.trainer);
      return;
    case 'delete_trainer':
      await deleteTrainerDoc(action.trainerId);
      return;
    case 'update_enrollment':
      if (action.autoCert) {
        await createCertificateDoc(action.autoCert);
      }
      await updateEnrollmentDoc(action.enrollmentId, action.updates);
      if (action.notification) {
        try {
          await createNotificationDoc(action.notification);
        } catch {
          // non-blocking
        }
      }
      return;
    case 'delete_enrollment':
      await deleteEnrollmentDoc(action.enrollmentId);
      await Promise.allSettled(action.linkedSessionIds.map((id) => deleteSessionDoc(id)));
      return;
    case 'update_session':
      await updateSessionDoc(action.sessionId, action.updates);
      return;
    case 'delete_session':
      await deleteSessionDoc(action.sessionId);
      return;
    case 'update_certificate':
      await updateCertificateDoc(action.certNumber, action.updates);
      return;
    case 'delete_certificate':
      await deleteCertificateDoc(action.certNumber);
      await Promise.allSettled(
        action.linkedEnrollmentIds.map((id) => updateEnrollmentDoc(id, { certificateNumber: '' }))
      );
      return;
    case 'accept_teacher_app':
      await updateTeacherApplicationStatusDoc(action.appId, 'acceptee');
      await saveTrainerDoc(action.trainer);
      return;
    case 'reject_teacher_app':
      await updateTeacherApplicationStatusDoc(action.appId, 'refusee');
      return;
    case 'update_teacher_app':
      await updateTeacherApplicationDoc(action.appId, action.updates);
      return;
    case 'delete_teacher_app':
      await deleteTeacherApplicationDoc(action.appId);
      return;
    case 'update_user':
      if (action.uid.startsWith('inscrit_')) {
        await updateLeadEnrollmentsContactDoc(action.uid, action.updates);
      } else {
        await updateUserDoc(action.uid, action.updates);
      }
      return;
    case 'delete_user':
      if (!action.uid.startsWith('inscrit_')) {
        await deleteUserDoc(action.uid);
      }
      return;
    case 'update_child':
      await updateChildDoc(action.childId, action.updates);
      return;
    case 'delete_child':
      await deleteChildDoc(action.childId);
      return;
    case 'save_faq':
      await saveFaqDoc(action.faq);
      return;
    case 'delete_faq':
      await deleteFaqDoc(action.faqId);
      return;
    case 'save_settings':
      await saveSiteSettingsDoc(action.settings);
      return;
  }
}

export const useAppStore = create<AppStore>((set, get) => ({
  authReady: false,
  isLiveFirebase: false,
  isDemoMode: false,
  claimedTrainerId: null,
  user: initialLiveSnapshot?.user ?? null,
  registeredUsers: initialLiveSnapshot?.registeredUsers ?? [],
  categories:
    initialLiveSnapshot?.categories?.length
      ? initialLiveSnapshot.categories
      : initialSandbox.categories,
  schoolLevels:
    initialLiveSnapshot?.schoolLevels?.length
      ? initialLiveSnapshot.schoolLevels
      : initialSandbox.schoolLevels,
  courses:
    initialLiveSnapshot?.courses?.length
      ? initialLiveSnapshot.courses
      : initialSandbox.courses,
  faqs:
    initialLiveSnapshot?.faqs !== undefined
      ? initialLiveSnapshot.faqs
      : initialSandbox.faqs,
  children: initialLiveSnapshot?.children ?? [],
  trainers: initialLiveSnapshot?.trainers ?? [],
  teacherApplications: initialLiveSnapshot?.teacherApplications ?? [],
  enrollments: initialLiveSnapshot?.enrollments ?? [],
  sessions: initialLiveSnapshot?.sessions ?? [],
  certificates: initialLiveSnapshot?.certificates ?? [],
  notifications: initialLiveSnapshot?.notifications ?? [],
  settings: initialLiveSnapshot?.settings ?? initialSandbox.settings,
  draftCourseIds: [],
  toasts: [],
  pendingSyncCount: getTotalOfflinePendingCount(),

  syncOfflineQueue: async () => {
    if (isSyncingOffline) return 0;
    const state = get();
    if (state.isDemoMode) return 0;
    if (isBrowserOffline()) return 0;

    const queue = loadOfflineQueue();
    const teacherQueue = loadOfflineTeacherQueue();
    const trainerQueue = loadOfflineTrainerActionQueue();
    const adminQueue = loadOfflineAdminActionQueue();
    if (
      queue.length === 0 &&
      teacherQueue.length === 0 &&
      trainerQueue.length === 0 &&
      adminQueue.length === 0
    ) {
      return 0;
    }

    isSyncingOffline = true;
    try {
      let synced = 0;
      const activeUid = auth.currentUser?.uid;

      for (const item of queue) {
        try {
          const remapToUser = Boolean(activeUid && item.child.parentId.startsWith('inscrit_'));
          const childPayload = remapToUser
            ? { ...item.child, parentId: activeUid! }
            : item.child;
          const enrollmentPayload = remapToUser
            ? { ...item.enrollment, parentId: activeUid! }
            : item.enrollment;
          const notifPayload = remapToUser
            ? { ...item.notification, userId: activeUid! }
            : item.notification;

          await createEnrollmentWithChildBatch(childPayload, enrollmentPayload);
          if (activeUid) {
            try {
              await createNotificationDoc(notifPayload);
            } catch {
              // notification failure must not block enrollment sync
            }
          }
          removeOfflineQueueItem(item.id);
          synced += 1;
        } catch (error) {
          if (isTransientNetworkError(error)) {
            break;
          }
          removeOfflineQueueItem(item.id);
        }
      }

      for (const tItem of teacherQueue) {
        try {
          await createTeacherApplicationDoc(tItem.application);
          removeOfflineTeacherQueueItem(tItem.id);
          synced += 1;
        } catch (error) {
          if (isTransientNetworkError(error)) {
            break;
          }
          removeOfflineTeacherQueueItem(tItem.id);
        }
      }

      if (activeUid) {
        for (const trAction of trainerQueue) {
          try {
            if (trAction.kind === 'mark_session') {
              await createSessionDoc(trAction.session);
              await updateEnrollmentDoc(trAction.enrollmentId, trAction.enrollmentUpdates);
              try {
                await createNotificationDoc(trAction.notification);
              } catch {
                // non-blocking
              }
            } else if (trAction.kind === 'update_progress') {
              await updateEnrollmentDoc(trAction.enrollmentId, trAction.enrollmentUpdates);
            } else if (trAction.kind === 'complete_training') {
              await createCertificateDoc(trAction.certificate);
              await updateEnrollmentDoc(trAction.enrollmentId, trAction.enrollmentUpdates);
              try {
                await createNotificationDoc(trAction.notification);
              } catch {
                // non-blocking
              }
            }
            removeOfflineTrainerAction(trAction.id);
            synced += 1;
          } catch (error) {
            if (isTransientNetworkError(error)) {
              break;
            }
            removeOfflineTrainerAction(trAction.id);
          }
        }

        if (state.user?.role === 'admin') {
          for (const admAction of adminQueue) {
            try {
              await executeOfflineAdminAction(admAction);
              removeOfflineAdminAction(admAction.id);
              synced += 1;
            } catch (error) {
              if (isTransientNetworkError(error)) {
                break;
              }
              removeOfflineAdminAction(admAction.id);
            }
          }
        }
      }

      const remaining = getTotalOfflinePendingCount();
      set({ pendingSyncCount: remaining });
      if (synced > 0) {
        get().addToast('success', `${synced} modification(s) hors ligne synchronisée(s).`);
      }
      return synced;
    } finally {
      isSyncingOffline = false;
    }
  },

  addToast: (type, message) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { id, type, message }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 4500);
  },

  removeToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  toggleDraftCourseId: (courseId) => {
    set((s) => {
      const exists = s.draftCourseIds.includes(courseId);
      return {
        draftCourseIds: exists
          ? s.draftCourseIds.filter((id) => id !== courseId)
          : [...s.draftCourseIds, courseId],
      };
    });
  },

  setDraftCourseIds: (courseIds) => {
    set({ draftCourseIds: Array.from(new Set(courseIds)) });
  },

  clearDraftCourseIds: () => {
    set({ draftCourseIds: [] });
  },

  init: () => {
    if (activeInitCleanup) {
      activeInitCleanup();
      activeInitCleanup = null;
    }

    let roleUnsubs: (() => void)[] = [];

    let pendingCourses: Course[] | null = null;
    let pendingCategories: Category[] | null = null;
    let pendingLevels: SchoolLevel[] | null = null;
    let pendingFaqs: FaqItem[] | null = null;

    const unsubCourses = subscribePublicCourses(
      (liveCourses, meta) => {
        pendingCourses = liveCourses;
        if (!meta.fromCache) {
          set({ isLiveFirebase: true });
        }
        if (liveCourses.length > 0) {
          liveCoursesHydrated = true;
          firestoreBootstrapped = true;
        }
        if (get().isDemoMode) return;
        const authoritative = !meta.fromCache || liveCourses.length > 0;
        if (authoritative && (liveCourses.length > 0 || liveCoursesHydrated || firestoreBootstrapped)) {
          liveCoursesHydrated = true;
          set({ courses: liveCourses });
          saveSandboxState({ ...loadSandboxState(), courses: liveCourses });
          saveOfflineLiveSnapshot({ courses: liveCourses });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubCategories = subscribeCategories(
      (liveCategories, meta) => {
        pendingCategories = liveCategories;
        if (!meta.fromCache) {
          set({ isLiveFirebase: true });
        }
        if (liveCategories.length > 0) {
          liveCategoriesHydrated = true;
          firestoreBootstrapped = true;
        }
        if (get().isDemoMode) return;
        const authoritative = !meta.fromCache || liveCategories.length > 0;
        if (authoritative && (liveCategories.length > 0 || liveCategoriesHydrated || firestoreBootstrapped)) {
          liveCategoriesHydrated = true;
          set({ categories: liveCategories });
          saveSandboxState({ ...loadSandboxState(), categories: liveCategories });
          saveOfflineLiveSnapshot({ categories: liveCategories });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubLevels = subscribeSchoolLevels(
      (liveLevels, meta) => {
        pendingLevels = liveLevels;
        if (!meta.fromCache) {
          set({ isLiveFirebase: true });
        }
        if (liveLevels.length > 0) {
          liveLevelsHydrated = true;
          firestoreBootstrapped = true;
        }
        if (get().isDemoMode) return;
        const authoritative = !meta.fromCache || liveLevels.length > 0;
        if (authoritative && (liveLevels.length > 0 || liveLevelsHydrated || firestoreBootstrapped)) {
          liveLevelsHydrated = true;
          set({ schoolLevels: liveLevels });
          saveSandboxState({ ...loadSandboxState(), schoolLevels: liveLevels });
          saveOfflineLiveSnapshot({ schoolLevels: liveLevels });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubFaqs = subscribeFaqs(
      (liveFaqs, meta) => {
        if (!meta.fromCache) {
          set({ isLiveFirebase: true });
        }
        if (!meta.initialized) {
          // settings/faq doc not created yet: preserve initial defaults until admin edits or seeds
          pendingFaqs = null;
          return;
        }
        pendingFaqs = liveFaqs;
        liveFaqsHydrated = true;
        firestoreBootstrapped = true;
        if (get().isDemoMode) return;
        const authoritative = !meta.fromCache || liveFaqs.length > 0;
        if (authoritative) {
          set({ faqs: liveFaqs });
          saveSandboxState({ ...loadSandboxState(), faqs: liveFaqs });
          saveOfflineLiveSnapshot({ faqs: liveFaqs });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubSettings = subscribeSiteSettings((liveSettings, meta) => {
      if (!meta.fromCache) {
        set({ isLiveFirebase: true });
      }
      if (liveSettings) {
        firestoreBootstrapped = true;
      }
      if (get().isDemoMode || !liveSettings) return;
      set((s) => {
        const merged = { ...s.settings, ...liveSettings };
        const nextCourses = pendingCourses ?? s.courses;
        const nextCategories = pendingCategories ?? s.categories;
        const nextLevels = pendingLevels ?? s.schoolLevels;
        const nextFaqs = liveFaqsHydrated && pendingFaqs !== null ? pendingFaqs : s.faqs;
        saveSandboxState({
          ...loadSandboxState(),
          courses: nextCourses,
          categories: nextCategories,
          schoolLevels: nextLevels,
          faqs: nextFaqs,
          settings: merged,
        });
        saveOfflineLiveSnapshot({
          courses: nextCourses,
          categories: nextCategories,
          schoolLevels: nextLevels,
          faqs: nextFaqs,
          settings: merged,
        });
        return {
          courses: nextCourses,
          categories: nextCategories,
          schoolLevels: nextLevels,
          faqs: nextFaqs,
          settings: merged,
        };
      });
    });

    const handleOnline = () => {
      void get().syncOfflineQueue();
    };
    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!isBrowserOffline()) {
        void get().syncOfflineQueue();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('focus', handleVisibilityOrFocus);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      roleUnsubs.forEach((u) => u());
      roleUnsubs = [];

      if (fbUser) {
        localStorage.removeItem(LEGACY_DEMO_ROLE_KEY);
        const cachedLive = loadOfflineLiveSnapshot();
        const fallbackEmail = (fbUser.email || '').toLowerCase();
        const fallbackRole: UserRole =
          fallbackEmail === 'diaby607622@gmail.com' ||
          fallbackEmail === 'diabymamadou3344@gmail.com'
            ? 'admin'
            : cachedLive?.user?.uid === fbUser.uid
              ? cachedLive.user.role
              : 'parent';
        const offlineProfile: AppUser =
          cachedLive?.user?.uid === fbUser.uid
            ? { ...cachedLive.user, role: fallbackRole }
            : {
                uid: fbUser.uid,
                email: fbUser.email || '',
                displayName: fbUser.displayName || 'Utilisateur',
                role: fallbackRole,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              };

        let profile: AppUser;
        try {
          if (isBrowserOffline()) {
            profile = offlineProfile;
          } else {
            profile = await upsertUserProfile({
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.displayName || 'Utilisateur',
            });
          }
        } catch (error) {
          if (isTransientNetworkError(error)) {
            profile = offlineProfile;
          } else {
            set({ authReady: true, isLiveFirebase: true, isDemoMode: false });
            get().addToast(
              'error',
              formatActionError(error, 'Impossible de charger votre profil utilisateur.')
            );
            return;
          }
        }

        saveOfflineLiveSnapshot({ user: profile });
        set({
          authReady: true,
          isLiveFirebase: true,
          isDemoMode: false,
          user: profile,
          ...(cachedLive && cachedLive.user?.uid === fbUser.uid
            ? {
                registeredUsers: cachedLive.registeredUsers,
                children: cachedLive.children,
                enrollments: cachedLive.enrollments,
                sessions: cachedLive.sessions,
                certificates: cachedLive.certificates,
                notifications: cachedLive.notifications,
                trainers: cachedLive.trainers,
                teacherApplications: cachedLive.teacherApplications,
              }
            : {}),
        });

        if (profile.role === 'admin' && !autoSeedAttempted && !isBrowserOffline()) {
          autoSeedAttempted = true;
          void seedInitialCoursesIfEmpty(
            SEED_COURSES,
            SEED_TRAINERS,
            SEED_SETTINGS,
            SEED_CATEGORIES,
            SEED_SCHOOL_LEVELS,
            {},
            SEED_FAQS
          )
            .then((seededAll) => {
              if (!seededAll) {
                return seedInitialFaqsIfEmpty(SEED_FAQS);
              }
              return false;
            })
            .catch(() => {});
        }

        roleUnsubs = subscribeRoleCollections(profile, {
          onChildren: (children) => {
            if (!get().isDemoMode) {
              set({ children });
              saveOfflineLiveSnapshot({ children });
            }
          },
          onEnrollments: (enrollments) => {
            if (!get().isDemoMode) {
              set({ enrollments });
              saveOfflineLiveSnapshot({ enrollments });
            }
          },
          onSessions: (sessions) => {
            if (!get().isDemoMode) {
              set({ sessions });
              saveOfflineLiveSnapshot({ sessions });
            }
          },
          onCertificates: (certificates) => {
            if (!get().isDemoMode) {
              set({ certificates });
              saveOfflineLiveSnapshot({ certificates });
            }
          },
          onNotifications: (notifications) => {
            if (!get().isDemoMode) {
              set({ notifications });
              saveOfflineLiveSnapshot({ notifications });
            }
          },
          onTrainers: (trainers) => {
            if (!get().isDemoMode) {
              set({ trainers });
              saveOfflineLiveSnapshot({ trainers });
            }
          },
          onTeacherApplications: (teacherApplications) => {
            if (!get().isDemoMode) {
              set({ teacherApplications });
              saveOfflineLiveSnapshot({ teacherApplications });
            }
          },
          onUsers: (registeredUsers) => {
            if (!get().isDemoMode) {
              set({ registeredUsers });
              saveOfflineLiveSnapshot({ registeredUsers });
            }
          },
        });

        void get().syncOfflineQueue();
      } else {
        const cachedOffline = isBrowserOffline() ? loadOfflineLiveSnapshot() : null;
        if (cachedOffline?.user) {
          set({
            authReady: true,
            isLiveFirebase: true,
            isDemoMode: false,
            user: cachedOffline.user,
            registeredUsers: cachedOffline.registeredUsers,
            children: cachedOffline.children,
            trainers: cachedOffline.trainers,
            teacherApplications: cachedOffline.teacherApplications,
            enrollments: cachedOffline.enrollments,
            sessions: cachedOffline.sessions,
            certificates: cachedOffline.certificates,
            notifications: cachedOffline.notifications,
          });
        } else {
          // Public visitor mode: keep live-synced courses, categories, schoolLevels & settings untouched
          set({
            authReady: true,
            isDemoMode: false,
            user: null,
            registeredUsers: [],
            children: [],
            trainers: [],
            teacherApplications: [],
            enrollments: [],
            sessions: [],
            certificates: [],
            notifications: [],
          });
          void get().syncOfflineQueue();
        }
      }
    });

    const cleanup = () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('focus', handleVisibilityOrFocus);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
      unsubAuth();
      unsubCourses();
      unsubCategories();
      unsubLevels();
      unsubFaqs();
      unsubSettings();
      roleUnsubs.forEach((u) => u());
      if (activeInitCleanup === cleanup) {
        activeInitCleanup = null;
      }
    };
    activeInitCleanup = cleanup;
    return cleanup;
  },

  loginWithGoogle: async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      get().addToast('error', 'Connexion Google indisponible hors ligne. Utilisez un accès rapide ci-dessous.');
      return false;
    }
    try {
      await signInWithPopup(auth, googleProvider);
      get().addToast('success', 'Connexion Google réussie !');
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erreur de connexion Google';
      if (msg.includes('unauthorized-domain')) {
        get().addToast(
          'error',
          'Domaine non autorisé dans Firebase Auth. Ajoutez votre domaine Vercel dans Console Firebase > Authentication > Domaines autorisés.'
        );
      } else if (msg.includes('popup-blocked')) {
        get().addToast(
          'error',
          'La fenêtre Google a été bloquée par votre navigateur. Autorisez les popups ou connectez-vous par email.'
        );
      } else if (msg.includes('popup-closed-by-user')) {
        get().addToast('info', 'Connexion Google annulée.');
      } else {
        get().addToast('error', `Connexion impossible : ${msg}`);
      }
      return false;
    }
  },

  loginWithEmail: async (email, password) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      get().addToast('error', 'Connexion email impossible hors ligne. Utilisez un accès rapide hors ligne.');
      return false;
    }
    try {
      await signInWithEmailAndPassword(auth, email, password);
      get().addToast('success', 'Bon retour parmi nous !');
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Identifiants invalides';
      if (msg.includes('operation-not-allowed')) {
        get().addToast(
          'error',
          'Activez la méthode E-mail/Mot de passe dans la console Firebase Authentication, ou utilisez Google.'
        );
      } else if (msg.includes('too-many-requests')) {
        get().addToast('error', 'Trop de tentatives. Patientez quelques instants avant de réessayer.');
      } else {
        get().addToast('error', 'Email ou mot de passe incorrect.');
      }
      return false;
    }
  },

  registerWithEmail: async ({ email, password, displayName, phone }) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName });
      await upsertUserProfile({
        uid: cred.user.uid,
        email,
        displayName,
        phone,
        role: 'parent',
      });
      get().addToast('success', 'Compte parent créé avec succès !');
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erreur lors de la création';
      if (msg.includes('operation-not-allowed')) {
        get().addToast(
          'error',
          'Activez E-mail/Mot de passe dans Firebase Console > Authentication > Sign-in method.'
        );
      } else if (msg.includes('email-already-in-use')) {
        get().addToast('error', 'Un compte existe déjà avec cet email. Connectez-vous dans l’onglet Se connecter.');
      } else if (msg.includes('weak-password')) {
        get().addToast('error', 'Mot de passe trop court (minimum 6 caractères).');
      } else {
        get().addToast('error', `Inscription impossible : ${msg}`);
      }
      return false;
    }
  },

  logout: async () => {
    localStorage.removeItem(LEGACY_DEMO_ROLE_KEY);
    clearOfflineLivePrivateData();
    if (auth.currentUser) {
      await signOut(auth);
    }
    set({
      user: null,
      isDemoMode: false,
      children: [],
      enrollments: [],
      sessions: [],
      certificates: [],
      notifications: [],
      registeredUsers: [],
      trainers: [],
      teacherApplications: [],
    });
    get().addToast('info', 'Vous êtes déconnecté.');
  },

  createMultiEnrollmentFlow: async (input) => {
    const state = get();
    const targetCourses = Array.from(
      new Map(input.courses.map((c) => [c.id, c])).values()
    );
    if (targetCourses.length === 0) {
      state.addToast('error', 'Veuillez sélectionner au moins une formation.');
      return null;
    }
    if (!isValidPhoneNumber(input.phone)) {
      state.addToast(
        'error',
        'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire pour s’inscrire.'
      );
      return null;
    }

    const nowIso = new Date().toISOString();
    const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`.trim();
    const authUid = !state.isDemoMode ? auth.currentUser?.uid : state.user?.uid;

    const applicantUser: AppUser =
      !input.asClientLead &&
      state.user &&
      state.user.role !== 'admin' &&
      (state.isDemoMode || authUid === state.user.uid)
        ? state.user
        : {
            uid: createNumericApplicantId(),
            email: input.contactEmail?.trim() || 'contact@demande-client.fr',
            displayName: fullName,
            phone: input.phone.trim(),
            address: input.address.trim(),
            role: 'parent',
            createdAt: nowIso,
            updatedAt: nowIso,
          };

    const childId = createUniqueId('child');
    const newChild: ChildProfile = {
      id: childId,
      parentId: applicantUser.uid,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      birthDate: input.birthDate?.trim() || '2005-01-01',
      schoolLevel: input.schoolLevel.trim(),
      createdAt: nowIso,
    };

    const newEnrollments: Enrollment[] = targetCourses.map((course, idx) => ({
      id: createUniqueId('enr'),
      parentId: applicantUser.uid,
      parentName: applicantUser.displayName,
      parentEmail: input.contactEmail?.trim() || applicantUser.email,
      childId,
      childName: fullName,
      courseId: course.id,
      courseTitle: course.title,
      address: input.address.trim(),
      preferredSchedule: input.preferredSchedule.trim(),
      phone: input.phone.trim(),
      status: 'en_attente',
      paymentStatus: 'en_attente',
      paymentMethod: input.paymentMethod ?? 'especes',
      amount: course.price + (idx === 0 ? state.settings.homeFee || 0 : 0),
      progressPercent: 0,
      completedSessions: 0,
      totalSessions: course.sessionsCount,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    const courseTitlesLabel = targetCourses.map((c) => c.title).join(', ');
    const newNotif: AppNotification = {
      id: createUniqueId('notif'),
      userId: applicantUser.uid,
      title:
        newEnrollments.length > 1
          ? `${newEnrollments.length} demandes d’inscription enregistrées`
          : 'Demande d’inscription enregistrée',
      message: `La demande pour ${fullName} (${courseTitlesLabel}) a bien été transmise. Notre équipe vous contactera rapidement.`,
      read: false,
      createdAt: nowIso,
    };

    if (state.isDemoMode) {
      const existingSandbox = loadSandboxState();
      const userExists = existingSandbox.registeredUsers.some((u) => u.uid === applicantUser.uid);
      const nextUsers = userExists
        ? existingSandbox.registeredUsers
        : [applicantUser, ...existingSandbox.registeredUsers];
      const nextState: SandboxState = {
        ...existingSandbox,
        registeredUsers: nextUsers,
        children: [newChild, ...state.children],
        enrollments: [...newEnrollments, ...state.enrollments],
        notifications: [newNotif, ...state.notifications],
      };
      saveSandboxState(nextState);
      set({
        registeredUsers: nextState.registeredUsers,
        children: nextState.children,
        enrollments: nextState.enrollments,
        notifications: nextState.notifications,
      });
      get().addToast(
        'success',
        newEnrollments.length > 1
          ? `${newEnrollments.length} inscriptions enregistrées (aperçu local).`
          : 'Demande enregistrée (aperçu local).'
      );
      return newEnrollments;
    }

    const isOffline = isBrowserOffline();
    if (isOffline) {
      for (const enr of newEnrollments) {
        enqueueOfflineEnrollment({
          child: newChild,
          enrollment: enr,
          notification: newNotif,
        });
      }
      if (state.user) {
        const nextChildren = [newChild, ...state.children];
        const nextEnrollments = [...newEnrollments, ...state.enrollments];
        const nextUsers = state.registeredUsers.some((u) => u.uid === applicantUser.uid)
          ? state.registeredUsers
          : [applicantUser, ...state.registeredUsers];
        saveOfflineLiveSnapshot({
          registeredUsers: nextUsers,
          children: nextChildren,
          enrollments: nextEnrollments,
        });
        set({
          registeredUsers: nextUsers,
          children: nextChildren,
          enrollments: nextEnrollments,
        });
      }
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast(
        'info',
        'Enregistrée hors ligne ! Synchronisation automatique dès le retour d’internet.'
      );
      return newEnrollments;
    }

    try {
      await createMultiEnrollmentsBatch(newChild, newEnrollments);
      if (auth.currentUser) {
        try {
          await createNotificationDoc(newNotif);
        } catch {
          // Notification failure does not block enrollment
        }
      }
      get().addToast(
        'success',
        newEnrollments.length > 1
          ? `${newEnrollments.length} demandes envoyées ! Notre équipe vous contactera très rapidement.`
          : 'Demande envoyée ! Notre équipe vous contactera très rapidement.'
      );
      return newEnrollments;
    } catch (error) {
      if (isTransientNetworkError(error)) {
        for (const enr of newEnrollments) {
          enqueueOfflineEnrollment({
            child: newChild,
            enrollment: enr,
            notification: newNotif,
          });
        }
        set({ pendingSyncCount: getTotalOfflinePendingCount() });
        get().addToast(
          'info',
          'Connexion instable : demande sauvegardée localement pour synchronisation.'
        );
        return newEnrollments;
      }
      get().addToast(
        'error',
        formatActionError(error, 'Impossible d’envoyer la demande d’inscription.')
      );
      return null;
    }
  },

  submitTeacherApplication: async (input) => {
    const state = get();
    if (!isValidPhoneNumber(input.phone)) {
      state.addToast(
        'error',
        'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire pour candidater.'
      );
      return null;
    }
    const nowIso = new Date().toISOString();
    const newApp: TeacherApplication = {
      id: createUniqueId('tapp'),
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      ...(input.email?.trim() ? { email: input.email.trim() } : {}),
      specialty: input.specialty.trim(),
      teachingTracks: input.teachingTracks.trim(),
      cityZone: input.cityZone.trim(),
      experience: input.experience.trim(),
      availability: input.availability.trim(),
      status: 'en_attente',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (state.isDemoMode) {
      const existingSandbox = loadSandboxState();
      const nextApps = [newApp, ...existingSandbox.teacherApplications];
      saveSandboxState({ ...existingSandbox, teacherApplications: nextApps });
      set({ teacherApplications: nextApps });
      get().addToast('success', 'Candidature enseignant envoyée (aperçu local).');
      return newApp;
    }

    if (isBrowserOffline()) {
      enqueueOfflineTeacherApplication(newApp);
      set({
        pendingSyncCount: getTotalOfflinePendingCount(),
      });
      get().addToast(
        'info',
        'Candidature enregistrée hors ligne ! Elle sera transmise dès le retour du réseau.'
      );
      return newApp;
    }

    try {
      await createTeacherApplicationDoc(newApp);
      get().addToast('success', 'Candidature enseignant envoyée ! L’administration vous contactera bientôt.');
      return newApp;
    } catch (error) {
      if (isTransientNetworkError(error)) {
        enqueueOfflineTeacherApplication(newApp);
        set({
          pendingSyncCount: getTotalOfflinePendingCount(),
        });
        get().addToast(
          'info',
          'Connexion instable : candidature sauvegardée localement pour synchronisation.'
        );
        return newApp;
      }
      get().addToast(
        'error',
        formatActionError(error, 'Impossible d’envoyer la candidature enseignant.')
      );
      return null;
    }
  },

  trainerMarkSessionDone: async (enrollmentId, summary) => {
    const state = get();
    const target = state.enrollments.find((e) => e.id === enrollmentId);
    if (!target) return false;

    const nextCompleted = Math.min(target.totalSessions, target.completedSessions + 1);
    const nextProgress = calculateProgressPercent(nextCompleted, target.totalSessions);
    const nextStatus: EnrollmentStatus = target.status === 'confirmee' ? 'en_cours' : target.status;
    const nowIso = new Date().toISOString();

    const resolvedTrainerId =
      state.user?.role === 'formateur'
        ? state.user.uid
        : target.trainerUserId ?? state.user?.uid ?? 'admin_uid';

    const newSession: TrainingSession = {
      id: createUniqueId('sess'),
      enrollmentId: target.id,
      parentId: target.parentId,
      trainerId: resolvedTrainerId,
      sessionNumber: nextCompleted,
      scheduledDate: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      status: 'effectuee',
      summary: summary || `Séance ${nextCompleted} réalisée à domicile avec succès.`,
      createdAt: nowIso,
    };

    const notif: AppNotification = {
      id: createUniqueId('notif'),
      userId: target.parentId,
      title: `Séance ${nextCompleted}/${target.totalSessions} effectuée`,
      message: `${target.trainerName ?? 'Votre formateur'} a validé la séance ${nextCompleted} pour ${target.childName}.`,
      read: false,
      createdAt: nowIso,
    };

    const applyOptimisticSession = () => {
      const nextEnrollments = state.enrollments.map((e) =>
        e.id === enrollmentId
          ? {
              ...e,
              completedSessions: nextCompleted,
              progressPercent: nextProgress,
              status: nextStatus,
              updatedAt: nowIso,
            }
          : e
      );
      const nextSessions = [newSession, ...state.sessions];
      const nextNotifs = [notif, ...state.notifications];
      set({
        enrollments: nextEnrollments,
        sessions: nextSessions,
        notifications: nextNotifs,
      });
      return { nextEnrollments, nextSessions, nextNotifs };
    };

    const queueTrainerSessionOffline = () => {
      const next = applyOptimisticSession();
      saveOfflineLiveSnapshot({
        enrollments: next.nextEnrollments,
        sessions: next.nextSessions,
        notifications: next.nextNotifs,
      });
      enqueueOfflineTrainerAction({
        id: newSession.id,
        kind: 'mark_session',
        enrollmentId,
        session: newSession,
        enrollmentUpdates: {
          completedSessions: nextCompleted,
          progressPercent: nextProgress,
          status: nextStatus,
        },
        notification: notif,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast(
        'info',
        `Séance ${nextCompleted} enregistrée hors ligne. Synchronisation automatique au retour du réseau.`
      );
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueTrainerSessionOffline();
      }
      try {
        await createSessionDoc(newSession);
        await updateEnrollmentDoc(enrollmentId, {
          completedSessions: nextCompleted,
          progressPercent: nextProgress,
          status: nextStatus,
        });
        try {
          await createNotificationDoc(notif);
        } catch {
          // non-blocking
        }
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueTrainerSessionOffline();
        }
        get().addToast('error', formatActionError(error, 'Échec de validation de la séance.'));
        return false;
      }
    } else {
      const next = applyOptimisticSession();
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: next.nextEnrollments,
        sessions: next.nextSessions,
        notifications: next.nextNotifs,
      };
      saveSandboxState(nextState);
    }

    get().addToast('success', `Séance ${nextCompleted} marquée comme effectuée.`);
    return true;
  },

  trainerUpdateProgress: async (enrollmentId, progressPercent, notes) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));

    const applyOptimisticProgress = () => {
      const nextEnrollments = state.enrollments.map((e) =>
        e.id === enrollmentId
          ? { ...e, progressPercent: clamped, trainerNotes: notes, status: 'en_cours' as const, updatedAt: nowIso }
          : e
      );
      set({ enrollments: nextEnrollments });
      return nextEnrollments;
    };

    const queueProgressOffline = () => {
      const nextEnrollments = applyOptimisticProgress();
      saveOfflineLiveSnapshot({ enrollments: nextEnrollments });
      enqueueOfflineTrainerAction({
        id: `prog_${enrollmentId}`,
        kind: 'update_progress',
        enrollmentId,
        enrollmentUpdates: {
          progressPercent: clamped,
          trainerNotes: notes,
          status: 'en_cours',
        },
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Progression enregistrée hors ligne. Synchro automatique au retour du réseau.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueProgressOffline();
      }
      try {
        await updateEnrollmentDoc(enrollmentId, {
          progressPercent: clamped,
          trainerNotes: notes,
          status: 'en_cours',
        });
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueProgressOffline();
        }
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer la progression.'));
        return false;
      }
    } else {
      const nextEnrollments = applyOptimisticProgress();
      const nextState: SandboxState = { ...loadSandboxState(), enrollments: nextEnrollments };
      saveSandboxState(nextState);
    }
    get().addToast('success', 'Progression pédagogique enregistrée.');
    return true;
  },

  trainerCompleteTraining: async (enrollmentId, notes) => {
    const state = get();
    const target = state.enrollments.find((e) => e.id === enrollmentId);
    if (!target) return null;

    const certNumber = target.certificateNumber || generateCertificateNumber(target.id);
    const nowIso = new Date().toISOString();
    const issuedLabel = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    const cert: CertificateRecord = {
      certificateNumber: certNumber,
      enrollmentId: target.id,
      parentId: target.parentId,
      childName: target.childName,
      courseTitle: target.courseTitle,
      trainerName: target.trainerName || state.user?.displayName || 'Formateur certifié',
      issuedAtLabel: issuedLabel,
      valid: true,
      createdAt: nowIso,
    };

    const notif: AppNotification = {
      id: createUniqueId('notif'),
      userId: target.parentId,
      title: 'Formation terminée : Certificat généré !',
      message: `${target.childName} a terminé "${target.courseTitle}". Le certificat ${certNumber} est prêt au téléchargement.`,
      read: false,
      createdAt: nowIso,
    };

    const applyOptimisticComplete = () => {
      const nextEnrollments = state.enrollments.map((e) =>
        e.id === enrollmentId
          ? {
              ...e,
              status: 'terminee' as const,
              progressPercent: 100,
              completedSessions: e.totalSessions,
              trainerNotes: notes || e.trainerNotes,
              certificateNumber: certNumber,
              updatedAt: nowIso,
            }
          : e
      );
      const existsCert = state.certificates.some((c) => c.certificateNumber === certNumber);
      const nextCerts = existsCert ? state.certificates : [cert, ...state.certificates];
      const nextNotifs = [notif, ...state.notifications];
      set({
        enrollments: nextEnrollments,
        certificates: nextCerts,
        notifications: nextNotifs,
      });
      return { nextEnrollments, nextCerts, nextNotifs };
    };

    const queueCompleteOffline = () => {
      const next = applyOptimisticComplete();
      saveOfflineLiveSnapshot({
        enrollments: next.nextEnrollments,
        certificates: next.nextCerts,
        notifications: next.nextNotifs,
      });
      enqueueOfflineTrainerAction({
        id: `complete_${enrollmentId}`,
        kind: 'complete_training',
        enrollmentId,
        certificate: cert,
        enrollmentUpdates: {
          status: 'terminee',
          progressPercent: 100,
          completedSessions: target.totalSessions,
          trainerNotes: notes || target.trainerNotes,
          certificateNumber: certNumber,
        },
        notification: notif,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Certificat ${certNumber} préparé hors ligne. Synchro automatique au retour du réseau.`);
      return cert;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueCompleteOffline();
      }
      try {
        await createCertificateDoc(cert);
        await updateEnrollmentDoc(enrollmentId, {
          status: 'terminee',
          progressPercent: 100,
          completedSessions: target.totalSessions,
          trainerNotes: notes || target.trainerNotes,
          certificateNumber: certNumber,
        });
        try {
          await createNotificationDoc(notif);
        } catch {
          // non-blocking
        }
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueCompleteOffline();
        }
        get().addToast('error', formatActionError(error, 'Impossible de générer le certificat.'));
        return null;
      }
    } else {
      const next = applyOptimisticComplete();
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: next.nextEnrollments,
        certificates: next.nextCerts,
        notifications: next.nextNotifs,
      };
      saveSandboxState(nextState);
    }

    get().addToast('success', `Formation terminée ! Certificat ${certNumber} généré.`);
    return cert;
  },

  adminUpdateEnrollment: async (enrollmentId, updates) => {
    const state = get();
    const target = state.enrollments.find((e) => e.id === enrollmentId);
    if (!target) return false;

    const clearingTrainer = updates.trainerId === '';
    const trainer =
      updates.trainerId && updates.trainerId !== ''
        ? state.trainers.find((t) => t.id === updates.trainerId)
        : undefined;

    const nowIso = new Date().toISOString();
    const nextStatus = updates.status ?? target.status;
    const isCompleting = target.status !== 'terminee' && nextStatus === 'terminee';
    const autoCertNumber = isCompleting
      ? target.certificateNumber || generateCertificateNumber(target.id)
      : target.certificateNumber;

    const autoCert: CertificateRecord | null = isCompleting && autoCertNumber
      ? {
          certificateNumber: autoCertNumber,
          enrollmentId: target.id,
          parentId: target.parentId,
          childName: target.childName,
          courseTitle: target.courseTitle,
          trainerName: trainer?.fullName || (clearingTrainer ? undefined : target.trainerName) || state.settings.directorName || 'Équipe pédagogique',
          issuedAtLabel: new Date().toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          }),
          valid: true,
          createdAt: nowIso,
        }
      : null;

    const notif: AppNotification | null = isCompleting && autoCertNumber
      ? {
          id: createUniqueId('notif'),
          userId: target.parentId,
          title: 'Certificat officiel disponible !',
          message: `Félicitations ! Le certificat de ${target.childName} pour "${target.courseTitle}" (${autoCertNumber}) est prêt au téléchargement.`,
          read: false,
          createdAt: nowIso,
        }
      : updates.status && updates.status !== target.status
        ? {
            id: createUniqueId('notif'),
            userId: target.parentId,
            title: `Statut mis à jour : ${getStatusLabel(nextStatus)}`,
            message: `L’inscription de ${target.childName} (${target.courseTitle}) est désormais "${getStatusLabel(nextStatus)}".`,
            read: false,
            createdAt: nowIso,
          }
        : trainer
          ? {
              id: createUniqueId('notif'),
              userId: target.parentId,
              title: 'Formateur assigné',
              message: `${trainer.fullName} (${trainer.specialty}) a été assigné pour accompagner ${target.childName}.`,
              read: false,
              createdAt: nowIso,
            }
          : null;

    const enrollmentPatch: Partial<Enrollment> = {
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.paymentStatus ? { paymentStatus: updates.paymentStatus } : {}),
      ...(isCompleting
        ? {
            progressPercent: 100,
            completedSessions: target.totalSessions,
            certificateNumber: autoCertNumber,
          }
        : {}),
      ...(clearingTrainer
        ? { trainerId: '', trainerUserId: '', trainerName: '' }
        : trainer
          ? {
              trainerId: trainer.id,
              trainerUserId: trainer.userId || trainer.id,
              trainerName: trainer.fullName,
            }
          : {}),
    };

    const applyLocalEnrollmentUpdate = () => {
      const nextEnrollments = state.enrollments.map((e) => {
        if (e.id !== enrollmentId) return e;
        const next: Enrollment = {
          ...e,
          status: nextStatus,
          paymentStatus: updates.paymentStatus ?? e.paymentStatus,
          ...(isCompleting
            ? {
                progressPercent: 100,
                completedSessions: e.totalSessions,
                certificateNumber: autoCertNumber,
              }
            : {}),
          ...(trainer
            ? {
                trainerId: trainer.id,
                trainerUserId: trainer.userId || trainer.id,
                trainerName: trainer.fullName,
              }
            : {}),
          updatedAt: nowIso,
        };
        if (clearingTrainer) {
          delete next.trainerId;
          delete next.trainerUserId;
          delete next.trainerName;
        }
        return next;
      });
      const nextCerts =
        autoCert && !state.certificates.some((c) => c.certificateNumber === autoCert.certificateNumber)
          ? [autoCert, ...state.certificates]
          : state.certificates;
      const nextNotifs = notif ? [notif, ...state.notifications] : state.notifications;
      set({ enrollments: nextEnrollments, certificates: nextCerts, notifications: nextNotifs });
      return { nextEnrollments, nextCerts, nextNotifs };
    };

    const queueEnrollmentUpdateOffline = () => {
      const next = applyLocalEnrollmentUpdate();
      saveOfflineLiveSnapshot({
        enrollments: next.nextEnrollments,
        certificates: next.nextCerts,
        notifications: next.nextNotifs,
      });
      enqueueOfflineAdminAction({
        id: `adm_enr_upd_${enrollmentId}`,
        kind: 'update_enrollment',
        targetId: enrollmentId,
        enrollmentId,
        updates: enrollmentPatch,
        autoCert,
        notification: notif,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Modification enregistrée hors ligne. Synchro automatique au retour du réseau.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueEnrollmentUpdateOffline();
      }
      try {
        if (autoCert) {
          await createCertificateDoc(autoCert);
        }
        await updateEnrollmentDoc(enrollmentId, enrollmentPatch);
        if (notif) {
          try {
            await createNotificationDoc(notif);
          } catch {
            // non-blocking
          }
        }
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueEnrollmentUpdateOffline();
        }
        get().addToast('error', formatActionError(error, 'Impossible de mettre à jour l’inscription.'));
        return false;
      }
    } else {
      const next = applyLocalEnrollmentUpdate();
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: next.nextEnrollments,
        certificates: next.nextCerts,
        notifications: next.nextNotifs,
      };
      saveSandboxState(nextState);
    }

    get().addToast(
      'success',
      isCompleting && autoCertNumber
        ? `Formation terminée et certificat ${autoCertNumber} généré automatiquement.`
        : clearingTrainer
          ? 'Formateur retiré de l’inscription.'
          : 'Inscription mise à jour.'
    );
    return true;
  },

  adminEditEnrollment: async (enrollmentId, updates) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const applyLocalEdit = () => {
      const nextEnrollments = state.enrollments.map((e) => {
        if (e.id !== enrollmentId) return e;
        const next: Enrollment = { ...e, ...updates, updatedAt: nowIso };
        if (updates.trainerId === '') {
          delete next.trainerId;
          delete next.trainerUserId;
          delete next.trainerName;
        }
        return next;
      });
      set({ enrollments: nextEnrollments });
      return nextEnrollments;
    };

    const queueEditOffline = () => {
      const nextEnrollments = applyLocalEdit();
      saveOfflineLiveSnapshot({ enrollments: nextEnrollments });
      enqueueOfflineAdminAction({
        id: `adm_enr_edit_${enrollmentId}`,
        kind: 'update_enrollment',
        targetId: enrollmentId,
        enrollmentId,
        updates,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Inscription modifiée hors ligne. Synchro automatique au retour du réseau.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueEditOffline();
      }
      try {
        await updateEnrollmentDoc(enrollmentId, updates);
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueEditOffline();
        }
        get().addToast('error', formatActionError(error, 'Impossible de modifier l’inscription.'));
        return false;
      }
    } else {
      const nextEnrollments = applyLocalEdit();
      saveSandboxState({ ...loadSandboxState(), enrollments: nextEnrollments });
    }
    get().addToast('success', 'Inscription modifiée.');
    return true;
  },

  adminDeleteEnrollment: async (enrollmentId) => {
    const state = get();
    const linkedSessionIds = state.sessions
      .filter((s) => s.enrollmentId === enrollmentId)
      .map((s) => s.id);
    const applyLocalDelete = () => {
      const nextEnrollments = state.enrollments.filter((e) => e.id !== enrollmentId);
      const nextSessions = state.sessions.filter((sess) => sess.enrollmentId !== enrollmentId);
      set({ enrollments: nextEnrollments, sessions: nextSessions });
      return { nextEnrollments, nextSessions };
    };
    const queueDeleteOffline = () => {
      const next = applyLocalDelete();
      saveOfflineLiveSnapshot({ enrollments: next.nextEnrollments, sessions: next.nextSessions });
      enqueueOfflineAdminAction({
        id: `adm_enr_del_${enrollmentId}`,
        kind: 'delete_enrollment',
        targetId: enrollmentId,
        enrollmentId,
        linkedSessionIds,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Suppression enregistrée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) {
        return queueDeleteOffline();
      }
      try {
        await deleteEnrollmentDoc(enrollmentId);
        await Promise.allSettled(linkedSessionIds.map((id) => deleteSessionDoc(id)));
      } catch (error) {
        if (isTransientNetworkError(error)) {
          return queueDeleteOffline();
        }
        get().addToast('error', formatActionError(error, 'Impossible de supprimer l’inscription.'));
        return false;
      }
    } else {
      const next = applyLocalDelete();
      saveSandboxState({
        ...loadSandboxState(),
        enrollments: next.nextEnrollments,
        sessions: next.nextSessions,
      });
    }
    get().addToast('info', 'Inscription supprimée.');
    return true;
  },

  adminUpdateSession: async (sessionId, updates) => {
    const state = get();
    const applyLocal = () => {
      const nextSessions = state.sessions.map((sess) =>
        sess.id === sessionId ? { ...sess, ...updates } : sess
      );
      set({ sessions: nextSessions });
      return nextSessions;
    };
    const queueOffline = () => {
      const nextSessions = applyLocal();
      saveOfflineLiveSnapshot({ sessions: nextSessions });
      enqueueOfflineAdminAction({
        id: `adm_sess_upd_${sessionId}`,
        kind: 'update_session',
        targetId: sessionId,
        sessionId,
        updates,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Séance modifiée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateSessionDoc(sessionId, updates);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de modifier la séance.'));
        return false;
      }
    } else {
      const nextSessions = applyLocal();
      saveSandboxState({ ...loadSandboxState(), sessions: nextSessions });
    }
    get().addToast('success', 'Séance modifiée.');
    return true;
  },

  adminDeleteSession: async (sessionId) => {
    const state = get();
    const applyLocal = () => {
      const nextSessions = state.sessions.filter((sess) => sess.id !== sessionId);
      set({ sessions: nextSessions });
      return nextSessions;
    };
    const queueOffline = () => {
      const nextSessions = applyLocal();
      saveOfflineLiveSnapshot({ sessions: nextSessions });
      enqueueOfflineAdminAction({
        id: `adm_sess_del_${sessionId}`,
        kind: 'delete_session',
        targetId: sessionId,
        sessionId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Séance supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteSessionDoc(sessionId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer la séance.'));
        return false;
      }
    } else {
      const nextSessions = applyLocal();
      saveSandboxState({ ...loadSandboxState(), sessions: nextSessions });
    }
    get().addToast('info', 'Séance supprimée.');
    return true;
  },

  adminGenerateCertificate: async (enrollmentId) => {
    return get().trainerCompleteTraining(enrollmentId, 'Validation administrative et certification officielle.');
  },

  adminUpdateCertificate: async (certNumber, updates) => {
    const state = get();
    const applyLocal = () => {
      const nextCerts = state.certificates.map((c) =>
        c.certificateNumber === certNumber ? { ...c, ...updates } : c
      );
      set({ certificates: nextCerts });
      return nextCerts;
    };
    const queueOffline = () => {
      const nextCerts = applyLocal();
      saveOfflineLiveSnapshot({ certificates: nextCerts });
      enqueueOfflineAdminAction({
        id: `adm_cert_upd_${certNumber}`,
        kind: 'update_certificate',
        targetId: certNumber,
        certNumber,
        updates,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Certificat modifié hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateCertificateDoc(certNumber, updates);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de modifier le certificat.'));
        return false;
      }
    } else {
      const nextCerts = applyLocal();
      saveSandboxState({ ...loadSandboxState(), certificates: nextCerts });
    }
    get().addToast('success', 'Certificat modifié.');
    return true;
  },

  adminDeleteCertificate: async (certNumber) => {
    const state = get();
    const linkedEnrollmentIds = state.enrollments
      .filter((e) => e.certificateNumber === certNumber)
      .map((e) => e.id);
    const applyLocal = () => {
      const nextCerts = state.certificates.filter((c) => c.certificateNumber !== certNumber);
      const nextEnrollments = state.enrollments.map((e) =>
        e.certificateNumber === certNumber ? { ...e, certificateNumber: undefined } : e
      );
      set({ certificates: nextCerts, enrollments: nextEnrollments });
      return { nextCerts, nextEnrollments };
    };
    const queueOffline = () => {
      const next = applyLocal();
      saveOfflineLiveSnapshot({ certificates: next.nextCerts, enrollments: next.nextEnrollments });
      enqueueOfflineAdminAction({
        id: `adm_cert_del_${certNumber}`,
        kind: 'delete_certificate',
        targetId: certNumber,
        certNumber,
        linkedEnrollmentIds,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Certificat supprimé hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteCertificateDoc(certNumber);
        await Promise.allSettled(
          linkedEnrollmentIds.map((id) => updateEnrollmentDoc(id, { certificateNumber: '' }))
        );
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer le certificat.'));
        return false;
      }
    } else {
      const next = applyLocal();
      saveSandboxState({
        ...loadSandboxState(),
        certificates: next.nextCerts,
        enrollments: next.nextEnrollments,
      });
    }
    get().addToast('info', 'Certificat supprimé.');
    return true;
  },

  adminSaveCourse: async (course) => {
    const state = get();
    const applyLocal = () => {
      const exists = state.courses.some((c) => c.id === course.id);
      const nextCourses = exists
        ? state.courses.map((c) => (c.id === course.id ? course : c))
        : [course, ...state.courses];
      set({ courses: nextCourses });
      return nextCourses;
    };
    const queueOffline = () => {
      const nextCourses = applyLocal();
      saveSandboxState({ ...loadSandboxState(), courses: nextCourses });
      saveOfflineLiveSnapshot({ courses: nextCourses });
      enqueueOfflineAdminAction({
        id: `adm_course_save_${course.id}`,
        kind: 'save_course',
        targetId: course.id,
        course,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Formation "${course.title}" enregistrée hors ligne.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveCourseDoc(course);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette formation.'));
        return false;
      }
    } else {
      const nextCourses = applyLocal();
      saveSandboxState({ ...loadSandboxState(), courses: nextCourses });
    }
    get().addToast('success', `Formation "${course.title}" enregistrée.`);
    return true;
  },

  adminDeleteCourse: async (courseId) => {
    const state = get();
    const applyLocal = () => {
      const nextCourses = state.courses.filter((c) => c.id !== courseId);
      set({ courses: nextCourses });
      return nextCourses;
    };
    const queueOffline = () => {
      const nextCourses = applyLocal();
      saveSandboxState({ ...loadSandboxState(), courses: nextCourses });
      saveOfflineLiveSnapshot({ courses: nextCourses });
      enqueueOfflineAdminAction({
        id: `adm_course_del_${courseId}`,
        kind: 'delete_course',
        targetId: courseId,
        courseId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Formation supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteCourseDoc(courseId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette formation.'));
        return false;
      }
    } else {
      const nextCourses = applyLocal();
      saveSandboxState({ ...loadSandboxState(), courses: nextCourses });
    }
    get().addToast('info', 'Formation supprimée.');
    return true;
  },

  adminSaveCategory: async (category) => {
    const state = get();
    const applyLocal = () => {
      const exists = state.categories.some((c) => c.id === category.id);
      const nextCategories = exists
        ? state.categories.map((c) => (c.id === category.id ? category : c))
        : [category, ...state.categories];
      set({ categories: nextCategories });
      return nextCategories;
    };
    const queueOffline = () => {
      const nextCategories = applyLocal();
      saveSandboxState({ ...loadSandboxState(), categories: nextCategories });
      saveOfflineLiveSnapshot({ categories: nextCategories });
      enqueueOfflineAdminAction({
        id: `adm_cat_save_${category.id}`,
        kind: 'save_category',
        targetId: category.id,
        category,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Catégorie "${category.name}" enregistrée hors ligne.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveCategoryDoc(category);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette catégorie.'));
        return false;
      }
    } else {
      const nextCategories = applyLocal();
      saveSandboxState({ ...loadSandboxState(), categories: nextCategories });
    }
    get().addToast('success', `Catégorie "${category.name}" enregistrée.`);
    return true;
  },

  adminDeleteCategory: async (categoryId) => {
    const state = get();
    const applyLocal = () => {
      const nextCategories = state.categories.filter((c) => c.id !== categoryId);
      set({ categories: nextCategories });
      return nextCategories;
    };
    const queueOffline = () => {
      const nextCategories = applyLocal();
      saveSandboxState({ ...loadSandboxState(), categories: nextCategories });
      saveOfflineLiveSnapshot({ categories: nextCategories });
      enqueueOfflineAdminAction({
        id: `adm_cat_del_${categoryId}`,
        kind: 'delete_category',
        targetId: categoryId,
        categoryId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Catégorie supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteCategoryDoc(categoryId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette catégorie.'));
        return false;
      }
    } else {
      const nextCategories = applyLocal();
      saveSandboxState({ ...loadSandboxState(), categories: nextCategories });
    }
    get().addToast('info', 'Catégorie supprimée.');
    return true;
  },

  adminSaveSchoolLevel: async (level) => {
    const state = get();
    const applyLocal = () => {
      const exists = state.schoolLevels.some((l) => l.id === level.id);
      const nextLevels = exists
        ? state.schoolLevels.map((l) => (l.id === level.id ? level : l))
        : [...state.schoolLevels, level];
      set({ schoolLevels: nextLevels });
      return nextLevels;
    };
    const queueOffline = () => {
      const nextLevels = applyLocal();
      saveSandboxState({ ...loadSandboxState(), schoolLevels: nextLevels });
      saveOfflineLiveSnapshot({ schoolLevels: nextLevels });
      enqueueOfflineAdminAction({
        id: `adm_lvl_save_${level.id}`,
        kind: 'save_school_level',
        targetId: level.id,
        level,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Classe "${level.name}" enregistrée hors ligne.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveSchoolLevelDoc(level);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette classe.'));
        return false;
      }
    } else {
      const nextLevels = applyLocal();
      saveSandboxState({ ...loadSandboxState(), schoolLevels: nextLevels });
    }
    get().addToast('success', `Classe "${level.name}" enregistrée.`);
    return true;
  },

  adminDeleteSchoolLevel: async (levelId) => {
    const state = get();
    const applyLocal = () => {
      const nextLevels = state.schoolLevels.filter((l) => l.id !== levelId);
      set({ schoolLevels: nextLevels });
      return nextLevels;
    };
    const queueOffline = () => {
      const nextLevels = applyLocal();
      saveSandboxState({ ...loadSandboxState(), schoolLevels: nextLevels });
      saveOfflineLiveSnapshot({ schoolLevels: nextLevels });
      enqueueOfflineAdminAction({
        id: `adm_lvl_del_${levelId}`,
        kind: 'delete_school_level',
        targetId: levelId,
        levelId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Classe supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteSchoolLevelDoc(levelId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette classe.'));
        return false;
      }
    } else {
      const nextLevels = applyLocal();
      saveSandboxState({ ...loadSandboxState(), schoolLevels: nextLevels });
    }
    get().addToast('info', 'Classe supprimée.');
    return true;
  },

  adminUpdateUser: async (uid, updates) => {
    const state = get();
    const nowIso = new Date().toISOString();
    if (updates.phone !== undefined && updates.phone.trim() && !isValidPhoneNumber(updates.phone)) {
      get().addToast('error', 'Numéro de téléphone invalide (au moins 8 chiffres).');
      return false;
    }
    const safeUpdates: Partial<Pick<AppUser, 'displayName' | 'email' | 'phone' | 'address'>> = {
      ...(updates.displayName !== undefined ? { displayName: updates.displayName } : {}),
      ...(updates.email !== undefined ? { email: updates.email } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.address !== undefined ? { address: updates.address } : {}),
    };
    const applyLocal = () => {
      const nextUsers = state.registeredUsers.map((u) =>
        u.uid === uid ? { ...u, ...safeUpdates, role: u.role, updatedAt: nowIso } : u
      );
      set({ registeredUsers: nextUsers });
      return nextUsers;
    };
    const queueOffline = () => {
      const nextUsers = applyLocal();
      saveOfflineLiveSnapshot({ registeredUsers: nextUsers });
      enqueueOfflineAdminAction({
        id: `adm_user_upd_${uid}`,
        kind: 'update_user',
        targetId: uid,
        uid,
        updates: safeUpdates,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Profil utilisateur modifié hors ligne.');
      return true;
    };

    const isSyntheticLead = uid.startsWith('inscrit_') || !state.registeredUsers.some((u) => u.uid === uid);

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        if (isSyntheticLead) {
          await updateLeadEnrollmentsContactDoc(uid, safeUpdates);
        } else {
          await updateUserDoc(uid, safeUpdates);
        }
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet utilisateur.'));
        return false;
      }
    } else {
      const nextUsers = applyLocal();
      saveSandboxState({ ...loadSandboxState(), registeredUsers: nextUsers });
    }
    get().addToast('success', 'Profil utilisateur modifié.');
    return true;
  },

  adminDeleteUser: async (uid) => {
    const state = get();
    const applyLocal = () => {
      const nextUsers = state.registeredUsers.filter((u) => u.uid !== uid);
      set({ registeredUsers: nextUsers });
      return nextUsers;
    };
    const queueOffline = () => {
      const nextUsers = applyLocal();
      saveOfflineLiveSnapshot({ registeredUsers: nextUsers });
      enqueueOfflineAdminAction({
        id: `adm_user_del_${uid}`,
        kind: 'delete_user',
        targetId: uid,
        uid,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Utilisateur supprimé hors ligne.');
      return true;
    };

    const isSyntheticLead = uid.startsWith('inscrit_') || !state.registeredUsers.some((u) => u.uid === uid);

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        if (!isSyntheticLead) {
          await deleteUserDoc(uid);
        }
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet utilisateur.'));
        return false;
      }
    } else {
      const nextUsers = applyLocal();
      saveSandboxState({ ...loadSandboxState(), registeredUsers: nextUsers });
    }
    get().addToast('info', 'Utilisateur supprimé.');
    return true;
  },

  adminUpdateChild: async (childId, updates) => {
    const state = get();
    const applyLocal = () => {
      const nextChildren = state.children.map((c) =>
        c.id === childId ? { ...c, ...updates } : c
      );
      set({ children: nextChildren });
      return nextChildren;
    };
    const queueOffline = () => {
      const nextChildren = applyLocal();
      saveOfflineLiveSnapshot({ children: nextChildren });
      enqueueOfflineAdminAction({
        id: `adm_child_upd_${childId}`,
        kind: 'update_child',
        targetId: childId,
        childId,
        updates,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Profil élève modifié hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateChildDoc(childId, updates);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet élève.'));
        return false;
      }
    } else {
      const nextChildren = applyLocal();
      saveSandboxState({ ...loadSandboxState(), children: nextChildren });
    }
    get().addToast('success', 'Profil élève modifié.');
    return true;
  },

  adminDeleteChild: async (childId) => {
    const state = get();
    const applyLocal = () => {
      const nextChildren = state.children.filter((c) => c.id !== childId);
      set({ children: nextChildren });
      return nextChildren;
    };
    const queueOffline = () => {
      const nextChildren = applyLocal();
      saveOfflineLiveSnapshot({ children: nextChildren });
      enqueueOfflineAdminAction({
        id: `adm_child_del_${childId}`,
        kind: 'delete_child',
        targetId: childId,
        childId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Élève supprimé hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteChildDoc(childId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet élève.'));
        return false;
      }
    } else {
      const nextChildren = applyLocal();
      saveSandboxState({ ...loadSandboxState(), children: nextChildren });
    }
    get().addToast('info', 'Élève supprimé.');
    return true;
  },

  adminSaveTrainer: async (trainer) => {
    const state = get();
    const applyLocal = () => {
      const exists = state.trainers.some((t) => t.id === trainer.id);
      const nextTrainers = exists
        ? state.trainers.map((t) => (t.id === trainer.id ? trainer : t))
        : [trainer, ...state.trainers];
      set({ trainers: nextTrainers });
      return nextTrainers;
    };
    const queueOffline = () => {
      const nextTrainers = applyLocal();
      saveOfflineLiveSnapshot({ trainers: nextTrainers });
      enqueueOfflineAdminAction({
        id: `adm_tr_save_${trainer.id}`,
        kind: 'save_trainer',
        targetId: trainer.id,
        trainer,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Formateur ${trainer.fullName} enregistré hors ligne.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveTrainerDoc(trainer);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer ce formateur.'));
        return false;
      }
    } else {
      const nextTrainers = applyLocal();
      saveSandboxState({ ...loadSandboxState(), trainers: nextTrainers });
    }
    get().addToast('success', `Formateur ${trainer.fullName} enregistré.`);
    return true;
  },

  adminToggleTrainerActive: async (trainerId) => {
    const state = get();
    const target = state.trainers.find((t) => t.id === trainerId);
    if (!target) return false;
    return get().adminSaveTrainer({ ...target, active: !target.active });
  },

  adminDeleteTrainer: async (trainerId) => {
    const state = get();
    const applyLocal = () => {
      const nextTrainers = state.trainers.filter((t) => t.id !== trainerId);
      set({ trainers: nextTrainers });
      return nextTrainers;
    };
    const queueOffline = () => {
      const nextTrainers = applyLocal();
      saveOfflineLiveSnapshot({ trainers: nextTrainers });
      enqueueOfflineAdminAction({
        id: `adm_tr_del_${trainerId}`,
        kind: 'delete_trainer',
        targetId: trainerId,
        trainerId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Formateur supprimé hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteTrainerDoc(trainerId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer ce formateur.'));
        return false;
      }
    } else {
      const nextTrainers = applyLocal();
      saveSandboxState({ ...loadSandboxState(), trainers: nextTrainers });
    }
    get().addToast('info', 'Formateur supprimé.');
    return true;
  },

  adminAcceptTeacherApplication: async (appId) => {
    const state = get();
    const target = state.teacherApplications.find((a) => a.id === appId);
    if (!target) return false;
    const nowIso = new Date().toISOString();

    const matchedUser = target.email
      ? state.registeredUsers.find((u) => u.email.toLowerCase() === target.email!.toLowerCase())
      : undefined;

    const cleanSlug = target.fullName.toLowerCase().replace(/[^a-z0-9]/g, '.') || 'formateur';
    const newTrainer: Trainer = {
      id: `trainer_${target.id.replace(/^tapp_/, '')}`,
      ...(matchedUser ? { userId: matchedUser.uid } : {}),
      fullName: target.fullName,
      email: target.email || `${cleanSlug}@savoirchezvous.fr`,
      phone: target.phone,
      specialty: `${target.specialty} (${target.teachingTracks})`.slice(0, 120),
      cityZone: target.cityZone,
      active: true,
      createdAt: nowIso,
    };

    const applyLocal = () => {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, status: 'acceptee' as const, updatedAt: nowIso } : a
      );
      const trainerExists = state.trainers.some((t) => t.id === newTrainer.id || t.phone === newTrainer.phone);
      const nextTrainers = trainerExists ? state.trainers : [newTrainer, ...state.trainers];
      set({ teacherApplications: nextApps, trainers: nextTrainers });
      return { nextApps, nextTrainers };
    };
    const queueOffline = () => {
      const next = applyLocal();
      saveOfflineLiveSnapshot({ teacherApplications: next.nextApps, trainers: next.nextTrainers });
      enqueueOfflineAdminAction({
        id: `adm_tapp_acc_${appId}`,
        kind: 'accept_teacher_app',
        targetId: appId,
        appId,
        trainer: newTrainer,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `${target.fullName} accepté(e) hors ligne. Synchro automatique au retour du réseau.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateTeacherApplicationStatusDoc(appId, 'acceptee');
        await saveTrainerDoc(newTrainer);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’accepter cette candidature.'));
        return false;
      }
    } else {
      const next = applyLocal();
      saveSandboxState({
        ...loadSandboxState(),
        teacherApplications: next.nextApps,
        trainers: next.nextTrainers,
      });
    }
    get().addToast('success', `Demande acceptée : ${target.fullName} ajouté(e) à l’équipe des formateurs !`);
    return true;
  },

  adminRejectTeacherApplication: async (appId) => {
    const state = get();
    const target = state.teacherApplications.find((a) => a.id === appId);
    if (!target) return false;
    const nowIso = new Date().toISOString();

    const applyLocal = () => {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, status: 'refusee' as const, updatedAt: nowIso } : a
      );
      set({ teacherApplications: nextApps });
      return nextApps;
    };
    const queueOffline = () => {
      const nextApps = applyLocal();
      saveOfflineLiveSnapshot({ teacherApplications: nextApps });
      enqueueOfflineAdminAction({
        id: `adm_tapp_rej_${appId}`,
        kind: 'reject_teacher_app',
        targetId: appId,
        appId,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', `Demande de ${target.fullName} refusée hors ligne.`);
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateTeacherApplicationStatusDoc(appId, 'refusee');
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de refuser cette candidature.'));
        return false;
      }
    } else {
      const nextApps = applyLocal();
      saveSandboxState({ ...loadSandboxState(), teacherApplications: nextApps });
    }
    get().addToast('info', `Demande de ${target.fullName} refusée.`);
    return true;
  },

  adminUpdateTeacherApplication: async (appId, updates) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const applyLocal = () => {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, ...updates, updatedAt: nowIso } : a
      );
      set({ teacherApplications: nextApps });
      return nextApps;
    };
    const queueOffline = () => {
      const nextApps = applyLocal();
      saveOfflineLiveSnapshot({ teacherApplications: nextApps });
      enqueueOfflineAdminAction({
        id: `adm_tapp_upd_${appId}`,
        kind: 'update_teacher_app',
        targetId: appId,
        appId,
        updates,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Candidature modifiée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await updateTeacherApplicationDoc(appId, updates);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de modifier cette candidature.'));
        return false;
      }
    } else {
      const nextApps = applyLocal();
      saveSandboxState({ ...loadSandboxState(), teacherApplications: nextApps });
    }
    get().addToast('success', 'Candidature mise à jour.');
    return true;
  },

  adminDeleteTeacherApplication: async (appId) => {
    const state = get();
    const applyLocal = () => {
      const nextApps = state.teacherApplications.filter((a) => a.id !== appId);
      set({ teacherApplications: nextApps });
      return nextApps;
    };
    const queueOffline = () => {
      const nextApps = applyLocal();
      saveOfflineLiveSnapshot({ teacherApplications: nextApps });
      enqueueOfflineAdminAction({
        id: `adm_tapp_del_${appId}`,
        kind: 'delete_teacher_app',
        targetId: appId,
        appId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Candidature supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteTeacherApplicationDoc(appId);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette candidature.'));
        return false;
      }
    } else {
      const nextApps = applyLocal();
      saveSandboxState({ ...loadSandboxState(), teacherApplications: nextApps });
    }
    get().addToast('info', 'Candidature supprimée.');
    return true;
  },

  adminSaveFaq: async (faq) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const cleanedFaq: FaqItem = {
      ...faq,
      question: faq.question.trim(),
      answer: faq.answer.trim(),
      ...(faq.category?.trim() ? { category: faq.category.trim() } : { category: undefined }),
      order: Math.max(0, Math.min(1000, Number(faq.order) || 1)),
      updatedAt: nowIso,
    };
    const applyLocal = () => {
      const exists = state.faqs.some((f) => f.id === cleanedFaq.id);
      const nextFaqs = exists
        ? state.faqs.map((f) => (f.id === cleanedFaq.id ? cleanedFaq : f))
        : [...state.faqs, cleanedFaq];
      liveFaqsHydrated = true;
      set({ faqs: nextFaqs });
      return nextFaqs;
    };
    const queueOffline = () => {
      const nextFaqs = applyLocal();
      saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
      saveOfflineLiveSnapshot({ faqs: nextFaqs });
      enqueueOfflineAdminAction({
        id: `adm_faq_save_${cleanedFaq.id}`,
        kind: 'save_faq',
        targetId: cleanedFaq.id,
        faq: cleanedFaq,
        createdAt: nowIso,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Question FAQ enregistrée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveFaqDoc(cleanedFaq);
        const nextFaqs = applyLocal();
        saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
        saveOfflineLiveSnapshot({ faqs: nextFaqs });
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette FAQ.'));
        return false;
      }
    } else {
      const nextFaqs = applyLocal();
      saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
    }
    get().addToast('success', 'Question FAQ enregistrée.');
    return true;
  },

  adminToggleFaqActive: async (faqId) => {
    const target = get().faqs.find((f) => f.id === faqId);
    if (!target) return false;
    return get().adminSaveFaq({ ...target, active: !target.active });
  },

  adminDeleteFaq: async (faqId) => {
    const state = get();
    const applyLocal = () => {
      const nextFaqs = state.faqs.filter((f) => f.id !== faqId);
      liveFaqsHydrated = true;
      set({ faqs: nextFaqs });
      return nextFaqs;
    };
    const queueOffline = () => {
      const nextFaqs = applyLocal();
      saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
      saveOfflineLiveSnapshot({ faqs: nextFaqs });
      enqueueOfflineAdminAction({
        id: `adm_faq_del_${faqId}`,
        kind: 'delete_faq',
        targetId: faqId,
        faqId,
        createdAt: new Date().toISOString(),
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Question FAQ supprimée hors ligne.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await deleteFaqDoc(faqId);
        const nextFaqs = applyLocal();
        saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
        saveOfflineLiveSnapshot({ faqs: nextFaqs });
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette FAQ.'));
        return false;
      }
    } else {
      const nextFaqs = applyLocal();
      saveSandboxState({ ...loadSandboxState(), faqs: nextFaqs });
    }
    get().addToast('info', 'Question FAQ supprimée.');
    return true;
  },

  adminSeedDefaultFaqs: async () => {
    const state = get();
    if (state.isDemoMode || isBrowserOffline()) {
      const existingIds = new Set(state.faqs.map((f) => f.id));
      const merged = [...state.faqs, ...SEED_FAQS.filter((f) => !existingIds.has(f.id))];
      liveFaqsHydrated = true;
      set({ faqs: merged });
      saveSandboxState({ ...loadSandboxState(), faqs: merged });
      saveOfflineLiveSnapshot({ faqs: merged });
      get().addToast('success', 'FAQ parents par défaut chargées.');
      return true;
    }
    try {
      const seeded = await seedInitialFaqsIfEmpty(SEED_FAQS, { force: true });
      if (seeded) {
        get().addToast('success', 'Questions fréquentes par défaut ajoutées.');
      } else {
        get().addToast('info', 'Les questions par défaut sont déjà présentes.');
      }
      return true;
    } catch (error) {
      get().addToast('error', formatActionError(error, 'Impossible de charger les FAQ par défaut.'));
      return false;
    }
  },

  adminSaveSettings: async (settings) => {
    const state = get();
    const updated = { ...settings, updatedAt: new Date().toISOString() };
    const queueOffline = () => {
      set({ settings: updated });
      saveSandboxState({ ...loadSandboxState(), settings: updated });
      saveOfflineLiveSnapshot({ settings: updated });
      enqueueOfflineAdminAction({
        id: 'adm_settings_site',
        kind: 'save_settings',
        targetId: 'site',
        settings: updated,
        createdAt: updated.updatedAt,
      });
      set({ pendingSyncCount: getTotalOfflinePendingCount() });
      get().addToast('info', 'Paramètres enregistrés hors ligne. Synchro automatique au retour du réseau.');
      return true;
    };

    if (!state.isDemoMode) {
      if (isBrowserOffline()) return queueOffline();
      try {
        await saveSiteSettingsDoc(updated);
      } catch (error) {
        if (isTransientNetworkError(error)) return queueOffline();
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer les paramètres.'));
        return false;
      }
    } else {
      const nextState: SandboxState = { ...loadSandboxState(), settings: updated };
      saveSandboxState(nextState);
      set({ settings: updated });
    }
    get().addToast('success', 'Paramètres de la plateforme enregistrés.');
    return true;
  },

  adminSeedFirebaseCatalog: async () => {
    try {
      const seeded = await seedInitialCoursesIfEmpty(
        SEED_COURSES,
        SEED_TRAINERS,
        SEED_SETTINGS,
        SEED_CATEGORIES,
        SEED_SCHOOL_LEVELS,
        { forceMissing: true },
        SEED_FAQS
      );
      if (seeded) {
        get().addToast('success', 'Catalogue, catégories et classes initialisés dans Firestore !');
      } else {
        get().addToast('info', 'Le catalogue Firestore est déjà synchronisé.');
      }
    } catch (error) {
      get().addToast('error', formatActionError(error, 'Échec de l’initialisation Firestore.'));
    }
  },

  adminCleanupDemoData: async () => {
    const state = get();
    if (state.isLiveFirebase && state.user?.role === 'admin') {
      try {
        const seedUserIds = new Set(SEED_REGISTERED_USERS.map((u) => u.uid));
        const seedChildIds = new Set(SEED_CHILDREN.map((c) => c.id));
        const seedEnrollmentIds = new Set(SEED_ENROLLMENTS.map((e) => e.id));
        const seedSessionIds = new Set(SEED_SESSIONS.map((s) => s.id));
        const seedCertNumbers = new Set(SEED_CERTIFICATES.map((c) => c.certificateNumber));
        const seedAppIds = new Set(SEED_TEACHER_APPLICATIONS.map((a) => a.id));
        const seedTrainerIds = new Set(SEED_TRAINERS.map((t) => t.id));

        await Promise.allSettled([
          ...state.registeredUsers.filter((u) => seedUserIds.has(u.uid)).map((u) => deleteUserDoc(u.uid)),
          ...state.children.filter((c) => seedChildIds.has(c.id)).map((c) => deleteChildDoc(c.id)),
          ...state.enrollments.filter((e) => seedEnrollmentIds.has(e.id)).map((e) => deleteEnrollmentDoc(e.id)),
          ...state.sessions.filter((s) => seedSessionIds.has(s.id)).map((s) => deleteSessionDoc(s.id)),
          ...state.certificates.filter((c) => seedCertNumbers.has(c.certificateNumber)).map((c) => deleteCertificateDoc(c.certificateNumber)),
          ...state.teacherApplications.filter((a) => seedAppIds.has(a.id)).map((a) => deleteTeacherApplicationDoc(a.id)),
          ...state.trainers.filter((t) => seedTrainerIds.has(t.id)).map((t) => deleteTrainerDoc(t.id)),
        ]);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de nettoyer les données d’exemple.'));
        return false;
      }
    } else if (state.isDemoMode) {
      const seedUserIds = new Set(SEED_REGISTERED_USERS.map((u) => u.uid));
      const seedChildIds = new Set(SEED_CHILDREN.map((c) => c.id));
      const seedEnrollmentIds = new Set(SEED_ENROLLMENTS.map((e) => e.id));
      const seedSessionIds = new Set(SEED_SESSIONS.map((s) => s.id));
      const seedCertNumbers = new Set(SEED_CERTIFICATES.map((c) => c.certificateNumber));
      const seedNotifIds = new Set(SEED_NOTIFICATIONS.map((n) => n.id));
      const seedAppIds = new Set(SEED_TEACHER_APPLICATIONS.map((a) => a.id));
      const seedTrainerIds = new Set(SEED_TRAINERS.map((t) => t.id));

      const nextState: SandboxState = {
        ...loadSandboxState(),
        registeredUsers: state.registeredUsers.filter((u) => !seedUserIds.has(u.uid)),
        children: state.children.filter((c) => !seedChildIds.has(c.id)),
        enrollments: state.enrollments.filter((e) => !seedEnrollmentIds.has(e.id)),
        sessions: state.sessions.filter((s) => !seedSessionIds.has(s.id)),
        certificates: state.certificates.filter((c) => !seedCertNumbers.has(c.certificateNumber)),
        notifications: state.notifications.filter((n) => !seedNotifIds.has(n.id)),
        teacherApplications: state.teacherApplications.filter((a) => !seedAppIds.has(a.id)),
        trainers: state.trainers.filter((t) => !seedTrainerIds.has(t.id)),
      };
      saveSandboxState(nextState);
      set(nextState);
    } else {
      get().addToast('info', 'Utilisez votre connexion Admin pour nettoyer les données d’exemple.');
      return false;
    }
    get().addToast('success', 'Données d’exemple supprimées. Vos vraies données et formations sont conservées.');
    return true;
  },

  markNotificationRead: async (notifId) => {
    const state = get();
    if (!state.isDemoMode) {
      try {
        await markNotificationReadDoc(notifId);
      } catch {
        // non-blocking
      }
    } else {
      const nextNotifs = state.notifications.map((n) =>
        n.id === notifId ? { ...n, read: true } : n
      );
      const nextState: SandboxState = { ...loadSandboxState(), notifications: nextNotifs };
      saveSandboxState(nextState);
      set({ notifications: nextNotifs });
    }
  },
}));
