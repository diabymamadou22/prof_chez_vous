export type UserRole = 'parent' | 'formateur' | 'admin';

export type CourseLevel = 'Débutant' | 'Intermédiaire' | 'Avancé';

export type EnrollmentStatus =
  | 'en_attente'
  | 'confirmee'
  | 'en_cours'
  | 'terminee'
  | 'refusee';

export type TeacherApplicationStatus = 'en_attente' | 'acceptee' | 'refusee';

export type PaymentStatus = 'en_attente' | 'paye' | 'echoue';

export type PaymentMethod = 'mobile_money' | 'carte' | 'especes';

export type SessionStatus = 'planifiee' | 'effectuee' | 'annulee';

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  address?: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
}

export interface ChildProfile {
  id: string;
  parentId: string;
  enrollmentId?: string;
  firstName: string;
  lastName: string;
  birthDate: string;
  schoolLevel: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  createdAt: string;
}

export interface SchoolLevel {
  id: string;
  name: string;
  order: number;
  active: boolean;
  createdAt: string;
}

export interface Course {
  id: string;
  title: string;
  category: string;
  ageRange: string;
  minAge: number;
  maxAge: number;
  level: CourseLevel;
  durationHours: number;
  sessionsCount: number;
  price: number;
  imageUrl: string;
  shortDescription: string;
  description: string;
  objectives: string[];
  program: string[];
  active: boolean;
  createdAt: string;
}

export interface Trainer {
  id: string;
  userId?: string;
  fullName: string;
  email: string;
  phone: string;
  specialty: string;
  cityZone: string;
  active: boolean;
  createdAt: string;
}

export interface TrainerInvite {
  id: string;
  email: string;
  trainerId: string;
  fullName: string;
  active: boolean;
  createdAt: string;
}

export interface TeacherApplication {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  specialty: string;
  teachingTracks: string;
  cityZone: string;
  experience: string;
  availability: string;
  status: TeacherApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Enrollment {
  id: string;
  parentId: string;
  parentName: string;
  parentEmail: string;
  childId: string;
  childName: string;
  courseId: string;
  courseTitle: string;
  trainerId?: string;
  trainerUserId?: string;
  trainerName?: string;
  address: string;
  preferredSchedule: string;
  phone: string;
  status: EnrollmentStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  amount: number;
  progressPercent: number;
  completedSessions: number;
  totalSessions: number;
  trainerNotes?: string;
  certificateNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrainingSession {
  id: string;
  enrollmentId: string;
  parentId: string;
  trainerId: string;
  sessionNumber: number;
  scheduledDate: string;
  status: SessionStatus;
  summary?: string;
  createdAt: string;
}

export interface CertificateRecord {
  certificateNumber: string;
  enrollmentId: string;
  parentId: string;
  childName: string;
  courseTitle: string;
  trainerName: string;
  issuedAtLabel: string;
  valid: boolean;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category?: string;
  order: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SiteSettings {
  siteName: string;
  slogan: string;
  logoUrl?: string;
  heroSubtitle?: string;
  heroDescription?: string;
  officeAddress?: string;
  serviceCities?: string;
  openingHours?: string;
  directorName?: string;
  legalNotice?: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  currency: string;
  homeFee: number;
  updatedAt: string;
}
