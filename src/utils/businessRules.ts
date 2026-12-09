import type {
  AppUser,
  ChildProfile,
  Course,
  Enrollment,
  EnrollmentStatus,
  FaqItem,
  PaymentMethod,
  PaymentStatus,
  SchoolLevel,
  UserRole,
} from '../types/domain';

export function formatCurrency(amount: number, currency = 'FCFA'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `${safe.toLocaleString('fr-FR')} ${currency}`.trim();
}

export function generateCertificateNumber(enrollmentId: string, year = new Date().getFullYear()): string {
  const cleanId = enrollmentId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const suffix = (cleanId.slice(-6) || '000001').padStart(6, '0');
  return `SCV-${year}-${suffix}`;
}

export function calculateProgressPercent(completedSessions: number, totalSessions: number): number {
  if (totalSessions <= 0) return 0;
  const clamped = Math.max(0, Math.min(completedSessions, totalSessions));
  return Math.round((clamped / totalSessions) * 100);
}

export function calculateAgeFromBirthDate(birthDateStr: string, referenceDate = new Date()): number | null {
  if (!birthDateStr) return null;
  const dob = new Date(birthDateStr);
  if (Number.isNaN(dob.getTime())) return null;
  let age = referenceDate.getFullYear() - dob.getFullYear();
  const monthDiff = referenceDate.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export interface CourseFilterCriteria {
  category?: string;
  age?: number | null;
  maxPrice?: number | null;
  search?: string;
  onlyActive?: boolean;
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterCourses(courses: Course[], criteria: CourseFilterCriteria): Course[] {
  const normalizedQuery = normalizeSearchText(criteria.search ?? '');
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
  return courses.filter((course) => {
    if (criteria.onlyActive && !course.active) return false;
    if (criteria.category && criteria.category !== 'Toutes' && course.category !== criteria.category) {
      return false;
    }
    if (typeof criteria.age === 'number' && !Number.isNaN(criteria.age)) {
      if (criteria.age < course.minAge || criteria.age > course.maxAge) {
        return false;
      }
    }
    if (typeof criteria.maxPrice === 'number' && criteria.maxPrice > 0) {
      if (course.price > criteria.maxPrice) {
        return false;
      }
    }
    if (tokens.length > 0) {
      const hay = normalizeSearchText(
        `${course.title} ${course.category} ${course.shortDescription} ${course.level} ${course.ageRange}`
      );
      if (!tokens.every((token) => hay.includes(token))) return false;
    }
    return true;
  });
}

export interface EnrollmentFilterCriteria {
  search?: string;
  status?: EnrollmentStatus | 'tous';
  sortBy?: 'date_desc' | 'date_asc' | 'amount_desc' | 'child_asc';
}

export function filterAndSortEnrollments(
  enrollments: Enrollment[],
  criteria: EnrollmentFilterCriteria
): Enrollment[] {
  const query = (criteria.search ?? '').trim().toLowerCase();
  const filtered = enrollments.filter((item) => {
    if (criteria.status && criteria.status !== 'tous' && item.status !== criteria.status) {
      return false;
    }
    if (query) {
      const hay = `${item.parentName} ${item.parentEmail} ${item.phone} ${item.childName} ${item.courseTitle} ${item.address} ${item.trainerName ?? ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (criteria.sortBy) {
    case 'date_asc':
      sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      break;
    case 'amount_desc':
      sorted.sort((a, b) => b.amount - a.amount);
      break;
    case 'child_asc':
      sorted.sort((a, b) => a.childName.localeCompare(b.childName, 'fr'));
      break;
    case 'date_desc':
    default:
      sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      break;
  }
  return sorted;
}

export interface AdminDashboardMetrics {
  totalEnrollments: number;
  todayEnrollments: number;
  confirmedRevenue: number;
  pendingCount: number;
  completedCount: number;
  topCourses: { name: string; inscriptions: number; revenus: number }[];
  statusBreakdown: { name: string; value: number }[];
}

export function computeAdminMetrics(
  enrollments: Enrollment[],
  referenceDate = new Date()
): AdminDashboardMetrics {
  const todayPrefix = referenceDate.toISOString().slice(0, 10);

  let todayEnrollments = 0;
  let confirmedRevenue = 0;
  let pendingCount = 0;
  let completedCount = 0;

  const courseAgg = new Map<string, { inscriptions: number; revenus: number }>();
  const statusAgg: Record<EnrollmentStatus, number> = {
    en_attente: 0,
    confirmee: 0,
    en_cours: 0,
    terminee: 0,
    refusee: 0,
  };

  for (const e of enrollments) {
    if (e.createdAt.slice(0, 10) === todayPrefix) {
      todayEnrollments += 1;
    }
    if (e.paymentStatus === 'paye' || (e.status !== 'refusee' && e.status !== 'en_attente')) {
      confirmedRevenue += e.amount;
    }
    if (e.status === 'en_attente') pendingCount += 1;
    if (e.status === 'terminee') completedCount += 1;

    statusAgg[e.status] = (statusAgg[e.status] ?? 0) + 1;

    const currentCourse = courseAgg.get(e.courseTitle) ?? { inscriptions: 0, revenus: 0 };
    currentCourse.inscriptions += 1;
    if (e.status !== 'refusee') {
      currentCourse.revenus += e.amount;
    }
    courseAgg.set(e.courseTitle, currentCourse);
  }

  const topCourses = Array.from(courseAgg.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.inscriptions - a.inscriptions)
    .slice(0, 6);

  const statusBreakdown = [
    { name: 'En attente', value: statusAgg.en_attente },
    { name: 'Confirmées', value: statusAgg.confirmee },
    { name: 'En cours', value: statusAgg.en_cours },
    { name: 'Terminées', value: statusAgg.terminee },
    { name: 'Refusées', value: statusAgg.refusee },
  ];

  return {
    totalEnrollments: enrollments.length,
    todayEnrollments,
    confirmedRevenue,
    pendingCount,
    completedCount,
    topCourses,
    statusBreakdown,
  };
}

export interface TrainerDashboardMetrics {
  totalStudents: number;
  activeTrainings: number;
  completedTrainings: number;
  completedSessions: number;
  totalSessions: number;
  averageProgress: number;
}

export function computeTrainerMetrics(enrollments: Enrollment[]): TrainerDashboardMetrics {
  const activeStudents = new Set<string>();
  let activeTrainings = 0;
  let completedTrainings = 0;
  let completedSessions = 0;
  let totalSessions = 0;
  let progressSum = 0;
  let nonRefusedCount = 0;

  for (const e of enrollments) {
    if (e.status !== 'refusee') {
      activeStudents.add(e.childId || e.childName);
      nonRefusedCount += 1;
      progressSum += e.progressPercent;
      completedSessions += e.completedSessions;
      totalSessions += e.totalSessions;
    }

    if (e.status === 'terminee') {
      completedTrainings += 1;
    } else if (e.status !== 'refusee') {
      activeTrainings += 1;
    }
  }

  return {
    totalStudents: activeStudents.size,
    activeTrainings,
    completedTrainings,
    completedSessions,
    totalSessions,
    averageProgress: nonRefusedCount > 0 ? Math.round(progressSum / nonRefusedCount) : 0,
  };
}

export function getStatusLabel(status: EnrollmentStatus): string {
  const labels: Record<EnrollmentStatus, string> = {
    en_attente: 'En attente',
    confirmee: 'Confirmée',
    en_cours: 'En cours',
    terminee: 'Terminée',
    refusee: 'Refusée',
  };
  return labels[status];
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  const labels: Record<PaymentStatus, string> = {
    en_attente: 'En attente',
    paye: 'Payé',
    echoue: 'Échoué',
  };
  return labels[status];
}

export function getPaymentMethodLabel(method: PaymentMethod): string {
  const labels: Record<PaymentMethod, string> = {
    mobile_money: 'Mobile Money (Orange / Wave / MTN)',
    carte: 'Carte bancaire (Visa / Mastercard)',
    especes: 'Règlement au 1er passage',
  };
  return labels[method];
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '');
  if (/[;"\n\r,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildEnrollmentsCsv(enrollments: Enrollment[]): string {
  const headers = [
    'ID',
    'Parent',
    'Email Parent',
    'Téléphone',
    'Enfant',
    'Formation',
    'Formateur',
    'Adresse',
    'Horaires',
    'Statut',
    'Paiement',
    'Montant',
    'Progression (%)',
    'Certificat',
    'Date création',
  ];

  const rows = enrollments.map((e) =>
    [
      e.id,
      e.parentName,
      e.parentEmail,
      e.phone,
      e.childName,
      e.courseTitle,
      e.trainerName ?? 'Non assigné',
      e.address,
      e.preferredSchedule,
      getStatusLabel(e.status),
      getPaymentStatusLabel(e.paymentStatus),
      e.amount,
      e.progressPercent,
      e.certificateNumber ?? '',
      e.createdAt.slice(0, 10),
    ]
      .map(escapeCsvCell)
      .join(';')
  );

  return `\uFEFF${headers.map(escapeCsvCell).join(';')}\n${rows.join('\n')}`;
}

export function sortSchoolLevels(levels: SchoolLevel[], onlyActive = false): SchoolLevel[] {
  return [...levels]
    .filter((lvl) => (onlyActive ? lvl.active : true))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'fr'));
}

export interface RegisteredPersonSummary {
  user: AppUser;
  children: ChildProfile[];
  enrollments: Enrollment[];
  totalSpent: number;
}

export function buildRegisteredDirectory(
  users: AppUser[],
  children: ChildProfile[],
  enrollments: Enrollment[],
  options?: { search?: string; role?: UserRole | 'tous' }
): RegisteredPersonSummary[] {
  const userMap = new Map<string, AppUser>();
  for (const u of users) {
    userMap.set(u.uid, u);
  }
  // Ensure any parent appearing in enrollments is also surfaced even if user doc wasn't synced yet
  for (const e of enrollments) {
    if (!userMap.has(e.parentId)) {
      userMap.set(e.parentId, {
        uid: e.parentId,
        email: e.parentEmail,
        displayName: e.parentName,
        phone: e.phone,
        address: e.address,
        role: 'parent',
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
      });
    }
  }

  const query = (options?.search ?? '').trim().toLowerCase();
  const roleFilter = options?.role ?? 'tous';

  const result: RegisteredPersonSummary[] = [];
  for (const u of userMap.values()) {
    if (roleFilter !== 'tous' && u.role !== roleFilter) continue;

    const userChildren = children.filter((c) => c.parentId === u.uid);
    const userEnrollments = enrollments.filter((e) => e.parentId === u.uid);
    const totalSpent = userEnrollments
      .filter((e) => e.status !== 'refusee')
      .reduce((acc, e) => acc + e.amount, 0);

    if (query) {
      const childNames = userChildren.map((c) => `${c.firstName} ${c.lastName} ${c.schoolLevel}`).join(' ');
      const enrollmentText = userEnrollments
        .map((e) => `${e.childName} ${e.courseTitle} ${e.address} ${e.phone}`)
        .join(' ');
      const hay = `${u.displayName} ${u.email} ${u.phone ?? ''} ${u.address ?? ''} ${childNames} ${enrollmentText}`.toLowerCase();
      if (!hay.includes(query)) continue;
    }

    result.push({
      user: u,
      children: userChildren,
      enrollments: userEnrollments,
      totalSpent,
    });
  }

  return result.sort((a, b) => b.user.createdAt.localeCompare(a.user.createdAt));
}

export function isValidPhoneNumber(value: string | undefined | null): boolean {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.length > 30) return false;
  if (!/^[+]?[0-9\s().-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export interface PhoneContactLinks {
  displayPhone: string;
  telHref: string;
  smsHref: string;
  whatsappHref: string;
}

export function buildPhoneLinks(
  phone: string | undefined | null,
  defaultMessage?: string
): PhoneContactLinks | null {
  const displayPhone = (phone ?? '').trim();
  const digits = displayPhone.replace(/\D/g, '');
  if (digits.length < 6) return null;

  const hasPlus = displayPhone.startsWith('+');
  const telTarget = hasPlus ? `+${digits}` : digits;
  const waDigits = digits.startsWith('00') ? digits.slice(2) : digits;
  const encodedMsg = defaultMessage ? encodeURIComponent(defaultMessage) : '';

  return {
    displayPhone,
    telHref: `tel:${telTarget}`,
    smsHref: encodedMsg ? `sms:${telTarget}?body=${encodedMsg}` : `sms:${telTarget}`,
    whatsappHref: encodedMsg
      ? `https://wa.me/${waDigits}?text=${encodedMsg}`
      : `https://wa.me/${waDigits}`,
  };
}

export function deriveShortDescription(description: string, maxLen = 280): string {
  const normalized = description.trim().replace(/\s+/g, ' ');
  if (!normalized) return '';
  if (normalized.length <= maxLen) return normalized;
  const slice = normalized.slice(0, Math.max(10, maxLen - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.trim()}…`;
}

export function inferCourseAgeBounds(
  category: string,
  ageRange?: string
): { minAge: number; maxAge: number } {
  const label = (ageRange ?? '').toLowerCase();
  const rangeMatch = label.match(/(\d{1,2})\s*[-à]\s*(\d{1,2})\s*ans?/);
  if (rangeMatch) {
    const rawMin = Number(rangeMatch[1]);
    const rawMax = Number(rangeMatch[2]);
    const minAge = Math.max(3, Math.min(18, rawMin));
    const maxAge = Math.max(minAge, Math.min(20, rawMax));
    return { minAge, maxAge };
  }

  if (category.toLowerCase().includes('professionnel') || label.includes('pro') || label.includes('adulte')) {
    return { minAge: 15, maxAge: 20 };
  }
  if (
    label.includes('5ème') ||
    label.includes('6ème') ||
    label.includes('7ème') ||
    label.includes('8ème') ||
    label.includes('9ème')
  ) {
    return { minAge: 10, maxAge: 20 };
  }
  if (label.includes('terminale') || label.includes('11ème') || label.includes('10ème')) {
    return { minAge: 14, maxAge: 20 };
  }
  return { minAge: 10, maxAge: 20 };
}

export function createUniqueId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'id';
  const rand = Math.random().toString(36).slice(2, 7);
  return `${safePrefix}_${Date.now()}_${rand}`;
}

export function createNumericApplicantId(): string {
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `inscrit_${Date.now()}${suffix}`;
}

export interface SelectedCoursesSummary {
  count: number;
  coursesTotal: number;
  homeFee: number;
  grandTotal: number;
  totalHours: number;
  totalSessions: number;
}

export function computeSelectedCoursesSummary(
  courses: Course[],
  homeFee = 0
): SelectedCoursesSummary {
  const safeFee = courses.length > 0 ? Math.max(0, Number(homeFee) || 0) : 0;
  let coursesTotal = 0;
  let totalHours = 0;
  let totalSessions = 0;
  for (const c of courses) {
    coursesTotal += Math.max(0, Number(c.price) || 0);
    totalHours += Math.max(0, Number(c.durationHours) || 0);
    totalSessions += Math.max(0, Number(c.sessionsCount) || 0);
  }
  return {
    count: courses.length,
    coursesTotal,
    homeFee: safeFee,
    grandTotal: coursesTotal + safeFee,
    totalHours,
    totalSessions,
  };
}

function toTimestampMs(iso: string | undefined): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function sortByCreatedDesc<T extends { createdAt?: string; id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const diff = toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
}

export function sortByCreatedAsc<T extends { createdAt?: string; id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const diff = toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
}

export function sortUsersDesc(users: AppUser[]): AppUser[] {
  return [...users].sort((a, b) => {
    const diff = toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
    return diff !== 0 ? diff : a.uid.localeCompare(b.uid);
  });
}

export function sortCertificatesDesc<T extends { createdAt?: string; certificateNumber: string }>(
  certs: T[]
): T[] {
  return [...certs].sort((a, b) => {
    const diff = toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
    return diff !== 0 ? diff : a.certificateNumber.localeCompare(b.certificateNumber);
  });
}

export function sortSessionsAsc<T extends { sessionNumber: number; createdAt?: string; id: string }>(
  sessions: T[]
): T[] {
  return [...sessions].sort((a, b) => {
    if (a.sessionNumber !== b.sessionNumber) {
      return a.sessionNumber - b.sessionNumber;
    }
    const diff = toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
}

export function sortFaqs(faqs: FaqItem[], onlyActive = false): FaqItem[] {
  return [...faqs]
    .filter((item) => (onlyActive ? item.active : true))
    .sort((a, b) => {
      if (a.order !== b.order) return a.order - b.order;
      const diff = toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt);
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
}


