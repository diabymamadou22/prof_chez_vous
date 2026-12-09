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

import {
  clearOfflineLivePrivateData,
  enqueueOfflineAdminAction,
  getTotalOfflinePendingCount,
  loadOfflineAdminActionQueue,
  loadOfflineLiveSnapshot,
  removeOfflineAdminAction,
  saveOfflineLiveSnapshot,
} from './offlineQueue';

test('offlineLiveSnapshot saves, reloads, and clears only private user data on logout', () => {
  const mem = createMemoryStorage();
  assert.equal(loadOfflineLiveSnapshot(mem), null);

  saveOfflineLiveSnapshot(
    {
      user: {
        uid: 'admin_1',
        email: 'admin@exemple.fr',
        displayName: 'Admin Test',
        role: 'admin',
        createdAt: '2026-12-09T08:00:00.000Z',
        updatedAt: '2026-12-09T08:00:00.000Z',
      },
      enrollments: [
        {
          id: 'enr_cached',
          parentId: 'parent_1',
          parentName: 'Parent',
          parentEmail: 'parent@exemple.fr',
          childId: 'child_1',
          childName: 'Élève',
          courseId: 'c1',
          courseTitle: 'Maths',
          address: 'Cocody',
          preferredSchedule: 'Samedi',
          phone: '+22507000000',
          status: 'en_attente',
          paymentStatus: 'en_attente',
          paymentMethod: 'especes',
          amount: 45000,
          progressPercent: 0,
          completedSessions: 0,
          totalSessions: 8,
          createdAt: '2026-12-09T08:00:00.000Z',
          updatedAt: '2026-12-09T08:00:00.000Z',
        },
      ],
      courses: [
        {
          id: 'c1',
          title: 'Maths',
          category: 'Pédagogique',
          ageRange: '5ème - Terminale',
          minAge: 10,
          maxAge: 20,
          level: 'Débutant',
          durationHours: 12,
          sessionsCount: 8,
          price: 45000,
          imageUrl: '/icon.svg',
          shortDescription: 'Cours maths',
          description: 'Cours maths à domicile',
          objectives: [],
          program: [],
          active: true,
          createdAt: '2026-12-09T08:00:00.000Z',
        },
      ],
    },
    mem
  );

  const loaded = loadOfflineLiveSnapshot(mem);
  assert.ok(loaded);
  assert.equal(loaded.user?.uid, 'admin_1');
  assert.equal(loaded.enrollments.length, 1);
  assert.equal(loaded.courses?.length, 1);

  clearOfflineLivePrivateData(mem);
  const afterLogout = loadOfflineLiveSnapshot(mem);
  assert.ok(afterLogout);
  assert.equal(afterLogout.user, null);
  assert.equal(afterLogout.enrollments.length, 0);
  assert.equal(afterLogout.courses?.length, 1);
});

test('offlineAdminActionQueue merges enrollment updates, supersedes deleted courses, and counts pending items', () => {
  const mem = createMemoryStorage();
  const baseCourse = {
    id: 'c_new',
    title: 'Anglais',
    category: 'Pédagogique',
    ageRange: '5ème - Terminale',
    minAge: 10,
    maxAge: 20,
    level: 'Débutant' as const,
    durationHours: 12,
    sessionsCount: 8,
    price: 40000,
    imageUrl: '/icon.svg',
    shortDescription: 'Anglais',
    description: 'Cours d’anglais',
    objectives: [],
    program: [],
    active: true,
    createdAt: '2026-12-09T08:00:00.000Z',
  };

  enqueueOfflineAdminAction(
    {
      id: 'adm_c1',
      kind: 'save_course',
      targetId: 'c_new',
      course: baseCourse,
      createdAt: '2026-12-09T08:01:00.000Z',
    },
    mem
  );
  enqueueOfflineAdminAction(
    {
      id: 'adm_c2',
      kind: 'save_course',
      targetId: 'c_new',
      course: { ...baseCourse, price: 50000 },
      createdAt: '2026-12-09T08:02:00.000Z',
    },
    mem
  );

  assert.equal(loadOfflineAdminActionQueue(mem).length, 1);

  // Deleting the same course supersedes prior save_course
  enqueueOfflineAdminAction(
    {
      id: 'adm_c3',
      kind: 'delete_course',
      targetId: 'c_new',
      courseId: 'c_new',
      createdAt: '2026-12-09T08:03:00.000Z',
    },
    mem
  );

  const afterDel = loadOfflineAdminActionQueue(mem);
  assert.equal(afterDel.length, 1);
  assert.equal(afterDel[0].kind, 'delete_course');

  // Consecutive enrollment updates merge cleanly
  enqueueOfflineAdminAction(
    {
      id: 'adm_e1',
      kind: 'update_enrollment',
      targetId: 'enr_9',
      enrollmentId: 'enr_9',
      updates: { status: 'confirmee' },
      createdAt: '2026-12-09T08:04:00.000Z',
    },
    mem
  );
  enqueueOfflineAdminAction(
    {
      id: 'adm_e2',
      kind: 'update_enrollment',
      targetId: 'enr_9',
      enrollmentId: 'enr_9',
      updates: { paymentStatus: 'paye' },
      createdAt: '2026-12-09T08:05:00.000Z',
    },
    mem
  );

  const queue = loadOfflineAdminActionQueue(mem);
  assert.equal(queue.length, 2);
  const enrAction = queue.find((a) => a.kind === 'update_enrollment');
  assert.ok(enrAction && enrAction.kind === 'update_enrollment');
  assert.equal(enrAction.updates.status, 'confirmee');
  assert.equal(enrAction.updates.paymentStatus, 'paye');

  assert.equal(getTotalOfflinePendingCount(mem), 2);
  removeOfflineAdminAction('adm_c3', mem);
  assert.equal(getTotalOfflinePendingCount(mem), 1);

  enqueueOfflineAdminAction(
    {
      id: 'adm_faq_1',
      kind: 'save_faq',
      targetId: 'faq_1',
      faq: {
        id: 'faq_1',
        question: 'Comment payer ?',
        answer: 'Pas de paiement en ligne.',
        category: 'Tarifs',
        order: 1,
        active: true,
        createdAt: '2026-12-09T08:06:00.000Z',
        updatedAt: '2026-12-09T08:06:00.000Z',
      },
      createdAt: '2026-12-09T08:06:00.000Z',
    },
    mem
  );
  enqueueOfflineAdminAction(
    {
      id: 'adm_faq_del_1',
      kind: 'delete_faq',
      targetId: 'faq_1',
      faqId: 'faq_1',
      createdAt: '2026-12-09T08:07:00.000Z',
    },
    mem
  );
  const afterFaqDel = loadOfflineAdminActionQueue(mem);
  assert.equal(afterFaqDel.length, 2);
  assert.equal(afterFaqDel[1].kind, 'delete_faq');
});

