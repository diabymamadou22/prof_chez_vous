import test from 'node:test';
import assert from 'node:assert/strict';
import {
  enqueueOfflineEnrollment,
  loadOfflineQueue,
  removeOfflineQueueItem,
  type StorageLike,
} from './offlineQueue';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('offlineQueue enqueues, deduplicates by enrollment id, and removes items cleanly', () => {
  const mem = createMemoryStorage();
  assert.equal(loadOfflineQueue(mem).length, 0);

  const sampleChild = {
    id: 'child_1',
    parentId: 'parent_1',
    firstName: 'Kofi',
    lastName: 'Diallo',
    birthDate: '2009-04-12',
    schoolLevel: '5ème',
    createdAt: '2026-12-04T10:00:00.000Z',
  };
  const sampleEnrollment = {
    id: 'enr_1',
    parentId: 'parent_1',
    parentName: 'Kofi Diallo',
    parentEmail: 'kofi@exemple.fr',
    childId: 'child_1',
    childName: 'Kofi Diallo',
    courseId: 'course_maths_pedago',
    courseTitle: 'Mathématiques',
    address: 'Cocody',
    preferredSchedule: 'Samedi matin',
    phone: '+225 07 00 00 00',
    status: 'en_attente' as const,
    paymentStatus: 'en_attente' as const,
    paymentMethod: 'especes' as const,
    amount: 45000,
    progressPercent: 0,
    completedSessions: 0,
    totalSessions: 10,
    createdAt: '2026-12-04T10:00:00.000Z',
    updatedAt: '2026-12-04T10:00:00.000Z',
  };
  const sampleNotif = {
    id: 'notif_1',
    userId: 'parent_1',
    title: 'Demande enregistrée',
    message: 'En attente de synchronisation',
    read: false,
    createdAt: '2026-12-04T10:00:00.000Z',
  };

  const afterAdd = enqueueOfflineEnrollment(
    { child: sampleChild, enrollment: sampleEnrollment, notification: sampleNotif },
    mem
  );
  assert.equal(afterAdd.length, 1);
  assert.equal(loadOfflineQueue(mem)[0].enrollment.id, 'enr_1');

  // Re-enqueueing same enrollment ID should deduplicate
  const afterDup = enqueueOfflineEnrollment(
    { child: sampleChild, enrollment: sampleEnrollment, notification: sampleNotif },
    mem
  );
  assert.equal(afterDup.length, 1);

  const afterRemove = removeOfflineQueueItem(afterDup[0].id, mem);
  assert.equal(afterRemove.length, 0);
  assert.equal(loadOfflineQueue(mem).length, 0);
});

import {
  enqueueOfflineTeacherApplication,
  enqueueOfflineTrainerAction,
  loadOfflineTeacherQueue,
  loadOfflineTrainerActionQueue,
  removeOfflineTeacherQueueItem,
  removeOfflineTrainerAction,
} from './offlineQueue';

test('offlineTeacherQueue enqueues, deduplicates by id, and removes items cleanly', () => {
  const mem = createMemoryStorage();
  assert.equal(loadOfflineTeacherQueue(mem).length, 0);

  const sampleApp = {
    id: 'tapp_1',
    fullName: 'Ibrahim Ouattara',
    phone: '+2250758194210',
    email: 'ibrahim@exemple.fr',
    specialty: 'Mathématiques',
    teachingTracks: 'Pédagogique (5ème à Terminale)',
    cityZone: 'Cocody',
    experience: '5 ans',
    availability: 'Samedi après-midi',
    status: 'en_attente' as const,
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z',
  };

  const added = enqueueOfflineTeacherApplication(sampleApp, mem);
  assert.equal(added.length, 1);
  assert.equal(loadOfflineTeacherQueue(mem)[0].application.fullName, 'Ibrahim Ouattara');

  const deduped = enqueueOfflineTeacherApplication(sampleApp, mem);
  assert.equal(deduped.length, 1);

  const removed = removeOfflineTeacherQueueItem(deduped[0].id, mem);
  assert.equal(removed.length, 0);
});

test('offlineTrainerActionQueue enqueues sessions, deduplicates progress updates, and removes items', () => {
  const mem = createMemoryStorage();
  assert.equal(loadOfflineTrainerActionQueue(mem).length, 0);

  enqueueOfflineTrainerAction(
    {
      id: 'prog_enr_1_a',
      kind: 'update_progress',
      enrollmentId: 'enr_1',
      enrollmentUpdates: { progressPercent: 40, trainerNotes: 'Bien', status: 'en_cours' },
      createdAt: '2026-12-06T08:00:00.000Z',
    },
    mem
  );

  // Second progress update for same enrollment replaces the earlier one
  enqueueOfflineTrainerAction(
    {
      id: 'prog_enr_1_b',
      kind: 'update_progress',
      enrollmentId: 'enr_1',
      enrollmentUpdates: { progressPercent: 60, trainerNotes: 'Très bien', status: 'en_cours' },
      createdAt: '2026-12-06T08:05:00.000Z',
    },
    mem
  );

  // Adding a session action keeps both distinct action kinds
  enqueueOfflineTrainerAction(
    {
      id: 'sess_101',
      kind: 'mark_session',
      enrollmentId: 'enr_1',
      session: {
        id: 'sess_101',
        enrollmentId: 'enr_1',
        parentId: 'parent_1',
        trainerId: 'trainer_uid',
        sessionNumber: 4,
        scheduledDate: '06 décembre 2026',
        status: 'effectuee',
        summary: 'Séance 4 validée',
        createdAt: '2026-12-06T08:10:00.000Z',
      },
      enrollmentUpdates: { completedSessions: 4, progressPercent: 40, status: 'en_cours' },
      notification: {
        id: 'notif_101',
        userId: 'parent_1',
        title: 'Séance validée',
        message: 'Séance 4 validée',
        read: false,
        createdAt: '2026-12-06T08:10:00.000Z',
      },
      createdAt: '2026-12-06T08:10:00.000Z',
    },
    mem
  );

  const list = loadOfflineTrainerActionQueue(mem);
  assert.equal(list.length, 2);
  assert.equal(list[0].kind, 'update_progress');
  if (list[0].kind === 'update_progress') {
    assert.equal(list[0].enrollmentUpdates.progressPercent, 60);
  }
  assert.equal(list[1].kind, 'mark_session');

  removeOfflineTrainerAction('prog_enr_1_b', mem);
  assert.equal(loadOfflineTrainerActionQueue(mem).length, 1);
});
