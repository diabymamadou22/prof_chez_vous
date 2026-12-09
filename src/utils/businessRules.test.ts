import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEnrollmentsCsv,
  buildRegisteredDirectory,
  calculateAgeFromBirthDate,
  calculateProgressPercent,
  computeAdminMetrics,
  computeTrainerMetrics,
  filterAndSortEnrollments,
  filterCourses,
  generateCertificateNumber,
  sortSchoolLevels,
} from './businessRules';
import type { AppUser, ChildProfile, Course, Enrollment, SchoolLevel } from '../types/domain';

const sampleCourses: Course[] = [
  {
    id: 'c1',
    title: 'Initiation au Code Scratch',
    category: 'Code & Logique',
    ageRange: '7 - 11 ans',
    minAge: 7,
    maxAge: 11,
    level: 'Débutant',
    durationHours: 12,
    sessionsCount: 8,
    price: 45000,
    imageUrl: '/img1.jpg',
    shortDescription: 'Créer des jeux avec Scratch.',
    description: 'Description complète',
    objectives: ['Logique'],
    program: ['Module 1'],
    active: true,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'c2',
    title: 'Robotique Arduino Junior',
    category: 'Robotique',
    ageRange: '11 - 16 ans',
    minAge: 11,
    maxAge: 16,
    level: 'Intermédiaire',
    durationHours: 16,
    sessionsCount: 10,
    price: 75000,
    imageUrl: '/img2.jpg',
    shortDescription: 'Construire un robot autonome.',
    description: 'Description complète',
    objectives: ['Capteurs'],
    program: ['Module 1'],
    active: false,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
];

const sampleEnrollments: Enrollment[] = [
  {
    id: 'enr_abc123',
    parentId: 'p1',
    parentName: 'Aminata Diallo',
    parentEmail: 'aminata@example.com',
    childId: 'ch1',
    childName: 'Kofi Diallo',
    courseId: 'c1',
    courseTitle: 'Initiation au Code Scratch',
    trainerId: 't1',
    trainerName: 'Marc Kouassi',
    address: 'Cocody Riviera 2, Rue des Jardins',
    preferredSchedule: 'Mercredi 15h00',
    phone: '+2250701020304',
    status: 'terminee',
    paymentStatus: 'paye',
    paymentMethod: 'mobile_money',
    amount: 45000,
    progressPercent: 100,
    completedSessions: 8,
    totalSessions: 8,
    certificateNumber: 'SCV-2026-ABC123',
    createdAt: '2026-12-04T09:00:00.000Z',
    updatedAt: '2026-12-04T11:00:00.000Z',
  },
  {
    id: 'enr_xyz789',
    parentId: 'p2',
    parentName: 'Jean Moreau',
    parentEmail: 'jean@example.com',
    childId: 'ch2',
    childName: 'Lina Moreau',
    courseId: 'c2',
    courseTitle: 'Robotique Arduino Junior',
    address: 'Plateau, Avenue Delafosse',
    preferredSchedule: 'Samedi 10h00',
    phone: '+2250501020304',
    status: 'en_attente',
    paymentStatus: 'en_attente',
    paymentMethod: 'carte',
    amount: 75000,
    progressPercent: 0,
    completedSessions: 0,
    totalSessions: 10,
    createdAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  },
];

test('generateCertificateNumber formats deterministic unique ID', () => {
  assert.equal(generateCertificateNumber('enr_abc123', 2026), 'SCV-2026-ABC123');
});

test('calculateProgressPercent clamps and rounds cleanly', () => {
  assert.equal(calculateProgressPercent(4, 8), 50);
  assert.equal(calculateProgressPercent(10, 8), 100);
  assert.equal(calculateProgressPercent(0, 0), 0);
});

test('calculateAgeFromBirthDate computes exact age before and after birthday', () => {
  const ref = new Date('2026-06-15T12:00:00.000Z');
  assert.equal(calculateAgeFromBirthDate('2016-06-10', ref), 10);
  assert.equal(calculateAgeFromBirthDate('2016-06-20', ref), 9);
});

test('filterCourses filters by active flag, category, age, maxPrice, and accent-insensitive title/category search', () => {
  assert.equal(filterCourses(sampleCourses, { onlyActive: true }).length, 1);
  assert.equal(filterCourses(sampleCourses, { age: 11 }).length, 2);
  assert.equal(filterCourses(sampleCourses, { age: 9, maxPrice: 50000 }).length, 1);
  assert.equal(filterCourses(sampleCourses, { category: 'Robotique' }).length, 1);
  assert.equal(filterCourses(sampleCourses, { search: 'initiation scratch' }).length, 1);
  assert.equal(filterCourses(sampleCourses, { search: 'Code & Logique' }).length, 1);
  assert.equal(filterCourses(sampleCourses, { search: 'intermediaire arduino' }).length, 1);
});

test('filterAndSortEnrollments filters by query and sorts correctly', () => {
  const onlyPending = filterAndSortEnrollments(sampleEnrollments, { status: 'en_attente' });
  assert.equal(onlyPending.length, 1);
  assert.equal(onlyPending[0].childName, 'Lina Moreau');

  const byChild = filterAndSortEnrollments(sampleEnrollments, { sortBy: 'child_asc' });
  assert.equal(byChild[0].childName, 'Kofi Diallo');
});

test('computeAdminMetrics aggregates today enrollments, revenue, and top courses', () => {
  const metrics = computeAdminMetrics(sampleEnrollments, new Date('2026-12-04T15:00:00.000Z'));
  assert.equal(metrics.totalEnrollments, 2);
  assert.equal(metrics.todayEnrollments, 1);
  assert.equal(metrics.confirmedRevenue, 45000);
  assert.equal(metrics.pendingCount, 1);
  assert.equal(metrics.completedCount, 1);
  assert.equal(metrics.topCourses.length, 2);
});

test('buildEnrollmentsCsv produces valid UTF-8 BOM semicolon CSV with escaped fields', () => {
  const csv = buildEnrollmentsCsv(sampleEnrollments);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Kofi Diallo'));
  assert.ok(csv.includes('SCV-2026-ABC123'));
});

test('sortSchoolLevels orders by numeric order and optionally filters inactive levels', () => {
  const levels: SchoolLevel[] = [
    { id: 'l2', name: 'CM1', order: 4, active: true, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'l1', name: 'CP', order: 1, active: true, createdAt: '2026-12-01T00:00:00Z' },
    { id: 'l3', name: 'Terminale', order: 12, active: false, createdAt: '2026-12-01T00:00:00Z' },
  ];
  const activeSorted = sortSchoolLevels(levels, true);
  assert.equal(activeSorted.length, 2);
  assert.equal(activeSorted[0].name, 'CP');
  assert.equal(activeSorted[1].name, 'CM1');
});

test('buildRegisteredDirectory merges users, children, and enrollments and filters by role/search', () => {
  const users: AppUser[] = [
    {
      uid: 'p1',
      email: 'aminata@example.com',
      displayName: 'Aminata Diallo',
      role: 'parent',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ];
  const children: ChildProfile[] = [
    {
      id: 'ch1',
      parentId: 'p1',
      firstName: 'Kofi',
      lastName: 'Diallo',
      birthDate: '2016-05-14',
      schoolLevel: 'CM2',
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];
  const all = buildRegisteredDirectory(users, children, sampleEnrollments);
  assert.equal(all.length, 2);
  const kofiParent = all.find((r) => r.user.uid === 'p1');
  assert.ok(kofiParent);
  assert.equal(kofiParent.children.length, 1);
  assert.equal(kofiParent.totalSpent, 45000);

  const filtered = buildRegisteredDirectory(users, children, sampleEnrollments, {
    search: 'Moreau',
    role: 'parent',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].user.displayName, 'Jean Moreau');
});

test('computeTrainerMetrics summarizes unique students, active trainings, sessions, and average progress', () => {
  const trainerEnrollments: Enrollment[] = [
    ...sampleEnrollments,
    {
      ...sampleEnrollments[1],
      id: 'enr_active_2',
      childId: 'ch2',
      childName: 'Lina Moreau',
      status: 'en_cours',
      progressPercent: 50,
      completedSessions: 5,
      totalSessions: 10,
    },
    {
      ...sampleEnrollments[1],
      id: 'enr_refused',
      childId: 'ch_ref',
      childName: 'Refuse Test',
      status: 'refusee',
      progressPercent: 0,
      completedSessions: 0,
      totalSessions: 10,
    },
  ];
  const stats = computeTrainerMetrics(trainerEnrollments);
  assert.equal(stats.totalStudents, 2);
  assert.equal(stats.activeTrainings, 2);
  assert.equal(stats.completedTrainings, 1);
  assert.equal(stats.completedSessions, 13);
  assert.equal(stats.totalSessions, 28);
  assert.equal(stats.averageProgress, 50);

  const empty = computeTrainerMetrics([]);
  assert.equal(empty.totalStudents, 0);
  assert.equal(empty.activeTrainings, 0);
  assert.equal(empty.averageProgress, 0);
});

import {
  buildPhoneLinks,
  computeSelectedCoursesSummary,
  createNumericApplicantId,
  createUniqueId,
  deriveShortDescription,
  inferCourseAgeBounds,
  isValidPhoneNumber,
} from './businessRules';

test('deriveShortDescription normalizes whitespace and truncates cleanly at word boundary', () => {
  assert.equal(deriveShortDescription('  Cours   pratique de mathématiques  ', 280), 'Cours pratique de mathématiques');
  const long = 'Formation complète en développement web moderne avec projets pratiques à domicile pour réussir rapidement.';
  const short = deriveShortDescription(long, 50);
  assert.ok(short.length <= 50);
  assert.ok(short.endsWith('…'));
});

test('inferCourseAgeBounds infers valid Firestore age bounds from category and label', () => {
  assert.deepEqual(inferCourseAgeBounds('Formation Professionnelle', 'Tout public (Pro)'), {
    minAge: 15,
    maxAge: 20,
  });
  assert.deepEqual(inferCourseAgeBounds('Pédagogique', '7 - 12 ans'), {
    minAge: 7,
    maxAge: 12,
  });
  assert.deepEqual(inferCourseAgeBounds('Pédagogique', '5ème - Terminale'), {
    minAge: 10,
    maxAge: 20,
  });
});

test('isValidPhoneNumber enforces valid phone format and at least 8 digits', () => {
  assert.equal(isValidPhoneNumber('+223 70 12 34 56'), true);
  assert.equal(isValidPhoneNumber('0709112233'), true);
  assert.equal(isValidPhoneNumber('12345'), false);
  assert.equal(isValidPhoneNumber('abcdef'), false);
  assert.equal(isValidPhoneNumber(''), false);
});

test('buildPhoneLinks produces tel, sms, and WhatsApp links cleanly', () => {
  const links = buildPhoneLinks('+223 70 12 34 56', 'Bonjour');
  assert.ok(links);
  assert.equal(links.telHref, 'tel:+22370123456');
  assert.equal(links.smsHref, 'sms:+22370123456?body=Bonjour');
  assert.equal(links.whatsappHref, 'https://wa.me/22370123456?text=Bonjour');
  assert.equal(buildPhoneLinks('123'), null);
});

test('createUniqueId and createNumericApplicantId produce valid collision-free Firestore IDs', () => {
  const ids = new Set(Array.from({ length: 20 }, () => createUniqueId('enr')));
  assert.equal(ids.size, 20);
  for (const id of ids) {
    assert.match(id, /^enr_[a-zA-Z0-9_-]+$/);
  }

  const applicantId = createNumericApplicantId();
  assert.match(applicantId, /^inscrit_[0-9]+$/);
});

test('computeSelectedCoursesSummary totals multiple selected courses and applies homeFee once', () => {
  const summary = computeSelectedCoursesSummary(sampleCourses, 5000);
  assert.equal(summary.count, 2);
  assert.equal(summary.coursesTotal, 120000);
  assert.equal(summary.homeFee, 5000);
  assert.equal(summary.grandTotal, 125000);
  assert.equal(summary.totalHours, 28);
  assert.equal(summary.totalSessions, 18);

  const empty = computeSelectedCoursesSummary([], 5000);
  assert.equal(empty.count, 0);
  assert.equal(empty.grandTotal, 0);
});

import {
  sortByCreatedAsc,
  sortByCreatedDesc,
  sortCertificatesDesc,
  sortFaqs,
  sortSessionsAsc,
  sortUsersDesc,
} from './businessRules';
import type { FaqItem } from '../types/domain';

test('deterministic sorters guarantee identical ordering across devices', () => {
  const dated = [
    { id: 'b_item', createdAt: '2026-12-02T10:00:00.000Z' },
    { id: 'a_item', createdAt: '2026-12-02T10:00:00.000Z' },
    { id: 'newest', createdAt: '2026-12-05T10:00:00.000Z' },
    { id: 'oldest', createdAt: '2026-12-01T10:00:00.000Z' },
  ];
  assert.deepEqual(
    sortByCreatedDesc(dated).map((i) => i.id),
    ['newest', 'a_item', 'b_item', 'oldest']
  );
  assert.deepEqual(
    sortByCreatedAsc(dated).map((i) => i.id),
    ['oldest', 'a_item', 'b_item', 'newest']
  );

  const users = [
    {
      uid: 'u_2',
      email: 'b@x.com',
      displayName: 'B',
      role: 'parent' as const,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      uid: 'u_1',
      email: 'a@x.com',
      displayName: 'A',
      role: 'parent' as const,
      createdAt: '2026-12-03T10:00:00.000Z',
      updatedAt: '2026-12-03T10:00:00.000Z',
    },
  ];
  assert.deepEqual(
    sortUsersDesc(users).map((u) => u.uid),
    ['u_1', 'u_2']
  );

  const certs = [
    { certificateNumber: 'SCV-2026-000001', createdAt: '2026-12-01T10:00:00.000Z' },
    { certificateNumber: 'SCV-2026-000002', createdAt: '2026-12-04T10:00:00.000Z' },
  ];
  assert.deepEqual(
    sortCertificatesDesc(certs).map((c) => c.certificateNumber),
    ['SCV-2026-000002', 'SCV-2026-000001']
  );

  const sessions = [
    { id: 's3', sessionNumber: 3, createdAt: '2026-12-01T10:00:00.000Z' },
    { id: 's1', sessionNumber: 1, createdAt: '2026-12-03T10:00:00.000Z' },
    { id: 's2', sessionNumber: 2, createdAt: '2026-12-02T10:00:00.000Z' },
  ];
  assert.deepEqual(
    sortSessionsAsc(sessions).map((s) => s.id),
    ['s1', 's2', 's3']
  );

  const faqs: FaqItem[] = [
    {
      id: 'f2',
      question: 'Q2',
      answer: 'A2',
      order: 2,
      active: false,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'f1',
      question: 'Q1',
      answer: 'A1',
      order: 1,
      active: true,
      createdAt: '2026-12-02T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    },
    {
      id: 'f3',
      question: 'Q3',
      answer: 'A3',
      order: 2,
      active: true,
      createdAt: '2026-12-03T10:00:00.000Z',
      updatedAt: '2026-12-03T10:00:00.000Z',
    },
  ];
  assert.deepEqual(
    sortFaqs(faqs, false).map((f) => f.id),
    ['f1', 'f2', 'f3']
  );
  assert.deepEqual(
    sortFaqs(faqs, true).map((f) => f.id),
    ['f1', 'f3']
  );
});


