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
  SchoolLevel,
  SiteSettings,
  TeacherApplication,
  Trainer,
  TrainingSession,
} from '../types/domain';

export const OFFLINE_QUEUE_STORAGE_KEY = 'savoirchezvous_offline_queue_v1';
export const OFFLINE_TEACHER_QUEUE_KEY = 'savoirchezvous_offline_teacher_queue_v1';
export const OFFLINE_TRAINER_ACTION_QUEUE_KEY = 'savoirchezvous_offline_trainer_actions_v1';
export const OFFLINE_ADMIN_ACTION_QUEUE_KEY = 'savoirchezvous_offline_admin_actions_v1';
export const OFFLINE_LIVE_SNAPSHOT_KEY = 'savoirchezvous_live_cache_v1';

export interface OfflineLiveSnapshot {
  user: AppUser | null;
  registeredUsers: AppUser[];
  children: ChildProfile[];
  enrollments: Enrollment[];
  sessions: TrainingSession[];
  certificates: CertificateRecord[];
  notifications: AppNotification[];
  trainers: Trainer[];
  teacherApplications: TeacherApplication[];
  courses?: Course[];
  categories?: Category[];
  schoolLevels?: SchoolLevel[];
  faqs?: FaqItem[];
  settings?: SiteSettings;
  savedAt: string;
}

export interface OfflineEnrollmentTask {
  id: string;
  createdAt: string;
  child: ChildProfile;
  enrollment: Enrollment;
  notification: AppNotification;
}

export interface OfflineTeacherTask {
  id: string;
  createdAt: string;
  application: TeacherApplication;
}

export type OfflineTrainerAction =
  | {
      id: string;
      kind: 'mark_session';
      enrollmentId: string;
      session: TrainingSession;
      enrollmentUpdates: {
        completedSessions: number;
        progressPercent: number;
        status: EnrollmentStatus;
      };
      notification: AppNotification;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'update_progress';
      enrollmentId: string;
      enrollmentUpdates: {
        progressPercent: number;
        trainerNotes: string;
        status: EnrollmentStatus;
      };
      createdAt: string;
    }
  | {
      id: string;
      kind: 'complete_training';
      enrollmentId: string;
      certificate: CertificateRecord;
      enrollmentUpdates: {
        status: 'terminee';
        progressPercent: 100;
        completedSessions: number;
        trainerNotes?: string;
        certificateNumber: string;
      };
      notification: AppNotification;
      createdAt: string;
    };

export type OfflineAdminAction =
  | { id: string; kind: 'save_course'; targetId: string; course: Course; createdAt: string }
  | { id: string; kind: 'delete_course'; targetId: string; courseId: string; createdAt: string }
  | { id: string; kind: 'save_category'; targetId: string; category: Category; createdAt: string }
  | { id: string; kind: 'delete_category'; targetId: string; categoryId: string; createdAt: string }
  | { id: string; kind: 'save_school_level'; targetId: string; level: SchoolLevel; createdAt: string }
  | { id: string; kind: 'delete_school_level'; targetId: string; levelId: string; createdAt: string }
  | { id: string; kind: 'save_trainer'; targetId: string; trainer: Trainer; createdAt: string }
  | { id: string; kind: 'delete_trainer'; targetId: string; trainerId: string; createdAt: string }
  | {
      id: string;
      kind: 'update_enrollment';
      targetId: string;
      enrollmentId: string;
      updates: Partial<Enrollment>;
      autoCert?: CertificateRecord | null;
      notification?: AppNotification | null;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'delete_enrollment';
      targetId: string;
      enrollmentId: string;
      linkedSessionIds: string[];
      createdAt: string;
    }
  | {
      id: string;
      kind: 'update_session';
      targetId: string;
      sessionId: string;
      updates: Partial<Pick<TrainingSession, 'sessionNumber' | 'scheduledDate' | 'status' | 'summary'>>;
      createdAt: string;
    }
  | { id: string; kind: 'delete_session'; targetId: string; sessionId: string; createdAt: string }
  | {
      id: string;
      kind: 'update_certificate';
      targetId: string;
      certNumber: string;
      updates: Partial<Pick<CertificateRecord, 'childName' | 'courseTitle' | 'trainerName' | 'issuedAtLabel' | 'valid'>>;
      createdAt: string;
    }
  | {
      id: string;
      kind: 'delete_certificate';
      targetId: string;
      certNumber: string;
      linkedEnrollmentIds: string[];
      createdAt: string;
    }
  | {
      id: string;
      kind: 'accept_teacher_app';
      targetId: string;
      appId: string;
      trainer: Trainer;
      createdAt: string;
    }
  | { id: string; kind: 'reject_teacher_app'; targetId: string; appId: string; createdAt: string }
  | {
      id: string;
      kind: 'update_teacher_app';
      targetId: string;
      appId: string;
      updates: Partial<Omit<TeacherApplication, 'id' | 'createdAt' | 'updatedAt'>>;
      createdAt: string;
    }
  | { id: string; kind: 'delete_teacher_app'; targetId: string; appId: string; createdAt: string }
  | {
      id: string;
      kind: 'update_user';
      targetId: string;
      uid: string;
      updates: Partial<Pick<AppUser, 'displayName' | 'email' | 'phone' | 'address'>>;
      createdAt: string;
    }
  | { id: string; kind: 'delete_user'; targetId: string; uid: string; createdAt: string }
  | {
      id: string;
      kind: 'update_child';
      targetId: string;
      childId: string;
      updates: Partial<Pick<ChildProfile, 'firstName' | 'lastName' | 'birthDate' | 'schoolLevel'>>;
      createdAt: string;
    }
  | { id: string; kind: 'delete_child'; targetId: string; childId: string; createdAt: string }
  | { id: string; kind: 'save_faq'; targetId: string; faq: FaqItem; createdAt: string }
  | { id: string; kind: 'delete_faq'; targetId: string; faqId: string; createdAt: string }
  | { id: string; kind: 'save_settings'; targetId: 'site'; settings: SiteSettings; createdAt: string };

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function loadOfflineLiveSnapshot(storage?: StorageLike): OfflineLiveSnapshot | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(OFFLINE_LIVE_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineLiveSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      user: parsed.user ?? null,
      registeredUsers: Array.isArray(parsed.registeredUsers) ? parsed.registeredUsers : [],
      children: Array.isArray(parsed.children) ? parsed.children : [],
      enrollments: Array.isArray(parsed.enrollments) ? parsed.enrollments : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      certificates: Array.isArray(parsed.certificates) ? parsed.certificates : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
      trainers: Array.isArray(parsed.trainers) ? parsed.trainers : [],
      teacherApplications: Array.isArray(parsed.teacherApplications)
        ? parsed.teacherApplications
        : [],
      courses: Array.isArray(parsed.courses) ? parsed.courses : undefined,
      categories: Array.isArray(parsed.categories) ? parsed.categories : undefined,
      schoolLevels: Array.isArray(parsed.schoolLevels) ? parsed.schoolLevels : undefined,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : undefined,
      settings: parsed.settings,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveOfflineLiveSnapshot(
  patch: Partial<OfflineLiveSnapshot>,
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const prev = loadOfflineLiveSnapshot(store);
    const next: OfflineLiveSnapshot = {
      user: patch.user !== undefined ? patch.user : (prev?.user ?? null),
      registeredUsers: patch.registeredUsers ?? prev?.registeredUsers ?? [],
      children: patch.children ?? prev?.children ?? [],
      enrollments: patch.enrollments ?? prev?.enrollments ?? [],
      sessions: patch.sessions ?? prev?.sessions ?? [],
      certificates: patch.certificates ?? prev?.certificates ?? [],
      notifications: patch.notifications ?? prev?.notifications ?? [],
      trainers: patch.trainers ?? prev?.trainers ?? [],
      teacherApplications: patch.teacherApplications ?? prev?.teacherApplications ?? [],
      courses: patch.courses ?? prev?.courses,
      categories: patch.categories ?? prev?.categories,
      schoolLevels: patch.schoolLevels ?? prev?.schoolLevels,
      faqs: patch.faqs ?? prev?.faqs,
      settings: patch.settings ?? prev?.settings,
      savedAt: new Date().toISOString(),
    };
    store.setItem(OFFLINE_LIVE_SNAPSHOT_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function clearOfflineLivePrivateData(storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    const prev = loadOfflineLiveSnapshot(store);
    if (!prev) return;
    const cleaned: OfflineLiveSnapshot = {
      user: null,
      registeredUsers: [],
      children: [],
      enrollments: [],
      sessions: [],
      certificates: [],
      notifications: [],
      trainers: [],
      teacherApplications: [],
      courses: prev.courses,
      categories: prev.categories,
      schoolLevels: prev.schoolLevels,
      faqs: prev.faqs,
      settings: prev.settings,
      savedAt: new Date().toISOString(),
    };
    store.setItem(OFFLINE_LIVE_SNAPSHOT_KEY, JSON.stringify(cleaned));
  } catch {
    // ignore storage quota errors
  }
}

export function loadOfflineQueue(storage?: StorageLike): OfflineEnrollmentTask[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(OFFLINE_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineEnrollmentTask[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(tasks: OfflineEnrollmentTask[], storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (tasks.length === 0) {
      store.removeItem(OFFLINE_QUEUE_STORAGE_KEY);
    } else {
      store.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(tasks));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineEnrollment(
  task: Omit<OfflineEnrollmentTask, 'id' | 'createdAt'>,
  storage?: StorageLike
): OfflineEnrollmentTask[] {
  const current = loadOfflineQueue(storage);
  const nextTask: OfflineEnrollmentTask = {
    id: `q_${task.enrollment.id}`,
    createdAt: new Date().toISOString(),
    ...task,
  };
  const deduped = current.filter((item) => item.enrollment.id !== task.enrollment.id);
  const updated = [...deduped, nextTask];
  saveOfflineQueue(updated, storage);
  return updated;
}

export function removeOfflineQueueItem(taskId: string, storage?: StorageLike): OfflineEnrollmentTask[] {
  const current = loadOfflineQueue(storage);
  const updated = current.filter((item) => item.id !== taskId);
  saveOfflineQueue(updated, storage);
  return updated;
}

export function loadOfflineTeacherQueue(storage?: StorageLike): OfflineTeacherTask[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(OFFLINE_TEACHER_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineTeacherTask[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineTeacherQueue(tasks: OfflineTeacherTask[], storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (tasks.length === 0) {
      store.removeItem(OFFLINE_TEACHER_QUEUE_KEY);
    } else {
      store.setItem(OFFLINE_TEACHER_QUEUE_KEY, JSON.stringify(tasks));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineTeacherApplication(
  application: TeacherApplication,
  storage?: StorageLike
): OfflineTeacherTask[] {
  const current = loadOfflineTeacherQueue(storage);
  const nextTask: OfflineTeacherTask = {
    id: `qt_${application.id}`,
    createdAt: new Date().toISOString(),
    application,
  };
  const deduped = current.filter((item) => item.application.id !== application.id);
  const updated = [...deduped, nextTask];
  saveOfflineTeacherQueue(updated, storage);
  return updated;
}

export function removeOfflineTeacherQueueItem(
  taskId: string,
  storage?: StorageLike
): OfflineTeacherTask[] {
  const current = loadOfflineTeacherQueue(storage);
  const updated = current.filter((item) => item.id !== taskId);
  saveOfflineTeacherQueue(updated, storage);
  return updated;
}

export function loadOfflineTrainerActionQueue(storage?: StorageLike): OfflineTrainerAction[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(OFFLINE_TRAINER_ACTION_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineTrainerAction[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineTrainerActionQueue(
  actions: OfflineTrainerAction[],
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (actions.length === 0) {
      store.removeItem(OFFLINE_TRAINER_ACTION_QUEUE_KEY);
    } else {
      store.setItem(OFFLINE_TRAINER_ACTION_QUEUE_KEY, JSON.stringify(actions));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineTrainerAction(
  action: OfflineTrainerAction,
  storage?: StorageLike
): OfflineTrainerAction[] {
  const current = loadOfflineTrainerActionQueue(storage);
  const filtered = current.filter((item) => {
    if (action.kind === 'update_progress') {
      return !(item.kind === 'update_progress' && item.enrollmentId === action.enrollmentId);
    }
    if (action.kind === 'complete_training') {
      return !(item.kind === 'complete_training' && item.enrollmentId === action.enrollmentId);
    }
    return item.id !== action.id;
  });
  const updated = [...filtered, action];
  saveOfflineTrainerActionQueue(updated, storage);
  return updated;
}

export function removeOfflineTrainerAction(
  actionId: string,
  storage?: StorageLike
): OfflineTrainerAction[] {
  const current = loadOfflineTrainerActionQueue(storage);
  const updated = current.filter((item) => item.id !== actionId);
  saveOfflineTrainerActionQueue(updated, storage);
  return updated;
}

export function loadOfflineAdminActionQueue(storage?: StorageLike): OfflineAdminAction[] {
  const store = resolveStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(OFFLINE_ADMIN_ACTION_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineAdminAction[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineAdminActionQueue(
  actions: OfflineAdminAction[],
  storage?: StorageLike
): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    if (actions.length === 0) {
      store.removeItem(OFFLINE_ADMIN_ACTION_QUEUE_KEY);
    } else {
      store.setItem(OFFLINE_ADMIN_ACTION_QUEUE_KEY, JSON.stringify(actions));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueueOfflineAdminAction(
  action: OfflineAdminAction,
  storage?: StorageLike
): OfflineAdminAction[] {
  const current = loadOfflineAdminActionQueue(storage);
  const filtered = current.filter((item) => {
    if (item.targetId !== action.targetId) return true;
    // Same entity: replace older identical/superseded mutations
    const entityGroup = (k: OfflineAdminAction['kind']): string => {
      if (k.endsWith('_course')) return 'course';
      if (k.endsWith('_category')) return 'category';
      if (k.endsWith('_school_level')) return 'school_level';
      if (k.endsWith('_trainer')) return 'trainer';
      if (k.endsWith('_enrollment')) return 'enrollment';
      if (k.endsWith('_session')) return 'session';
      if (k.endsWith('_certificate')) return 'certificate';
      if (k.endsWith('_teacher_app')) return 'teacher_app';
      if (k.endsWith('_user')) return 'user';
      if (k.endsWith('_child')) return 'child';
      if (k.endsWith('_faq')) return 'faq';
      return k;
    };
    if (entityGroup(item.kind) !== entityGroup(action.kind)) return true;
    // Delete overrides all prior actions for same entity; save overrides save; update_enrollment merges cleanly below
    if (action.kind.startsWith('delete_') || item.kind === action.kind) {
      return false;
    }
    return true;
  });

  // Merge consecutive update_enrollment updates for the same enrollment
  let finalAction = action;
  if (action.kind === 'update_enrollment') {
    const prevUpdate = current.find(
      (i): i is Extract<OfflineAdminAction, { kind: 'update_enrollment' }> =>
        i.kind === 'update_enrollment' && i.targetId === action.targetId
    );
    if (prevUpdate) {
      finalAction = {
        ...action,
        updates: { ...prevUpdate.updates, ...action.updates },
        autoCert: action.autoCert ?? prevUpdate.autoCert,
        notification: action.notification ?? prevUpdate.notification,
      };
    }
  }

  const updated = [...filtered, finalAction];
  saveOfflineAdminActionQueue(updated, storage);
  return updated;
}

export function removeOfflineAdminAction(
  actionId: string,
  storage?: StorageLike
): OfflineAdminAction[] {
  const current = loadOfflineAdminActionQueue(storage);
  const updated = current.filter((item) => item.id !== actionId);
  saveOfflineAdminActionQueue(updated, storage);
  return updated;
}

export function getTotalOfflinePendingCount(storage?: StorageLike): number {
  return (
    loadOfflineQueue(storage).length +
    loadOfflineTeacherQueue(storage).length +
    loadOfflineTrainerActionQueue(storage).length +
    loadOfflineAdminActionQueue(storage).length
  );
}
