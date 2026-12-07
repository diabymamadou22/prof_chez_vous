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
  deleteSchoolLevelDoc,
  deleteSessionDoc,
  deleteTeacherApplicationDoc,
  deleteTrainerDoc,
  deleteUserDoc,
  markNotificationReadDoc,
  saveCategoryDoc,
  saveCourseDoc,
  saveSchoolLevelDoc,
  saveSiteSettingsDoc,
  saveTrainerDoc,
  seedInitialCoursesIfEmpty,
  subscribeCategories,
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
  enqueueOfflineEnrollment,
  enqueueOfflineTeacherApplication,
  loadOfflineQueue,
  loadOfflineTeacherQueue,
  removeOfflineQueueItem,
  removeOfflineTeacherQueueItem,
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
  trainers: Trainer[];
  teacherApplications: TeacherApplication[];
  enrollments: Enrollment[];
  sessions: TrainingSession[];
  certificates: CertificateRecord[];
  notifications: AppNotification[];
  settings: SiteSettings;
}

const SANDBOX_STORAGE_KEY = 'savoirchezvous_sandbox_v2';
const DEMO_ROLE_KEY = 'savoirchezvous_demo_role_v1';

function hasSavedDemoRole(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem(DEMO_ROLE_KEY));
  } catch {
    return false;
  }
}

function loadSandboxState(): SandboxState {
  const defaults: SandboxState = {
    registeredUsers: SEED_REGISTERED_USERS,
    children: SEED_CHILDREN,
    categories: SEED_CATEGORIES,
    schoolLevels: SEED_SCHOOL_LEVELS,
    courses: SEED_COURSES,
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
    msg.includes('network')
  );
}

function formatActionError(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const msg = error.message.toLowerCase();
  if (msg.includes('permission-denied') || msg.includes('missing or insufficient permissions')) {
    return `${fallback} Vérifiez que vous êtes connecté avec un compte autorisé et que les champs respectent les longueurs requises.`;
  }
  if (isTransientNetworkError(error)) {
    return 'Connexion instable ou hors ligne. Réessayez dès que le réseau est rétabli.';
  }
  return error.message || fallback;
}

async function apiFetch<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Erreur serveur (${res.status})`);
  }
  return data;
}

interface AppStore {
  authReady: boolean;
  isLiveFirebase: boolean;
  isDemoMode: boolean;
  adminToken: string | null;
  adminUsername: string | null;
  claimedTrainerId: string | null;
  user: AppUser | null;
  registeredUsers: AppUser[];
  categories: Category[];
  schoolLevels: SchoolLevel[];
  courses: Course[];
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

  loginAdminWithCredentials: (username: string, login: string) => Promise<boolean>;
  adminUpdateCredentials: (params: { newUsername?: string; newLogin?: string }) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  registerWithEmail: (params: {
    email: string;
    password: string;
    displayName: string;
    phone: string;
  }) => Promise<boolean>;
  enterDemoMode: (role: UserRole) => void;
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

  createEnrollmentFlow: (input: {
    firstName: string;
    lastName: string;
    birthDate?: string;
    schoolLevel: string;
    course: Course;
    address: string;
    preferredSchedule: string;
    phone: string;
    contactEmail?: string;
    paymentMethod?: PaymentMethod;
    asClientLead?: boolean;
  }) => Promise<Enrollment | null>;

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
  adminUpdateUserRole: (uid: string, role: UserRole) => Promise<boolean>;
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
  adminSaveSettings: (settings: SiteSettings) => Promise<boolean>;
  adminSeedFirebaseCatalog: () => Promise<void>;
  adminCleanupDemoData: () => Promise<boolean>;
  markNotificationRead: (notifId: string) => Promise<void>;
}

const initialSandbox = loadSandboxState();
const initialDemoMode = hasSavedDemoRole();
let isSyncingOffline = false;
let liveCoursesHydrated = false;
let liveCategoriesHydrated = false;
let liveLevelsHydrated = false;
let firestoreBootstrapped = false;
let autoSeedAttempted = false;

export const useAppStore = create<AppStore>((set, get) => ({
  authReady: false,
  isLiveFirebase: false,
  isDemoMode: initialDemoMode,
  adminToken: null,
  adminUsername: null,
  claimedTrainerId: null,
  user: null,
  registeredUsers: initialDemoMode ? initialSandbox.registeredUsers : [],
  categories: initialSandbox.categories,
  schoolLevels: initialSandbox.schoolLevels,
  courses: initialSandbox.courses,
  children: initialDemoMode ? initialSandbox.children : [],
  trainers: initialDemoMode ? initialSandbox.trainers : [],
  teacherApplications: initialDemoMode ? initialSandbox.teacherApplications : [],
  enrollments: initialDemoMode ? initialSandbox.enrollments : [],
  sessions: initialDemoMode ? initialSandbox.sessions : [],
  certificates: initialDemoMode ? initialSandbox.certificates : [],
  notifications: initialDemoMode ? initialSandbox.notifications : [],
  settings: initialSandbox.settings,
  draftCourseIds: [],
  toasts: [],
  pendingSyncCount: loadOfflineQueue().length + loadOfflineTeacherQueue().length,

  syncOfflineQueue: async () => {
    if (isSyncingOffline) return 0;
    const state = get();
    if (state.isDemoMode) return 0;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;

    const queue = loadOfflineQueue();
    const teacherQueue = loadOfflineTeacherQueue();
    if (queue.length === 0 && teacherQueue.length === 0) return 0;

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
          // Drop malformed legacy queue entry to avoid permanent deadlock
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

      const remaining = loadOfflineQueue().length + loadOfflineTeacherQueue().length;
      set({ pendingSyncCount: remaining });
      if (synced > 0) {
        get().addToast('success', `${synced} demande(s) hors ligne synchronisée(s).`);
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
    let roleUnsubs: (() => void)[] = [];

    // Secondary fallback hydration only if Firestore has not emitted yet
    void apiFetch<{
      courses: Course[];
      categories: Category[];
      schoolLevels: SchoolLevel[];
      settings: SiteSettings;
    }>('/api/public-state')
      .then((pub) => {
        const st = get();
        if (st.isDemoMode || st.adminToken || firestoreBootstrapped) return;
        set((s) => ({
          courses:
            !liveCoursesHydrated && Array.isArray(pub.courses) ? pub.courses : s.courses,
          categories:
            !liveCategoriesHydrated && Array.isArray(pub.categories)
              ? pub.categories
              : s.categories,
          schoolLevels:
            !liveLevelsHydrated && Array.isArray(pub.schoolLevels)
              ? pub.schoolLevels
              : s.schoolLevels,
          settings: !firestoreBootstrapped && pub.settings ? { ...s.settings, ...pub.settings } : s.settings,
        }));
      })
      .catch(() => {
        // Firestore is the primary real-time source
      });

    let pendingCourses: Course[] | null = null;
    let pendingCategories: Category[] | null = null;
    let pendingLevels: SchoolLevel[] | null = null;

    const unsubCourses = subscribePublicCourses(
      (liveCourses) => {
        pendingCourses = liveCourses;
        if (liveCourses.length > 0) {
          liveCoursesHydrated = true;
          firestoreBootstrapped = true;
        }
        const st = get();
        if (st.isDemoMode || st.adminToken) return;
        if (liveCourses.length > 0 || liveCoursesHydrated || firestoreBootstrapped) {
          set({ courses: liveCourses });
          saveSandboxState({ ...loadSandboxState(), courses: liveCourses });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubCategories = subscribeCategories(
      (liveCategories) => {
        pendingCategories = liveCategories;
        if (liveCategories.length > 0) {
          liveCategoriesHydrated = true;
          firestoreBootstrapped = true;
        }
        const st = get();
        if (st.isDemoMode || st.adminToken) return;
        if (liveCategories.length > 0 || liveCategoriesHydrated || firestoreBootstrapped) {
          set({ categories: liveCategories });
          saveSandboxState({ ...loadSandboxState(), categories: liveCategories });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubLevels = subscribeSchoolLevels(
      (liveLevels) => {
        pendingLevels = liveLevels;
        if (liveLevels.length > 0) {
          liveLevelsHydrated = true;
          firestoreBootstrapped = true;
        }
        const st = get();
        if (st.isDemoMode || st.adminToken) return;
        if (liveLevels.length > 0 || liveLevelsHydrated || firestoreBootstrapped) {
          set({ schoolLevels: liveLevels });
          saveSandboxState({ ...loadSandboxState(), schoolLevels: liveLevels });
        }
      },
      () => {
        // Fallback already seeded in state
      }
    );

    const unsubSettings = subscribeSiteSettings((liveSettings) => {
      if (liveSettings) {
        firestoreBootstrapped = true;
      }
      const st = get();
      if (st.isDemoMode || st.adminToken || !liveSettings) return;
      set((s) => {
        const merged = { ...s.settings, ...liveSettings };
        const nextCourses = pendingCourses ?? s.courses;
        const nextCategories = pendingCategories ?? s.categories;
        const nextLevels = pendingLevels ?? s.schoolLevels;
        saveSandboxState({
          ...loadSandboxState(),
          courses: nextCourses,
          categories: nextCategories,
          schoolLevels: nextLevels,
          settings: merged,
        });
        return {
          courses: nextCourses,
          categories: nextCategories,
          schoolLevels: nextLevels,
          settings: merged,
        };
      });
    });

    const handleOnline = () => {
      void get().syncOfflineQueue();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
    }

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      roleUnsubs.forEach((u) => u());
      roleUnsubs = [];

      if (fbUser) {
        localStorage.removeItem(DEMO_ROLE_KEY);
        try {
          const profile = await upsertUserProfile({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'Utilisateur',
          });
          set({
            authReady: true,
            isLiveFirebase: true,
            isDemoMode: false,
            adminToken: null,
            adminUsername: null,
            user: profile,
          });

          if (profile.role === 'admin' && !autoSeedAttempted) {
            autoSeedAttempted = true;
            void seedInitialCoursesIfEmpty(
              SEED_COURSES,
              SEED_TRAINERS,
              SEED_SETTINGS,
              SEED_CATEGORIES,
              SEED_SCHOOL_LEVELS
            ).catch(() => {});
          }

          roleUnsubs = subscribeRoleCollections(profile, {
            onChildren: (children) => {
              if (!get().isDemoMode) set({ children });
            },
            onEnrollments: (enrollments) => {
              if (!get().isDemoMode) set({ enrollments });
            },
            onSessions: (sessions) => {
              if (!get().isDemoMode) set({ sessions });
            },
            onCertificates: (certificates) => {
              if (!get().isDemoMode) set({ certificates });
            },
            onNotifications: (notifications) => {
              if (!get().isDemoMode) set({ notifications });
            },
            onTrainers: (trainers) => {
              if (!get().isDemoMode) set({ trainers });
            },
            onTeacherApplications: (teacherApplications) => {
              if (!get().isDemoMode) set({ teacherApplications });
            },
            onUsers: (registeredUsers) => {
              if (!get().isDemoMode) set({ registeredUsers });
            },
          });

          void get().syncOfflineQueue();
        } catch (error) {
          set({ authReady: true, isLiveFirebase: true, isDemoMode: false });
          get().addToast(
            'error',
            formatActionError(error, 'Impossible de charger votre profil utilisateur.')
          );
        }
      } else {
        if (get().adminToken) {
          set({ authReady: true });
          return;
        }
        const savedDemoRole = localStorage.getItem(DEMO_ROLE_KEY) as UserRole | null;
        if (savedDemoRole && SEED_DEMO_USERS[savedDemoRole]) {
          const sandbox = loadSandboxState();
          set({
            authReady: true,
            isLiveFirebase: false,
            isDemoMode: true,
            user: SEED_DEMO_USERS[savedDemoRole],
            registeredUsers: sandbox.registeredUsers,
            categories: sandbox.categories,
            schoolLevels: sandbox.schoolLevels,
            children: sandbox.children,
            courses: sandbox.courses,
            trainers: sandbox.trainers,
            teacherApplications: sandbox.teacherApplications,
            enrollments: sandbox.enrollments,
            sessions: sandbox.sessions,
            certificates: sandbox.certificates,
            notifications: sandbox.notifications,
            settings: sandbox.settings,
          });
        } else {
          // Public visitor mode: keep live-synced courses, categories, schoolLevels & settings untouched
          set({
            authReady: true,
            isLiveFirebase: false,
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

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
      }
      unsubAuth();
      unsubCourses();
      unsubCategories();
      unsubLevels();
      unsubSettings();
      roleUnsubs.forEach((u) => u());
    };
  },

  loginAdminWithCredentials: async (username, login) => {
    try {
      const authRes = await apiFetch<{
        token: string;
        username: string;
        user: AppUser;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), login: login.trim() }),
      });

      const fullState = await apiFetch<SandboxState & { adminUsername: string }>(
        '/api/admin/state',
        {},
        authRes.token
      );

      localStorage.removeItem(DEMO_ROLE_KEY);
      set({
        authReady: true,
        isLiveFirebase: false,
        isDemoMode: false,
        adminToken: authRes.token,
        adminUsername: fullState.adminUsername || authRes.username,
        user: authRes.user,
        registeredUsers: fullState.registeredUsers,
        children: fullState.children,
        categories: fullState.categories,
        schoolLevels: fullState.schoolLevels,
        courses: fullState.courses,
        trainers: fullState.trainers,
        teacherApplications: fullState.teacherApplications,
        enrollments: fullState.enrollments,
        sessions: fullState.sessions,
        certificates: fullState.certificates,
        notifications: fullState.notifications,
        settings: fullState.settings,
      });
      get().addToast('success', 'Connexion administrateur réussie.');
      return true;
    } catch (error) {
      get().addToast('error', formatActionError(error, 'Identifiants incorrects.'));
      return false;
    }
  },

  adminUpdateCredentials: async ({ newUsername, newLogin }) => {
    const state = get();
    if (!state.adminToken) {
      get().addToast('error', 'Session administrateur requise pour modifier ces identifiants.');
      return false;
    }
    try {
      const res = await apiFetch<{
        ok: boolean;
        token: string;
        username: string;
        user: AppUser;
      }>(
        '/api/admin/credentials',
        {
          method: 'PUT',
          body: JSON.stringify({
            ...(newUsername?.trim() ? { newUsername: newUsername.trim() } : {}),
            ...(newLogin?.trim() ? { newLogin: newLogin.trim() } : {}),
          }),
        },
        state.adminToken
      );
      set({
        adminToken: res.token,
        adminUsername: res.username,
        user: res.user,
      });
      get().addToast('success', 'Identifiants de connexion mis à jour.');
      return true;
    } catch (error) {
      get().addToast('error', formatActionError(error, 'Impossible de modifier les identifiants.'));
      return false;
    }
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

  enterDemoMode: (role) => {
    localStorage.setItem(DEMO_ROLE_KEY, role);
    const sandbox = loadSandboxState();
    set({
      isLiveFirebase: false,
      isDemoMode: true,
      user: SEED_DEMO_USERS[role],
      ...sandbox,
    });
    const labels: Record<UserRole, string> = {
      parent: 'Espace Parent',
      formateur: 'Espace Formateur',
      admin: 'Dashboard Administrateur',
    };
    get().addToast('info', `Mode aperçu local activé : ${labels[role]}`);
  },

  logout: async () => {
    localStorage.removeItem(DEMO_ROLE_KEY);
    if (auth.currentUser) {
      await signOut(auth);
    }
    set({
      user: null,
      adminToken: null,
      adminUsername: null,
      isLiveFirebase: false,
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

    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) {
      let updatedQueue = loadOfflineQueue();
      for (const enr of newEnrollments) {
        updatedQueue = enqueueOfflineEnrollment({
          child: newChild,
          enrollment: enr,
          notification: newNotif,
        });
      }
      set({ pendingSyncCount: updatedQueue.length + loadOfflineTeacherQueue().length });
      get().addToast(
        'info',
        'Enregistrée hors ligne ! Votre demande sera synchronisée automatiquement dès le retour d’internet.'
      );
      return newEnrollments;
    }

    if (state.adminToken) {
      try {
        const res = await apiFetch<{
          ok: boolean;
          child: ChildProfile;
          enrollments: Enrollment[];
        }>(
          '/api/admin/enrollments/batch',
          {
            method: 'POST',
            body: JSON.stringify({ child: newChild, enrollments: newEnrollments }),
          },
          state.adminToken
        );
        set((s) => {
          const userExists = s.registeredUsers.some((u) => u.uid === applicantUser.uid);
          return {
            registeredUsers: userExists ? s.registeredUsers : [applicantUser, ...s.registeredUsers],
            children: [res.child, ...s.children],
            enrollments: [...res.enrollments, ...s.enrollments],
          };
        });
        get().addToast(
          'success',
          res.enrollments.length > 1
            ? `${res.enrollments.length} inscriptions ajoutées.`
            : 'Inscription ajoutée.'
        );
        return res.enrollments;
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’ajouter l’inscription.'));
        return null;
      }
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
        let updatedQueue = loadOfflineQueue();
        for (const enr of newEnrollments) {
          updatedQueue = enqueueOfflineEnrollment({
            child: newChild,
            enrollment: enr,
            notification: newNotif,
          });
        }
        set({ pendingSyncCount: updatedQueue.length + loadOfflineTeacherQueue().length });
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

  createEnrollmentFlow: async (input) => {
    const created = await get().createMultiEnrollmentFlow({
      firstName: input.firstName,
      lastName: input.lastName,
      birthDate: input.birthDate,
      schoolLevel: input.schoolLevel,
      courses: [input.course],
      address: input.address,
      preferredSchedule: input.preferredSchedule,
      phone: input.phone,
      contactEmail: input.contactEmail,
      paymentMethod: input.paymentMethod,
      asClientLead: input.asClientLead,
    });
    return created?.[0] ?? null;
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

    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) {
      enqueueOfflineTeacherApplication(newApp);
      set({
        pendingSyncCount: loadOfflineQueue().length + loadOfflineTeacherQueue().length,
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
          pendingSyncCount: loadOfflineQueue().length + loadOfflineTeacherQueue().length,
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

    const newSession: TrainingSession = {
      id: createUniqueId('sess'),
      enrollmentId: target.id,
      parentId: target.parentId,
      trainerId: target.trainerUserId ?? state.user?.uid ?? 'demo_trainer_uid',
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

    if (!state.isDemoMode) {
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
        get().addToast('error', formatActionError(error, 'Échec de validation de la séance.'));
        return false;
      }
    } else {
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
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: nextEnrollments,
        sessions: [newSession, ...state.sessions],
        notifications: [notif, ...state.notifications],
      };
      saveSandboxState(nextState);
      set({
        enrollments: nextState.enrollments,
        sessions: nextState.sessions,
        notifications: nextState.notifications,
      });
    }

    get().addToast('success', `Séance ${nextCompleted} marquée comme effectuée.`);
    return true;
  },

  trainerUpdateProgress: async (enrollmentId, progressPercent, notes) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const clamped = Math.max(0, Math.min(100, Math.round(progressPercent)));

    if (!state.isDemoMode) {
      try {
        await updateEnrollmentDoc(enrollmentId, {
          progressPercent: clamped,
          trainerNotes: notes,
          status: 'en_cours',
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer la progression.'));
        return false;
      }
    } else {
      const nextEnrollments = state.enrollments.map((e) =>
        e.id === enrollmentId
          ? { ...e, progressPercent: clamped, trainerNotes: notes, status: 'en_cours' as const, updatedAt: nowIso }
          : e
      );
      const nextState: SandboxState = { ...loadSandboxState(), enrollments: nextEnrollments };
      saveSandboxState(nextState);
      set({ enrollments: nextEnrollments });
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

    if (state.adminToken) {
      try {
        await apiFetch<{ ok: boolean; certificate: CertificateRecord }>(
          '/api/admin/certificates',
          { method: 'POST', body: JSON.stringify(cert) },
          state.adminToken
        );
        const enrRes = await apiFetch<{ ok: boolean; enrollment: Enrollment }>(
          `/api/admin/enrollments/${encodeURIComponent(enrollmentId)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              status: 'terminee',
              progressPercent: 100,
              completedSessions: target.totalSessions,
              trainerNotes: notes || target.trainerNotes || '',
              certificateNumber: certNumber,
            }),
          },
          state.adminToken
        );
        set((s) => ({
          enrollments: s.enrollments.map((e) => (e.id === enrollmentId ? enrRes.enrollment : e)),
          certificates: s.certificates.some((c) => c.certificateNumber === certNumber)
            ? s.certificates
            : [cert, ...s.certificates],
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de générer le certificat.'));
        return null;
      }
    } else if (!state.isDemoMode) {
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
        get().addToast('error', formatActionError(error, 'Impossible de générer le certificat.'));
        return null;
      }
    } else {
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
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: nextEnrollments,
        certificates: nextCerts,
        notifications: [notif, ...state.notifications],
      };
      saveSandboxState(nextState);
      set({
        enrollments: nextState.enrollments,
        certificates: nextState.certificates,
        notifications: nextState.notifications,
      });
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

    if (state.adminToken) {
      try {
        const res = await apiFetch<{
          ok: boolean;
          enrollment: Enrollment;
          certificate?: CertificateRecord;
          notification?: AppNotification;
        }>(
          `/api/admin/enrollments/${encodeURIComponent(enrollmentId)}`,
          {
            method: 'PUT',
            body: JSON.stringify({
              ...(updates.status ? { status: updates.status } : {}),
              ...(updates.paymentStatus ? { paymentStatus: updates.paymentStatus } : {}),
              ...(clearingTrainer
                ? { trainerId: '', trainerUserId: '', trainerName: '' }
                : trainer
                  ? {
                      trainerId: trainer.id,
                      trainerUserId: trainer.userId || trainer.id,
                      trainerName: trainer.fullName,
                    }
                  : {}),
            }),
          },
          state.adminToken
        );
        set((s) => ({
          enrollments: s.enrollments.map((e) => (e.id === enrollmentId ? res.enrollment : e)),
          certificates:
            res.certificate &&
            !s.certificates.some((c) => c.certificateNumber === res.certificate!.certificateNumber)
              ? [res.certificate, ...s.certificates]
              : s.certificates,
          notifications: res.notification ? [res.notification, ...s.notifications] : s.notifications,
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de mettre à jour l’inscription.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        if (autoCert) {
          await createCertificateDoc(autoCert);
        }
        await updateEnrollmentDoc(enrollmentId, {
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
        });
        if (notif) {
          try {
            await createNotificationDoc(notif);
          } catch {
            // non-blocking
          }
        }
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de mettre à jour l’inscription.'));
        return false;
      }
    } else {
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
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: nextEnrollments,
        certificates: nextCerts,
        notifications: nextNotifs,
      };
      saveSandboxState(nextState);
      set({ enrollments: nextEnrollments, certificates: nextCerts, notifications: nextNotifs });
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
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; enrollment: Enrollment }>(
          `/api/admin/enrollments/${encodeURIComponent(enrollmentId)}`,
          { method: 'PUT', body: JSON.stringify(updates) },
          state.adminToken
        );
        set((s) => ({
          enrollments: s.enrollments.map((e) => (e.id === enrollmentId ? res.enrollment : e)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier l’inscription.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateEnrollmentDoc(enrollmentId, updates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier l’inscription.'));
        return false;
      }
    } else {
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
      const nextState: SandboxState = { ...loadSandboxState(), enrollments: nextEnrollments };
      saveSandboxState(nextState);
      set({ enrollments: nextEnrollments });
    }
    get().addToast('success', 'Inscription modifiée.');
    return true;
  },

  adminDeleteEnrollment: async (enrollmentId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/enrollments/${encodeURIComponent(enrollmentId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({
          enrollments: s.enrollments.filter((e) => e.id !== enrollmentId),
          sessions: s.sessions.filter((sess) => sess.enrollmentId !== enrollmentId),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer l’inscription.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteEnrollmentDoc(enrollmentId);
        const linkedSessions = state.sessions.filter((s) => s.enrollmentId === enrollmentId);
        await Promise.allSettled(linkedSessions.map((s) => deleteSessionDoc(s.id)));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer l’inscription.'));
        return false;
      }
    } else {
      const nextEnrollments = state.enrollments.filter((e) => e.id !== enrollmentId);
      const nextSessions = state.sessions.filter((sess) => sess.enrollmentId !== enrollmentId);
      const nextState: SandboxState = {
        ...loadSandboxState(),
        enrollments: nextEnrollments,
        sessions: nextSessions,
      };
      saveSandboxState(nextState);
      set({ enrollments: nextEnrollments, sessions: nextSessions });
    }
    get().addToast('info', 'Inscription supprimée.');
    return true;
  },

  adminUpdateSession: async (sessionId, updates) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; session: TrainingSession }>(
          `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
          { method: 'PUT', body: JSON.stringify(updates) },
          state.adminToken
        );
        set((s) => ({
          sessions: s.sessions.map((sess) => (sess.id === sessionId ? res.session : sess)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier la séance.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateSessionDoc(sessionId, updates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier la séance.'));
        return false;
      }
    } else {
      const nextSessions = state.sessions.map((sess) =>
        sess.id === sessionId ? { ...sess, ...updates } : sess
      );
      saveSandboxState({ ...loadSandboxState(), sessions: nextSessions });
      set({ sessions: nextSessions });
    }
    get().addToast('success', 'Séance modifiée.');
    return true;
  },

  adminDeleteSession: async (sessionId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/sessions/${encodeURIComponent(sessionId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ sessions: s.sessions.filter((sess) => sess.id !== sessionId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer la séance.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteSessionDoc(sessionId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer la séance.'));
        return false;
      }
    } else {
      const nextSessions = state.sessions.filter((sess) => sess.id !== sessionId);
      saveSandboxState({ ...loadSandboxState(), sessions: nextSessions });
      set({ sessions: nextSessions });
    }
    get().addToast('info', 'Séance supprimée.');
    return true;
  },

  adminGenerateCertificate: async (enrollmentId) => {
    return get().trainerCompleteTraining(enrollmentId, 'Validation administrative et certification officielle.');
  },

  adminUpdateCertificate: async (certNumber, updates) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; certificate: CertificateRecord }>(
          `/api/admin/certificates/${encodeURIComponent(certNumber)}`,
          { method: 'PUT', body: JSON.stringify(updates) },
          state.adminToken
        );
        set((s) => ({
          certificates: s.certificates.map((c) =>
            c.certificateNumber === certNumber ? res.certificate : c
          ),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier le certificat.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateCertificateDoc(certNumber, updates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier le certificat.'));
        return false;
      }
    } else {
      const nextCerts = state.certificates.map((c) =>
        c.certificateNumber === certNumber ? { ...c, ...updates } : c
      );
      saveSandboxState({ ...loadSandboxState(), certificates: nextCerts });
      set({ certificates: nextCerts });
    }
    get().addToast('success', 'Certificat modifié.');
    return true;
  },

  adminDeleteCertificate: async (certNumber) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/certificates/${encodeURIComponent(certNumber)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({
          certificates: s.certificates.filter((c) => c.certificateNumber !== certNumber),
          enrollments: s.enrollments.map((e) =>
            e.certificateNumber === certNumber ? { ...e, certificateNumber: undefined } : e
          ),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer le certificat.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteCertificateDoc(certNumber);
        const linkedEnrollments = state.enrollments.filter((e) => e.certificateNumber === certNumber);
        await Promise.allSettled(
          linkedEnrollments.map((e) => updateEnrollmentDoc(e.id, { certificateNumber: '' }))
        );
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer le certificat.'));
        return false;
      }
    } else {
      const nextCerts = state.certificates.filter((c) => c.certificateNumber !== certNumber);
      const nextEnrollments = state.enrollments.map((e) =>
        e.certificateNumber === certNumber ? { ...e, certificateNumber: undefined } : e
      );
      saveSandboxState({
        ...loadSandboxState(),
        certificates: nextCerts,
        enrollments: nextEnrollments,
      });
      set({ certificates: nextCerts, enrollments: nextEnrollments });
    }
    get().addToast('info', 'Certificat supprimé.');
    return true;
  },

  adminSaveCourse: async (course) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; course: Course }>(
          `/api/admin/courses/${encodeURIComponent(course.id)}`,
          { method: 'PUT', body: JSON.stringify(course) },
          state.adminToken
        );
        set((s) => {
          const exists = s.courses.some((c) => c.id === res.course.id);
          return {
            courses: exists
              ? s.courses.map((c) => (c.id === res.course.id ? res.course : c))
              : [res.course, ...s.courses],
          };
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette formation.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await saveCourseDoc(course);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette formation.'));
        return false;
      }
    } else {
      const exists = state.courses.some((c) => c.id === course.id);
      const nextCourses = exists
        ? state.courses.map((c) => (c.id === course.id ? course : c))
        : [course, ...state.courses];
      const nextState: SandboxState = { ...loadSandboxState(), courses: nextCourses };
      saveSandboxState(nextState);
      set({ courses: nextCourses });
    }
    get().addToast('success', `Formation "${course.title}" enregistrée.`);
    return true;
  },

  adminDeleteCourse: async (courseId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/courses/${encodeURIComponent(courseId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ courses: s.courses.filter((c) => c.id !== courseId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette formation.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteCourseDoc(courseId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette formation.'));
        return false;
      }
    } else {
      const nextCourses = state.courses.filter((c) => c.id !== courseId);
      const nextState: SandboxState = { ...loadSandboxState(), courses: nextCourses };
      saveSandboxState(nextState);
      set({ courses: nextCourses });
    }
    get().addToast('info', 'Formation supprimée.');
    return true;
  },

  adminSaveCategory: async (category) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; category: Category }>(
          `/api/admin/categories/${encodeURIComponent(category.id)}`,
          { method: 'PUT', body: JSON.stringify(category) },
          state.adminToken
        );
        set((s) => {
          const exists = s.categories.some((c) => c.id === res.category.id);
          return {
            categories: exists
              ? s.categories.map((c) => (c.id === res.category.id ? res.category : c))
              : [res.category, ...s.categories],
          };
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette catégorie.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await saveCategoryDoc(category);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette catégorie.'));
        return false;
      }
    } else {
      const exists = state.categories.some((c) => c.id === category.id);
      const nextCategories = exists
        ? state.categories.map((c) => (c.id === category.id ? category : c))
        : [category, ...state.categories];
      const nextState: SandboxState = { ...loadSandboxState(), categories: nextCategories };
      saveSandboxState(nextState);
      set({ categories: nextCategories });
    }
    get().addToast('success', `Catégorie "${category.name}" enregistrée.`);
    return true;
  },

  adminDeleteCategory: async (categoryId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/categories/${encodeURIComponent(categoryId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ categories: s.categories.filter((c) => c.id !== categoryId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette catégorie.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteCategoryDoc(categoryId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette catégorie.'));
        return false;
      }
    } else {
      const nextCategories = state.categories.filter((c) => c.id !== categoryId);
      const nextState: SandboxState = { ...loadSandboxState(), categories: nextCategories };
      saveSandboxState(nextState);
      set({ categories: nextCategories });
    }
    get().addToast('info', 'Catégorie supprimée.');
    return true;
  },

  adminSaveSchoolLevel: async (level) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; level: SchoolLevel }>(
          `/api/admin/school-levels/${encodeURIComponent(level.id)}`,
          { method: 'PUT', body: JSON.stringify(level) },
          state.adminToken
        );
        set((s) => {
          const exists = s.schoolLevels.some((l) => l.id === res.level.id);
          return {
            schoolLevels: exists
              ? s.schoolLevels.map((l) => (l.id === res.level.id ? res.level : l))
              : [...s.schoolLevels, res.level],
          };
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette classe.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await saveSchoolLevelDoc(level);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer cette classe.'));
        return false;
      }
    } else {
      const exists = state.schoolLevels.some((l) => l.id === level.id);
      const nextLevels = exists
        ? state.schoolLevels.map((l) => (l.id === level.id ? level : l))
        : [...state.schoolLevels, level];
      const nextState: SandboxState = { ...loadSandboxState(), schoolLevels: nextLevels };
      saveSandboxState(nextState);
      set({ schoolLevels: nextLevels });
    }
    get().addToast('success', `Classe "${level.name}" enregistrée.`);
    return true;
  },

  adminDeleteSchoolLevel: async (levelId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/school-levels/${encodeURIComponent(levelId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ schoolLevels: s.schoolLevels.filter((l) => l.id !== levelId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette classe.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteSchoolLevelDoc(levelId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette classe.'));
        return false;
      }
    } else {
      const nextLevels = state.schoolLevels.filter((l) => l.id !== levelId);
      const nextState: SandboxState = { ...loadSandboxState(), schoolLevels: nextLevels };
      saveSandboxState(nextState);
      set({ schoolLevels: nextLevels });
    }
    get().addToast('info', 'Classe supprimée.');
    return true;
  },

  adminUpdateUserRole: async (_uid, _role) => {
    get().addToast('error', 'Le rôle d’une personne inscrite ne peut plus être modifié.');
    return false;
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
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; user: AppUser }>(
          `/api/admin/users/${encodeURIComponent(uid)}`,
          { method: 'PUT', body: JSON.stringify(safeUpdates) },
          state.adminToken
        );
        set((s) => ({
          registeredUsers: s.registeredUsers.map((u) => (u.uid === uid ? res.user : u)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet utilisateur.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateUserDoc(uid, safeUpdates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet utilisateur.'));
        return false;
      }
    } else {
      const nextUsers = state.registeredUsers.map((u) =>
        u.uid === uid ? { ...u, ...safeUpdates, role: u.role, updatedAt: nowIso } : u
      );
      saveSandboxState({ ...loadSandboxState(), registeredUsers: nextUsers });
      set({ registeredUsers: nextUsers });
    }
    get().addToast('success', 'Profil utilisateur modifié.');
    return true;
  },

  adminDeleteUser: async (uid) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/users/${encodeURIComponent(uid)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({
          registeredUsers: s.registeredUsers.filter((u) => u.uid !== uid),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet utilisateur.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteUserDoc(uid);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet utilisateur.'));
        return false;
      }
    } else {
      const nextUsers = state.registeredUsers.filter((u) => u.uid !== uid);
      saveSandboxState({ ...loadSandboxState(), registeredUsers: nextUsers });
      set({ registeredUsers: nextUsers });
    }
    get().addToast('info', 'Utilisateur supprimé.');
    return true;
  },

  adminUpdateChild: async (childId, updates) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; child: ChildProfile }>(
          `/api/admin/children/${encodeURIComponent(childId)}`,
          { method: 'PUT', body: JSON.stringify(updates) },
          state.adminToken
        );
        set((s) => ({
          children: s.children.map((c) => (c.id === childId ? res.child : c)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet élève.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateChildDoc(childId, updates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cet élève.'));
        return false;
      }
    } else {
      const nextChildren = state.children.map((c) =>
        c.id === childId ? { ...c, ...updates } : c
      );
      saveSandboxState({ ...loadSandboxState(), children: nextChildren });
      set({ children: nextChildren });
    }
    get().addToast('success', 'Profil élève modifié.');
    return true;
  },

  adminDeleteChild: async (childId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/children/${encodeURIComponent(childId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ children: s.children.filter((c) => c.id !== childId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet élève.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteChildDoc(childId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cet élève.'));
        return false;
      }
    } else {
      const nextChildren = state.children.filter((c) => c.id !== childId);
      saveSandboxState({ ...loadSandboxState(), children: nextChildren });
      set({ children: nextChildren });
    }
    get().addToast('info', 'Élève supprimé.');
    return true;
  },

  adminSaveTrainer: async (trainer) => {
    const state = get();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; trainer: Trainer }>(
          `/api/admin/trainers/${encodeURIComponent(trainer.id)}`,
          { method: 'PUT', body: JSON.stringify(trainer) },
          state.adminToken
        );
        set((s) => {
          const exists = s.trainers.some((t) => t.id === res.trainer.id);
          return {
            trainers: exists
              ? s.trainers.map((t) => (t.id === res.trainer.id ? res.trainer : t))
              : [res.trainer, ...s.trainers],
          };
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer ce formateur.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await saveTrainerDoc(trainer);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer ce formateur.'));
        return false;
      }
    } else {
      const exists = state.trainers.some((t) => t.id === trainer.id);
      const nextTrainers = exists
        ? state.trainers.map((t) => (t.id === trainer.id ? trainer : t))
        : [trainer, ...state.trainers];
      const nextState: SandboxState = { ...loadSandboxState(), trainers: nextTrainers };
      saveSandboxState(nextState);
      set({ trainers: nextTrainers });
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
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/trainers/${encodeURIComponent(trainerId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({ trainers: s.trainers.filter((t) => t.id !== trainerId) }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer ce formateur.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteTrainerDoc(trainerId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer ce formateur.'));
        return false;
      }
    } else {
      const nextTrainers = state.trainers.filter((t) => t.id !== trainerId);
      saveSandboxState({ ...loadSandboxState(), trainers: nextTrainers });
      set({ trainers: nextTrainers });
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

    if (state.adminToken) {
      try {
        const appRes = await apiFetch<{ ok: boolean; application: TeacherApplication }>(
          `/api/admin/teacher-applications/${encodeURIComponent(appId)}`,
          { method: 'PUT', body: JSON.stringify({ status: 'acceptee' }) },
          state.adminToken
        );
        const trRes = await apiFetch<{ ok: boolean; trainer: Trainer }>(
          `/api/admin/trainers/${encodeURIComponent(newTrainer.id)}`,
          { method: 'PUT', body: JSON.stringify(newTrainer) },
          state.adminToken
        );
        set((s) => ({
          teacherApplications: s.teacherApplications.map((a) =>
            a.id === appId ? appRes.application : a
          ),
          trainers: s.trainers.some((t) => t.id === trRes.trainer.id)
            ? s.trainers
            : [trRes.trainer, ...s.trainers],
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’accepter cette candidature.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateTeacherApplicationStatusDoc(appId, 'acceptee');
        await saveTrainerDoc(newTrainer);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’accepter cette candidature.'));
        return false;
      }
    } else {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, status: 'acceptee' as const, updatedAt: nowIso } : a
      );
      const trainerExists = state.trainers.some((t) => t.id === newTrainer.id || t.phone === newTrainer.phone);
      const nextTrainers = trainerExists ? state.trainers : [newTrainer, ...state.trainers];
      const nextState: SandboxState = {
        ...loadSandboxState(),
        teacherApplications: nextApps,
        trainers: nextTrainers,
      };
      saveSandboxState(nextState);
      set({ teacherApplications: nextApps, trainers: nextTrainers });
    }
    get().addToast('success', `Demande acceptée : ${target.fullName} ajouté(e) à l’équipe des formateurs !`);
    return true;
  },

  adminRejectTeacherApplication: async (appId) => {
    const state = get();
    const target = state.teacherApplications.find((a) => a.id === appId);
    if (!target) return false;
    const nowIso = new Date().toISOString();

    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; application: TeacherApplication }>(
          `/api/admin/teacher-applications/${encodeURIComponent(appId)}`,
          { method: 'PUT', body: JSON.stringify({ status: 'refusee' }) },
          state.adminToken
        );
        set((s) => ({
          teacherApplications: s.teacherApplications.map((a) => (a.id === appId ? res.application : a)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de refuser cette candidature.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateTeacherApplicationStatusDoc(appId, 'refusee');
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de refuser cette candidature.'));
        return false;
      }
    } else {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, status: 'refusee' as const, updatedAt: nowIso } : a
      );
      const nextState: SandboxState = {
        ...loadSandboxState(),
        teacherApplications: nextApps,
      };
      saveSandboxState(nextState);
      set({ teacherApplications: nextApps });
    }
    get().addToast('info', `Demande de ${target.fullName} refusée.`);
    return true;
  },

  adminUpdateTeacherApplication: async (appId, updates) => {
    const state = get();
    const nowIso = new Date().toISOString();
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; application: TeacherApplication }>(
          `/api/admin/teacher-applications/${encodeURIComponent(appId)}`,
          { method: 'PUT', body: JSON.stringify(updates) },
          state.adminToken
        );
        set((s) => ({
          teacherApplications: s.teacherApplications.map((a) => (a.id === appId ? res.application : a)),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cette candidature.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await updateTeacherApplicationDoc(appId, updates);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de modifier cette candidature.'));
        return false;
      }
    } else {
      const nextApps = state.teacherApplications.map((a) =>
        a.id === appId ? { ...a, ...updates, updatedAt: nowIso } : a
      );
      saveSandboxState({ ...loadSandboxState(), teacherApplications: nextApps });
      set({ teacherApplications: nextApps });
    }
    get().addToast('success', 'Candidature mise à jour.');
    return true;
  },

  adminDeleteTeacherApplication: async (appId) => {
    const state = get();
    if (state.adminToken) {
      try {
        await apiFetch(
          `/api/admin/teacher-applications/${encodeURIComponent(appId)}`,
          { method: 'DELETE' },
          state.adminToken
        );
        set((s) => ({
          teacherApplications: s.teacherApplications.filter((a) => a.id !== appId),
        }));
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette candidature.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await deleteTeacherApplicationDoc(appId);
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de supprimer cette candidature.'));
        return false;
      }
    } else {
      const nextApps = state.teacherApplications.filter((a) => a.id !== appId);
      saveSandboxState({ ...loadSandboxState(), teacherApplications: nextApps });
      set({ teacherApplications: nextApps });
    }
    get().addToast('info', 'Candidature supprimée.');
    return true;
  },

  adminSaveSettings: async (settings) => {
    const state = get();
    const updated = { ...settings, updatedAt: new Date().toISOString() };
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; settings: SiteSettings }>(
          '/api/admin/settings',
          { method: 'PUT', body: JSON.stringify(updated) },
          state.adminToken
        );
        set({ settings: res.settings });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible d’enregistrer les paramètres.'));
        return false;
      }
    } else if (!state.isDemoMode) {
      try {
        await saveSiteSettingsDoc(updated);
      } catch (error) {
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
        { forceMissing: true }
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
    if (state.adminToken) {
      try {
        const res = await apiFetch<{ ok: boolean; state: SandboxState }>(
          '/api/admin/cleanup-demo',
          { method: 'POST' },
          state.adminToken
        );
        set({
          registeredUsers: res.state.registeredUsers,
          children: res.state.children,
          enrollments: res.state.enrollments,
          sessions: res.state.sessions,
          certificates: res.state.certificates,
          notifications: res.state.notifications,
          teacherApplications: res.state.teacherApplications,
          trainers: res.state.trainers,
        });
      } catch (error) {
        get().addToast('error', formatActionError(error, 'Impossible de nettoyer les données d’exemple.'));
        return false;
      }
    } else if (state.isLiveFirebase && state.user?.role === 'admin') {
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
