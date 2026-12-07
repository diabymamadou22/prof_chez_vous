import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, logFirestoreError, OperationType } from './firebase';
import type {
  AppNotification,
  AppUser,
  Category,
  CertificateRecord,
  ChildProfile,
  Course,
  Enrollment,
  SchoolLevel,
  SiteSettings,
  TeacherApplication,
  TeacherApplicationStatus,
  Trainer,
  TrainingSession,
  UserRole,
} from '../types/domain';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function isTransientUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: string }).code;
  const msg = ((error as { message?: string }).message ?? '').toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore')
  );
}

export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role?: UserRole;
}): Promise<AppUser> {
  const userPath = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    const normalizedEmail = params.email.toLowerCase();
    const isBootstrapAdmin =
      normalizedEmail === 'diaby607622@gmail.com' ||
      normalizedEmail === 'diabymamadou3344@gmail.com';
    if (snap.exists()) {
      const data = snap.data();
      const resolvedRole: UserRole = isBootstrapAdmin ? 'admin' : (data.role as UserRole);
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        phone: data.phone,
        address: data.address,
        role: resolvedRole,
        createdAt: tsToIso(data.createdAt),
        updatedAt: tsToIso(data.updatedAt),
      };
    }

    const assignedRole: UserRole = isBootstrapAdmin ? 'admin' : 'parent';
    const rawName = clampStr(params.displayName, 120);
    const safeDisplayName = rawName.length >= 2 ? rawName : 'Utilisateur';
    const rawEmail = clampStr(params.email, 200);
    const safeEmail = rawEmail.length >= 3 ? rawEmail : 'utilisateur@savoirchezvous.fr';

    const payload = {
      uid: clampStr(params.uid, 128),
      email: safeEmail,
      displayName: safeDisplayName,
      ...(params.phone ? { phone: clampStr(params.phone, 30) } : {}),
      role: assignedRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(ref, payload);
    const nowIso = new Date().toISOString();
    return {
      uid: payload.uid,
      email: payload.email,
      displayName: payload.displayName,
      phone: params.phone,
      role: assignedRole,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateUserDoc(
  uid: string,
  updates: Partial<Pick<AppUser, 'displayName' | 'email' | 'phone' | 'address'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.displayName !== undefined) cleanUpdates.displayName = clampStr(updates.displayName, 120);
    if (updates.email !== undefined) cleanUpdates.email = clampStr(updates.email, 200);
    if (updates.phone !== undefined) cleanUpdates.phone = clampStr(updates.phone, 30);
    if (updates.address !== undefined) cleanUpdates.address = clampStr(updates.address, 250);
    await updateDoc(doc(db, 'users', uid), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserDoc(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribePublicCourses(
  onData: (courses: Course[]) => void,
  onErrorFallback?: () => void
): Unsubscribe {
  const path = 'courses';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items: Course[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id ?? d.id,
          title: data.title,
          category: data.category,
          ageRange: data.ageRange,
          minAge: Number(data.minAge),
          maxAge: Number(data.maxAge),
          level: data.level,
          durationHours: Number(data.durationHours),
          sessionsCount: Number(data.sessionsCount),
          price: Number(data.price),
          imageUrl: data.imageUrl,
          shortDescription: data.shortDescription,
          description: data.description,
          objectives: Array.isArray(data.objectives) ? data.objectives : [],
          program: Array.isArray(data.program) ? data.program : [],
          active: Boolean(data.active),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onErrorFallback) onErrorFallback();
      if (isTransientUnavailableError(error)) return;
      logFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCategories(
  onData: (categories: Category[]) => void,
  onErrorFallback?: () => void
): Unsubscribe {
  const path = 'categories';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items: Category[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id ?? d.id,
          name: data.name,
          description: data.description,
          active: Boolean(data.active),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onErrorFallback) onErrorFallback();
      if (isTransientUnavailableError(error)) return;
      logFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSchoolLevels(
  onData: (levels: SchoolLevel[]) => void,
  onErrorFallback?: () => void
): Unsubscribe {
  const path = 'schoolLevels';
  return onSnapshot(
    collection(db, path),
    (snap) => {
      const items: SchoolLevel[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: data.id ?? d.id,
          name: data.name,
          order: Number(data.order),
          active: Boolean(data.active),
          createdAt: tsToIso(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onErrorFallback) onErrorFallback();
      if (isTransientUnavailableError(error)) return;
      logFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeSiteSettings(
  onData: (settings: SiteSettings | null) => void
): Unsubscribe {
  const path = 'settings/site';
  return onSnapshot(
    doc(db, 'settings', 'site'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        siteName: d.siteName,
        slogan: d.slogan,
        logoUrl: d.logoUrl,
        heroSubtitle: d.heroSubtitle,
        heroDescription: d.heroDescription,
        officeAddress: d.officeAddress,
        serviceCities: d.serviceCities,
        openingHours: d.openingHours,
        directorName: d.directorName,
        legalNotice: d.legalNotice,
        contactPhone: d.contactPhone,
        whatsappNumber: d.whatsappNumber,
        contactEmail: d.contactEmail,
        currency: d.currency,
        homeFee: Number(d.homeFee),
        updatedAt: tsToIso(d.updatedAt),
      });
    },
    (error) => {
      if (isTransientUnavailableError(error)) return;
      logFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeRoleCollections(
  user: AppUser,
  callbacks: {
    onChildren: (items: ChildProfile[]) => void;
    onEnrollments: (items: Enrollment[]) => void;
    onSessions: (items: TrainingSession[]) => void;
    onCertificates: (items: CertificateRecord[]) => void;
    onNotifications: (items: AppNotification[]) => void;
    onTrainers: (items: Trainer[]) => void;
    onTeacherApplications?: (items: TeacherApplication[]) => void;
    onUsers?: (items: AppUser[]) => void;
  }
): Unsubscribe[] {
  const unsubs: Unsubscribe[] = [];

  // Users (admin only)
  if (user.role === 'admin' && callbacks.onUsers) {
    const usersPath = 'users';
    const onUsersCb = callbacks.onUsers;
    unsubs.push(
      onSnapshot(
        collection(db, usersPath),
        (snap) => {
          onUsersCb(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                uid: data.uid ?? d.id,
                email: data.email,
                displayName: data.displayName,
                phone: data.phone,
                address: data.address,
                role: data.role as UserRole,
                createdAt: tsToIso(data.createdAt),
                updatedAt: tsToIso(data.updatedAt),
              };
            })
          );
        },
        (error) => {
          if (isTransientUnavailableError(error)) return;
          logFirestoreError(error, OperationType.LIST, usersPath);
        }
      )
    );
  }

  // Children
  const childrenPath = 'children';
  const childrenQuery =
    user.role === 'admin'
      ? collection(db, childrenPath)
      : query(collection(db, childrenPath), where('parentId', '==', user.uid));

  if (user.role === 'admin' || user.role === 'parent') {
    unsubs.push(
      onSnapshot(
        childrenQuery,
        (snap) => {
          callbacks.onChildren(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: data.id ?? d.id,
                parentId: data.parentId,
                firstName: data.firstName,
                lastName: data.lastName,
                birthDate: data.birthDate,
                schoolLevel: data.schoolLevel,
                createdAt: tsToIso(data.createdAt),
              };
            })
          );
        },
        (error) => {
          if (isTransientUnavailableError(error)) return;
          logFirestoreError(error, OperationType.LIST, childrenPath);
        }
      )
    );
  }

  // Enrollments
  const enrollmentsPath = 'enrollments';
  const enrollmentsQuery =
    user.role === 'admin'
      ? collection(db, enrollmentsPath)
      : user.role === 'formateur'
        ? query(collection(db, enrollmentsPath), where('trainerUserId', '==', user.uid))
        : query(collection(db, enrollmentsPath), where('parentId', '==', user.uid));

  unsubs.push(
    onSnapshot(
      enrollmentsQuery,
      (snap) => {
        callbacks.onEnrollments(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id ?? d.id,
              parentId: data.parentId,
              parentName: data.parentName,
              parentEmail: data.parentEmail,
              childId: data.childId,
              childName: data.childName,
              courseId: data.courseId,
              courseTitle: data.courseTitle,
              trainerId: data.trainerId,
              trainerUserId: data.trainerUserId,
              trainerName: data.trainerName,
              address: data.address,
              preferredSchedule: data.preferredSchedule,
              phone: data.phone,
              status: data.status,
              paymentStatus: data.paymentStatus,
              paymentMethod: data.paymentMethod,
              amount: Number(data.amount),
              progressPercent: Number(data.progressPercent),
              completedSessions: Number(data.completedSessions),
              totalSessions: Number(data.totalSessions),
              trainerNotes: data.trainerNotes,
              certificateNumber: data.certificateNumber,
              createdAt: tsToIso(data.createdAt),
              updatedAt: tsToIso(data.updatedAt),
            };
          })
        );
      },
      (error) => {
        if (isTransientUnavailableError(error)) return;
        logFirestoreError(error, OperationType.LIST, enrollmentsPath);
      }
    )
  );

  // Sessions
  const sessionsPath = 'sessions';
  const sessionsQuery =
    user.role === 'admin'
      ? collection(db, sessionsPath)
      : user.role === 'formateur'
        ? query(collection(db, sessionsPath), where('trainerId', '==', user.uid))
        : query(collection(db, sessionsPath), where('parentId', '==', user.uid));

  unsubs.push(
    onSnapshot(
      sessionsQuery,
      (snap) => {
        callbacks.onSessions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id ?? d.id,
              enrollmentId: data.enrollmentId,
              parentId: data.parentId,
              trainerId: data.trainerId,
              sessionNumber: Number(data.sessionNumber),
              scheduledDate: data.scheduledDate,
              status: data.status,
              summary: data.summary,
              createdAt: tsToIso(data.createdAt),
            };
          })
        );
      },
      (error) => {
        if (isTransientUnavailableError(error)) return;
        logFirestoreError(error, OperationType.LIST, sessionsPath);
      }
    )
  );

  // Certificates
  if (user.role === 'admin' || user.role === 'parent') {
    const certsPath = 'certificates';
    const certsQuery =
      user.role === 'admin'
        ? collection(db, certsPath)
        : query(collection(db, certsPath), where('parentId', '==', user.uid));

    unsubs.push(
      onSnapshot(
        certsQuery,
        (snap) => {
          callbacks.onCertificates(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                certificateNumber: data.certificateNumber ?? d.id,
                enrollmentId: data.enrollmentId,
                parentId: data.parentId,
                childName: data.childName,
                courseTitle: data.courseTitle,
                trainerName: data.trainerName,
                issuedAtLabel: data.issuedAtLabel,
                valid: Boolean(data.valid),
                createdAt: tsToIso(data.createdAt),
              };
            })
          );
        },
        (error) => {
          if (isTransientUnavailableError(error)) return;
          logFirestoreError(error, OperationType.LIST, certsPath);
        }
      )
    );
  }

  // Notifications
  const notifPath = 'notifications';
  const notifQuery = query(collection(db, notifPath), where('userId', '==', user.uid));
  unsubs.push(
    onSnapshot(
      notifQuery,
      (snap) => {
        callbacks.onNotifications(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: data.id ?? d.id,
              userId: data.userId,
              title: data.title,
              message: data.message,
              read: Boolean(data.read),
              createdAt: tsToIso(data.createdAt),
            };
          })
        );
      },
      (error) => {
        if (isTransientUnavailableError(error)) return;
        logFirestoreError(error, OperationType.LIST, notifPath);
      }
    )
  );

  // Trainers (admin only)
  if (user.role === 'admin') {
    const trainersPath = 'trainers';
    unsubs.push(
      onSnapshot(
        collection(db, trainersPath),
        (snap) => {
          callbacks.onTrainers(
            snap.docs.map((d) => {
              const data = d.data();
              return {
                id: data.id ?? d.id,
                userId: data.userId,
                fullName: data.fullName,
                email: data.email,
                phone: data.phone,
                specialty: data.specialty,
                cityZone: data.cityZone,
                active: Boolean(data.active),
                createdAt: tsToIso(data.createdAt),
              };
            })
          );
        },
        (error) => {
          if (isTransientUnavailableError(error)) return;
          logFirestoreError(error, OperationType.LIST, trainersPath);
        }
      )
    );

    if (callbacks.onTeacherApplications) {
      const appPath = 'teacherApplications';
      const onAppsCb = callbacks.onTeacherApplications;
      unsubs.push(
        onSnapshot(
          collection(db, appPath),
          (snap) => {
            onAppsCb(
              snap.docs.map((d) => {
                const data = d.data();
                return {
                  id: data.id ?? d.id,
                  fullName: data.fullName,
                  phone: data.phone,
                  email: data.email,
                  specialty: data.specialty,
                  teachingTracks: data.teachingTracks,
                  cityZone: data.cityZone,
                  experience: data.experience,
                  availability: data.availability,
                  status: data.status as TeacherApplicationStatus,
                  createdAt: tsToIso(data.createdAt),
                  updatedAt: tsToIso(data.updatedAt),
                };
              })
            );
          },
          (error) => {
            if (isTransientUnavailableError(error)) return;
            logFirestoreError(error, OperationType.LIST, appPath);
          }
        )
      );
    }
  }

  return unsubs;
}

export async function getCertificateByNumber(certNumber: string): Promise<CertificateRecord | null> {
  const path = `certificates/${certNumber}`;
  try {
    const snap = await getDoc(doc(db, 'certificates', certNumber));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      certificateNumber: data.certificateNumber ?? snap.id,
      enrollmentId: data.enrollmentId,
      parentId: data.parentId,
      childName: data.childName,
      courseTitle: data.courseTitle,
      trainerName: data.trainerName,
      issuedAtLabel: data.issuedAtLabel,
      valid: Boolean(data.valid),
      createdAt: tsToIso(data.createdAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeCertificateByNumber(
  certNumber: string,
  onData: (cert: CertificateRecord | null) => void,
  onErrorFallback?: () => void
): Unsubscribe {
  const path = `certificates/${certNumber}`;
  return onSnapshot(
    doc(db, 'certificates', certNumber),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      onData({
        certificateNumber: data.certificateNumber ?? snap.id,
        enrollmentId: data.enrollmentId,
        parentId: data.parentId,
        childName: data.childName,
        courseTitle: data.courseTitle,
        trainerName: data.trainerName,
        issuedAtLabel: data.issuedAtLabel,
        valid: Boolean(data.valid),
        createdAt: tsToIso(data.createdAt),
      });
    },
    (error) => {
      if (onErrorFallback) onErrorFallback();
      if (isTransientUnavailableError(error)) return;
      logFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function createChildDoc(child: Omit<ChildProfile, 'createdAt'>): Promise<void> {
  const path = `children/${child.id}`;
  try {
    await setDoc(doc(db, 'children', child.id), {
      id: clampStr(child.id, 128),
      parentId: clampStr(child.parentId, 128),
      firstName: clampStr(child.firstName, 80),
      lastName: clampStr(child.lastName, 80),
      birthDate: clampStr(child.birthDate, 20),
      schoolLevel: clampStr(child.schoolLevel, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateChildDoc(
  childId: string,
  updates: Partial<Pick<ChildProfile, 'firstName' | 'lastName' | 'birthDate' | 'schoolLevel'>>
): Promise<void> {
  const path = `children/${childId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {};
    if (updates.firstName !== undefined) cleanUpdates.firstName = clampStr(updates.firstName, 80);
    if (updates.lastName !== undefined) cleanUpdates.lastName = clampStr(updates.lastName, 80);
    if (updates.birthDate !== undefined) cleanUpdates.birthDate = clampStr(updates.birthDate, 20);
    if (updates.schoolLevel !== undefined) cleanUpdates.schoolLevel = clampStr(updates.schoolLevel, 60);
    await updateDoc(doc(db, 'children', childId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteChildDoc(childId: string): Promise<void> {
  const path = `children/${childId}`;
  try {
    await deleteDoc(doc(db, 'children', childId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createMultiEnrollmentsBatch(
  child: Omit<ChildProfile, 'createdAt'>,
  enrollments: Omit<Enrollment, 'createdAt' | 'updatedAt'>[]
): Promise<void> {
  if (enrollments.length === 0) return;
  const path = `enrollments/${enrollments[0].id}`;
  try {
    const batch = writeBatch(db);
    const childRef = doc(db, 'children', child.id);

    const safeFirst = clampStr(child.firstName, 80);
    const safeLast = clampStr(child.lastName, 80);
    const safeSchoolLevel = clampStr(child.schoolLevel, 60);

    batch.set(childRef, {
      id: clampStr(child.id, 128),
      parentId: clampStr(child.parentId, 128),
      firstName: safeFirst.length >= 2 ? safeFirst : 'Élève',
      lastName: safeLast.length >= 2 ? safeLast : 'Inscrit',
      birthDate: clampStr(child.birthDate || '2005-01-01', 20),
      schoolLevel: safeSchoolLevel.length >= 1 ? safeSchoolLevel : 'Niveau à préciser',
      createdAt: serverTimestamp(),
    });

    for (const enrollment of enrollments) {
      const enrRef = doc(db, 'enrollments', enrollment.id);
      const safeChildName = clampStr(enrollment.childName, 160);
      const safeParentName = clampStr(enrollment.parentName, 120);
      const safeParentEmail = clampStr(enrollment.parentEmail, 200);
      const safeAddress = clampStr(enrollment.address, 300);
      const safeSchedule = clampStr(enrollment.preferredSchedule, 200);
      const safePhone = clampStr(enrollment.phone, 30);
      const safeCourseTitle = clampStr(enrollment.courseTitle, 140);

      if (safePhone.length < 6) {
        throw new Error('Un numéro de téléphone valide est obligatoire.');
      }

      batch.set(enrRef, {
        id: clampStr(enrollment.id, 128),
        parentId: clampStr(enrollment.parentId, 128),
        parentName: safeParentName.length >= 2 ? safeParentName : 'Demandeur',
        parentEmail: safeParentEmail.length >= 3 ? safeParentEmail : 'contact@demande-client.fr',
        childId: clampStr(child.id, 128),
        childName: safeChildName.length >= 2 ? safeChildName : 'Élève',
        courseId: clampStr(enrollment.courseId, 128),
        courseTitle: safeCourseTitle.length >= 3 ? safeCourseTitle : 'Formation à domicile',
        address: safeAddress.length >= 5 ? safeAddress : `${safeAddress} — à préciser`.slice(0, 300),
        preferredSchedule: safeSchedule.length >= 3 ? safeSchedule : 'À convenir',
        phone: safePhone,
        status: 'en_attente',
        paymentStatus: 'en_attente',
        paymentMethod: enrollment.paymentMethod,
        amount: Math.max(0, Number(enrollment.amount) || 0),
        progressPercent: 0,
        completedSessions: 0,
        totalSessions: Math.max(1, Number(enrollment.totalSessions) || 1),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createEnrollmentWithChildBatch(
  child: Omit<ChildProfile, 'createdAt'>,
  enrollment: Omit<Enrollment, 'createdAt' | 'updatedAt'>
): Promise<void> {
  return createMultiEnrollmentsBatch(child, [enrollment]);
}

export async function createEnrollmentDoc(
  enrollment: Omit<Enrollment, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `enrollments/${enrollment.id}`;
  try {
    const safeAddress = clampStr(enrollment.address, 300);
    const safeSchedule = clampStr(enrollment.preferredSchedule, 200);
    const safePhone = clampStr(enrollment.phone, 30);
    const safeCourseTitle = clampStr(enrollment.courseTitle, 140);
    if (safePhone.length < 6) {
      throw new Error('Un numéro de téléphone valide est obligatoire.');
    }
    await setDoc(doc(db, 'enrollments', enrollment.id), {
      id: clampStr(enrollment.id, 128),
      parentId: clampStr(enrollment.parentId, 128),
      parentName: clampStr(enrollment.parentName, 120),
      parentEmail: clampStr(enrollment.parentEmail, 200),
      childId: clampStr(enrollment.childId, 128),
      childName: clampStr(enrollment.childName, 160),
      courseId: clampStr(enrollment.courseId, 128),
      courseTitle: safeCourseTitle.length >= 3 ? safeCourseTitle : 'Formation à domicile',
      address: safeAddress.length >= 5 ? safeAddress : `${safeAddress} — à préciser`.slice(0, 300),
      preferredSchedule: safeSchedule.length >= 3 ? safeSchedule : 'À convenir',
      phone: safePhone,
      status: 'en_attente',
      paymentStatus: 'en_attente',
      paymentMethod: enrollment.paymentMethod,
      amount: Math.max(0, Number(enrollment.amount) || 0),
      progressPercent: 0,
      completedSessions: 0,
      totalSessions: Math.max(1, Number(enrollment.totalSessions) || 1),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEnrollmentDoc(
  enrollmentId: string,
  updates: Partial<Enrollment>
): Promise<void> {
  const path = `enrollments/${enrollmentId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.parentName !== undefined) cleanUpdates.parentName = clampStr(updates.parentName, 120);
    if (updates.parentEmail !== undefined) cleanUpdates.parentEmail = clampStr(updates.parentEmail, 200);
    if (updates.childName !== undefined) cleanUpdates.childName = clampStr(updates.childName, 160);
    if (updates.courseId !== undefined) cleanUpdates.courseId = clampStr(updates.courseId, 128);
    if (updates.courseTitle !== undefined) cleanUpdates.courseTitle = clampStr(updates.courseTitle, 140);
    if (updates.address !== undefined) cleanUpdates.address = clampStr(updates.address, 300);
    if (updates.preferredSchedule !== undefined) cleanUpdates.preferredSchedule = clampStr(updates.preferredSchedule, 200);
    if (updates.phone !== undefined) cleanUpdates.phone = clampStr(updates.phone, 30);
    if (updates.status !== undefined) cleanUpdates.status = updates.status;
    if (updates.paymentStatus !== undefined) cleanUpdates.paymentStatus = updates.paymentStatus;
    if (updates.paymentMethod !== undefined) cleanUpdates.paymentMethod = updates.paymentMethod;
    if (updates.amount !== undefined) cleanUpdates.amount = Math.max(0, Number(updates.amount) || 0);
    if (updates.trainerId === '') {
      cleanUpdates.trainerId = deleteField();
      cleanUpdates.trainerUserId = deleteField();
      cleanUpdates.trainerName = deleteField();
    } else {
      if (updates.trainerId !== undefined) cleanUpdates.trainerId = clampStr(updates.trainerId, 128);
      if (updates.trainerUserId !== undefined) cleanUpdates.trainerUserId = clampStr(updates.trainerUserId, 128);
      if (updates.trainerName !== undefined) cleanUpdates.trainerName = clampStr(updates.trainerName, 120);
    }
    if (updates.progressPercent !== undefined) cleanUpdates.progressPercent = updates.progressPercent;
    if (updates.completedSessions !== undefined) cleanUpdates.completedSessions = updates.completedSessions;
    if (updates.totalSessions !== undefined) cleanUpdates.totalSessions = Math.max(1, Number(updates.totalSessions) || 1);
    if (updates.trainerNotes !== undefined) cleanUpdates.trainerNotes = clampStr(updates.trainerNotes, 1000);
    if (updates.certificateNumber === '') {
      cleanUpdates.certificateNumber = deleteField();
    } else if (updates.certificateNumber !== undefined) {
      cleanUpdates.certificateNumber = clampStr(updates.certificateNumber, 64);
    }

    await updateDoc(doc(db, 'enrollments', enrollmentId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEnrollmentDoc(enrollmentId: string): Promise<void> {
  const path = `enrollments/${enrollmentId}`;
  try {
    await deleteDoc(doc(db, 'enrollments', enrollmentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSessionDoc(session: Omit<TrainingSession, 'createdAt'>): Promise<void> {
  const path = `sessions/${session.id}`;
  try {
    await setDoc(doc(db, 'sessions', session.id), {
      id: clampStr(session.id, 128),
      enrollmentId: clampStr(session.enrollmentId, 128),
      parentId: clampStr(session.parentId, 128),
      trainerId: clampStr(session.trainerId, 128),
      sessionNumber: session.sessionNumber,
      scheduledDate: clampStr(session.scheduledDate, 40),
      status: session.status,
      ...(session.summary ? { summary: clampStr(session.summary, 500) } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSessionDoc(
  sessionId: string,
  updates: Partial<Pick<TrainingSession, 'sessionNumber' | 'scheduledDate' | 'status' | 'summary'>>
): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {};
    if (updates.sessionNumber !== undefined) cleanUpdates.sessionNumber = updates.sessionNumber;
    if (updates.scheduledDate !== undefined) cleanUpdates.scheduledDate = clampStr(updates.scheduledDate, 40);
    if (updates.status !== undefined) cleanUpdates.status = updates.status;
    if (updates.summary !== undefined) cleanUpdates.summary = clampStr(updates.summary, 500);
    await updateDoc(doc(db, 'sessions', sessionId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSessionDoc(sessionId: string): Promise<void> {
  const path = `sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCertificateDoc(
  cert: Omit<CertificateRecord, 'createdAt'>
): Promise<void> {
  const path = `certificates/${cert.certificateNumber}`;
  try {
    await setDoc(doc(db, 'certificates', cert.certificateNumber), {
      certificateNumber: clampStr(cert.certificateNumber, 64),
      enrollmentId: clampStr(cert.enrollmentId, 128),
      parentId: clampStr(cert.parentId, 128),
      childName: clampStr(cert.childName, 160),
      courseTitle: clampStr(cert.courseTitle, 140),
      trainerName: clampStr(cert.trainerName, 120),
      issuedAtLabel: clampStr(cert.issuedAtLabel, 40),
      valid: Boolean(cert.valid),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCertificateDoc(
  certNumber: string,
  updates: Partial<Pick<CertificateRecord, 'childName' | 'courseTitle' | 'trainerName' | 'issuedAtLabel' | 'valid'>>
): Promise<void> {
  const path = `certificates/${certNumber}`;
  try {
    const cleanUpdates: Record<string, unknown> = {};
    if (updates.childName !== undefined) cleanUpdates.childName = clampStr(updates.childName, 160);
    if (updates.courseTitle !== undefined) cleanUpdates.courseTitle = clampStr(updates.courseTitle, 140);
    if (updates.trainerName !== undefined) cleanUpdates.trainerName = clampStr(updates.trainerName, 120);
    if (updates.issuedAtLabel !== undefined) cleanUpdates.issuedAtLabel = clampStr(updates.issuedAtLabel, 40);
    if (updates.valid !== undefined) cleanUpdates.valid = Boolean(updates.valid);
    await updateDoc(doc(db, 'certificates', certNumber), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCertificateDoc(certNumber: string): Promise<void> {
  const path = `certificates/${certNumber}`;
  try {
    await deleteDoc(doc(db, 'certificates', certNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNotificationDoc(
  notif: Omit<AppNotification, 'createdAt'>
): Promise<void> {
  const path = `notifications/${notif.id}`;
  try {
    await setDoc(doc(db, 'notifications', notif.id), {
      id: clampStr(notif.id, 128),
      userId: clampStr(notif.userId, 128),
      title: clampStr(notif.title, 140),
      message: clampStr(notif.message, 400),
      read: Boolean(notif.read),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationReadDoc(notifId: string): Promise<void> {
  const path = `notifications/${notifId}`;
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCategoryDoc(category: Category): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const existing = await getDoc(doc(db, 'categories', category.id));
    await setDoc(doc(db, 'categories', category.id), {
      id: clampStr(category.id, 128),
      name: clampStr(category.name, 60),
      ...(category.description ? { description: clampStr(category.description, 300) } : {}),
      active: Boolean(category.active),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  const path = `categories/${categoryId}`;
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSchoolLevelDoc(level: SchoolLevel): Promise<void> {
  const path = `schoolLevels/${level.id}`;
  try {
    const existing = await getDoc(doc(db, 'schoolLevels', level.id));
    await setDoc(doc(db, 'schoolLevels', level.id), {
      id: clampStr(level.id, 128),
      name: clampStr(level.name, 60),
      order: Math.max(0, Math.min(100, Number(level.order) || 0)),
      active: Boolean(level.active),
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSchoolLevelDoc(levelId: string): Promise<void> {
  const path = `schoolLevels/${levelId}`;
  try {
    await deleteDoc(doc(db, 'schoolLevels', levelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCourseDoc(course: Course): Promise<void> {
  const path = `courses/${course.id}`;
  try {
    const existing = await getDoc(doc(db, 'courses', course.id));
    await setDoc(doc(db, 'courses', course.id), {
      id: clampStr(course.id, 128),
      title: clampStr(course.title, 140),
      category: clampStr(course.category, 60),
      ageRange: clampStr(course.ageRange, 40),
      minAge: course.minAge,
      maxAge: course.maxAge,
      level: course.level,
      durationHours: course.durationHours,
      sessionsCount: course.sessionsCount,
      price: course.price,
      imageUrl: clampStr(course.imageUrl, 250000),
      shortDescription: clampStr(course.shortDescription, 300),
      description: clampStr(course.description, 2000),
      objectives: course.objectives.slice(0, 12),
      program: course.program.slice(0, 20),
      active: course.active,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCourseDoc(courseId: string): Promise<void> {
  const path = `courses/${courseId}`;
  try {
    await deleteDoc(doc(db, 'courses', courseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveTrainerDoc(trainer: Trainer): Promise<void> {
  const path = `trainers/${trainer.id}`;
  try {
    const existing = await getDoc(doc(db, 'trainers', trainer.id));
    await setDoc(doc(db, 'trainers', trainer.id), {
      id: clampStr(trainer.id, 128),
      ...(trainer.userId ? { userId: clampStr(trainer.userId, 128) } : {}),
      fullName: clampStr(trainer.fullName, 120),
      email: clampStr(trainer.email, 200),
      phone: clampStr(trainer.phone, 30),
      specialty: clampStr(trainer.specialty, 120),
      cityZone: clampStr(trainer.cityZone, 120),
      active: trainer.active,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTrainerDoc(trainerId: string): Promise<void> {
  const path = `trainers/${trainerId}`;
  try {
    await deleteDoc(doc(db, 'trainers', trainerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTeacherApplicationDoc(
  app: Omit<TeacherApplication, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `teacherApplications/${app.id}`;
  try {
    await setDoc(doc(db, 'teacherApplications', app.id), {
      id: clampStr(app.id, 128),
      fullName: clampStr(app.fullName, 120),
      phone: clampStr(app.phone, 30),
      ...(app.email ? { email: clampStr(app.email, 200) } : {}),
      specialty: clampStr(app.specialty, 120),
      teachingTracks: clampStr(app.teachingTracks, 120),
      cityZone: clampStr(app.cityZone, 120),
      experience: clampStr(app.experience, 300),
      availability: clampStr(app.availability, 200),
      status: 'en_attente',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeacherApplicationStatusDoc(
  appId: string,
  status: TeacherApplicationStatus
): Promise<void> {
  const path = `teacherApplications/${appId}`;
  try {
    await updateDoc(doc(db, 'teacherApplications', appId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTeacherApplicationDoc(
  appId: string,
  updates: Partial<Omit<TeacherApplication, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `teacherApplications/${appId}`;
  try {
    const cleanUpdates: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.fullName !== undefined) cleanUpdates.fullName = clampStr(updates.fullName, 120);
    if (updates.phone !== undefined) cleanUpdates.phone = clampStr(updates.phone, 30);
    if (updates.email !== undefined) cleanUpdates.email = clampStr(updates.email, 200);
    if (updates.specialty !== undefined) cleanUpdates.specialty = clampStr(updates.specialty, 120);
    if (updates.teachingTracks !== undefined) cleanUpdates.teachingTracks = clampStr(updates.teachingTracks, 120);
    if (updates.cityZone !== undefined) cleanUpdates.cityZone = clampStr(updates.cityZone, 120);
    if (updates.experience !== undefined) cleanUpdates.experience = clampStr(updates.experience, 300);
    if (updates.availability !== undefined) cleanUpdates.availability = clampStr(updates.availability, 200);
    if (updates.status !== undefined) cleanUpdates.status = updates.status;
    await updateDoc(doc(db, 'teacherApplications', appId), cleanUpdates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherApplicationDoc(appId: string): Promise<void> {
  const path = `teacherApplications/${appId}`;
  try {
    await deleteDoc(doc(db, 'teacherApplications', appId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSiteSettingsDoc(settings: SiteSettings): Promise<void> {
  const path = 'settings/site';
  try {
    await setDoc(doc(db, 'settings', 'site'), {
      siteName: clampStr(settings.siteName, 80),
      slogan: clampStr(settings.slogan, 200),
      logoUrl: clampStr(settings.logoUrl, 250000),
      heroSubtitle: clampStr(settings.heroSubtitle, 160),
      heroDescription: clampStr(settings.heroDescription, 500),
      officeAddress: clampStr(settings.officeAddress, 250),
      serviceCities: clampStr(settings.serviceCities, 250),
      openingHours: clampStr(settings.openingHours, 160),
      directorName: clampStr(settings.directorName, 120),
      legalNotice: clampStr(settings.legalNotice, 300),
      contactPhone: clampStr(settings.contactPhone, 30),
      whatsappNumber: clampStr(settings.whatsappNumber, 30),
      contactEmail: clampStr(settings.contactEmail, 200),
      currency: clampStr(settings.currency, 16),
      homeFee: Number(settings.homeFee),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedInitialCoursesIfEmpty(
  seedCourses: Course[],
  seedTrainers: Trainer[],
  seedSettings: SiteSettings,
  seedCategories: Category[] = [],
  seedLevels: SchoolLevel[] = [],
  options: { forceMissing?: boolean } = {}
): Promise<boolean> {
  const [coursesSnap, catsSnap, levelsSnap, trainersSnap, settingsSnap] = await Promise.all([
    getDocs(collection(db, 'courses')),
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'schoolLevels')),
    getDocs(collection(db, 'trainers')),
    getDoc(doc(db, 'settings', 'site')),
  ]);

  // Once Firestore has been initialized (settings/site exists or catalog already populated),
  // do not re-seed deleted courses/trainers automatically on subsequent logins.
  if (
    !options.forceMissing &&
    (settingsSnap.exists() || !coursesSnap.empty || !catsSnap.empty)
  ) {
    return false;
  }

  let seededAny = false;

  if (catsSnap.empty) {
    for (const cat of seedCategories) {
      await saveCategoryDoc(cat);
    }
    seededAny = true;
  }
  if (levelsSnap.empty) {
    for (const lvl of seedLevels) {
      await saveSchoolLevelDoc(lvl);
    }
    seededAny = true;
  }
  if (coursesSnap.empty) {
    for (const c of seedCourses) {
      await saveCourseDoc(c);
    }
    seededAny = true;
  }
  if (trainersSnap.empty && !settingsSnap.exists()) {
    for (const t of seedTrainers) {
      await saveTrainerDoc(t);
    }
    seededAny = true;
  }
  if (!settingsSnap.exists()) {
    await saveSiteSettingsDoc(seedSettings);
    seededAny = true;
  }

  return seededAny;
}
