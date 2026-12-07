import type {
  AppNotification,
  CertificateRecord,
  ChildProfile,
  Enrollment,
  EnrollmentStatus,
  TeacherApplication,
  TrainingSession,
} from '../types/domain';

export const OFFLINE_QUEUE_STORAGE_KEY = 'savoirchezvous_offline_queue_v1';
export const OFFLINE_TEACHER_QUEUE_KEY = 'savoirchezvous_offline_teacher_queue_v1';
export const OFFLINE_TRAINER_ACTION_QUEUE_KEY = 'savoirchezvous_offline_trainer_actions_v1';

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
