import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  SEED_CATEGORIES,
  SEED_CERTIFICATES,
  SEED_CHILDREN,
  SEED_COURSES,
  SEED_ENROLLMENTS,
  SEED_NOTIFICATIONS,
  SEED_REGISTERED_USERS,
  SEED_SCHOOL_LEVELS,
  SEED_SESSIONS,
  SEED_SETTINGS,
  SEED_TEACHER_APPLICATIONS,
  SEED_TRAINERS,
} from './src/data/seedData.ts';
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
  Trainer,
  TrainingSession,
} from './src/types/domain.ts';

interface PlatformState {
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

interface AdminAuthRecord {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface VerifiedAdmin {
  username: string;
}

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : IS_VERCEL
    ? path.join(os.tmpdir(), 'savoirchezvous-data')
    : path.resolve('.data');
const STATE_FILE = path.join(DATA_DIR, 'platform-state.json');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

// Precomputed scrypt digest for initial bootstrap credentials (no plaintext secret in source)
const INITIAL_USERNAME = 'MD';
const INITIAL_SALT = '28bbd9bbd45758a49a2e5a0bdaf1da4d';
const INITIAL_HASH =
  '44bf5c23aba0b4a2bc14bbdf12fbc04cd94320dcb8aa0ffd076d44a21de6f7be2011a22b6018ec5c3535b502e19a3d9a774943045766ee268e562e342d2af2e9';

const SESSION_SECRET =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
  (IS_VERCEL
    ? crypto
        .createHash('sha256')
        .update(
          `${INITIAL_HASH}:${process.env.ADMIN_USERNAME || INITIAL_USERNAME}:${process.env.ADMIN_PASSCODE || 'default'}:${process.env.VERCEL_PROJECT_ID || 'vercel'}`
        )
        .digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 64).toString('hex');
}

function verifyPasscode(passcode: string, salt: string, expectedHash: string): boolean {
  try {
    const candidate = crypto.scryptSync(passcode, salt, 64);
    const target = Buffer.from(expectedHash, 'hex');
    if (candidate.length !== target.length) return false;
    return crypto.timingSafeEqual(candidate, target);
  } catch {
    return false;
  }
}

function loadAdminAuth(): AdminAuthRecord {
  ensureDataDir();
  if (fs.existsSync(AUTH_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, 'utf8')) as Partial<AdminAuthRecord>;
      if (parsed.username && parsed.salt && parsed.hash) {
        return {
          username: parsed.username,
          salt: parsed.salt,
          hash: parsed.hash,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // recreate below if corrupted
    }
  }

  const envUser = process.env.ADMIN_USERNAME?.trim();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  const nowIso = new Date().toISOString();

  let record: AdminAuthRecord;
  if (envUser && envPass) {
    const salt = crypto.randomBytes(16).toString('hex');
    record = {
      username: envUser,
      salt,
      hash: hashPasscode(envPass, salt),
      updatedAt: nowIso,
    };
  } else {
    record = {
      username: envUser || INITIAL_USERNAME,
      salt: INITIAL_SALT,
      hash: INITIAL_HASH,
      updatedAt: nowIso,
    };
  }

  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf8');
  return record;
}

function saveAdminAuth(record: AdminAuthRecord): void {
  ensureDataDir();
  fs.writeFileSync(AUTH_FILE, JSON.stringify(record, null, 2), 'utf8');
}

function defaultPlatformState(): PlatformState {
  return {
    registeredUsers: structuredClone(SEED_REGISTERED_USERS),
    children: structuredClone(SEED_CHILDREN),
    categories: structuredClone(SEED_CATEGORIES),
    schoolLevels: structuredClone(SEED_SCHOOL_LEVELS),
    courses: structuredClone(SEED_COURSES),
    trainers: structuredClone(SEED_TRAINERS),
    teacherApplications: structuredClone(SEED_TEACHER_APPLICATIONS),
    enrollments: structuredClone(SEED_ENROLLMENTS),
    sessions: structuredClone(SEED_SESSIONS),
    certificates: structuredClone(SEED_CERTIFICATES),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    settings: structuredClone(SEED_SETTINGS),
  };
}

function loadPlatformState(): PlatformState {
  ensureDataDir();
  const defaults = defaultPlatformState();
  if (!fs.existsSync(STATE_FILE)) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    return defaults;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) as Partial<PlatformState>;
    return {
      registeredUsers: Array.isArray(parsed.registeredUsers)
        ? parsed.registeredUsers
        : defaults.registeredUsers,
      children: Array.isArray(parsed.children) ? parsed.children : defaults.children,
      categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
      schoolLevels: Array.isArray(parsed.schoolLevels)
        ? parsed.schoolLevels
        : defaults.schoolLevels,
      courses: Array.isArray(parsed.courses) ? parsed.courses : defaults.courses,
      trainers: Array.isArray(parsed.trainers) ? parsed.trainers : defaults.trainers,
      teacherApplications: Array.isArray(parsed.teacherApplications)
        ? parsed.teacherApplications
        : defaults.teacherApplications,
      enrollments: Array.isArray(parsed.enrollments) ? parsed.enrollments : defaults.enrollments,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : defaults.sessions,
      certificates: Array.isArray(parsed.certificates)
        ? parsed.certificates
        : defaults.certificates,
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : defaults.notifications,
      settings: parsed.settings ? { ...defaults.settings, ...parsed.settings } : defaults.settings,
    };
  } catch {
    fs.writeFileSync(STATE_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    return defaults;
  }
}

function savePlatformState(state: PlatformState): void {
  ensureDataDir();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function makeServerId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function makeNumericParentId(): string {
  const rand = crypto.randomInt(1000, 9999);
  return `inscrit_${Date.now()}${rand}`;
}

function signToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + TOKEN_TTL_MS,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string, expectedUsername: string): VerifiedAdmin | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest();
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, 'base64url');
  } catch {
    return null;
  }
  if (actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'admin' ||
      typeof parsed.sub !== 'string' ||
      parsed.sub !== expectedUsername ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return { username: parsed.sub };
  } catch {
    return null;
  }
}

function buildAdminUser(username: string): AppUser {
  const nowIso = new Date().toISOString();
  return {
    uid: 'admin_console',
    email: 'admin@savoirchezvous.local',
    displayName: username,
    role: 'admin',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function clampStr(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function isNonEmptyId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidPhone(phone: string): boolean {
  if (!phone || phone.length > 30) return false;
  if (!/^[+]?[0-9\s().-]+$/.test(phone)) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 15) {
    return false;
  }
  entry.count += 1;
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const authRecord = loadAdminAuth();
  const verified = verifyToken(token, authRecord.username);
  if (!verified) {
    res.status(401).json({ error: 'Session expirée ou invalide.' });
    return;
  }
  (req as Request & { admin?: VerifiedAdmin }).admin = verified;
  next();
}

export async function createApp(
  options: { withFrontend?: boolean } = {}
): Promise<express.Express> {
  loadAdminAuth();
  loadPlatformState();

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // --- Auth Routes ---
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes.' });
      return;
    }

    const username = clampStr(req.body?.username, 60);
    const login = clampStr(req.body?.login, 120);
    if (!username || !login) {
      res.status(400).json({ error: 'Nom d’utilisateur et login requis.' });
      return;
    }

    const authRecord = loadAdminAuth();
    const userOk = username === authRecord.username;
    const passOk = verifyPasscode(login, authRecord.salt, authRecord.hash);
    if (!userOk || !passOk) {
      res.status(401).json({ error: 'Nom d’utilisateur ou login incorrect.' });
      return;
    }

    loginAttempts.delete(ip);
    const token = signToken(authRecord.username);
    res.json({
      token,
      username: authRecord.username,
      user: buildAdminUser(authRecord.username),
    });
  });

  app.get('/api/auth/me', requireAdmin, (req: Request, res: Response) => {
    const admin = (req as Request & { admin?: VerifiedAdmin }).admin!;
    res.json({
      username: admin.username,
      user: buildAdminUser(admin.username),
    });
  });

  app.put('/api/admin/credentials', requireAdmin, (req: Request, res: Response) => {
    const authRecord = loadAdminAuth();
    const rawNewUsername = clampStr(req.body?.newUsername, 60);
    const rawNewLogin = clampStr(req.body?.newLogin, 120);

    if (!rawNewUsername && !rawNewLogin) {
      res.status(400).json({ error: 'Fournissez un nouveau nom d’utilisateur ou un nouveau login.' });
      return;
    }
    if (rawNewUsername && rawNewUsername.length < 2) {
      res.status(400).json({ error: 'Le nom d’utilisateur doit contenir au moins 2 caractères.' });
      return;
    }
    if (rawNewLogin && rawNewLogin.length < 4) {
      res.status(400).json({ error: 'Le login doit contenir au moins 4 caractères.' });
      return;
    }

    const nextUsername = rawNewUsername || authRecord.username;
    const nextSalt = rawNewLogin ? crypto.randomBytes(16).toString('hex') : authRecord.salt;
    const nextHash = rawNewLogin ? hashPasscode(rawNewLogin, nextSalt) : authRecord.hash;

    const updated: AdminAuthRecord = {
      username: nextUsername,
      salt: nextSalt,
      hash: nextHash,
      updatedAt: new Date().toISOString(),
    };
    saveAdminAuth(updated);

    const token = signToken(updated.username);
    res.json({
      ok: true,
      token,
      username: updated.username,
      user: buildAdminUser(updated.username),
    });
  });

  // --- Public Routes ---
  app.get('/api/public-state', (_req: Request, res: Response) => {
    const state = loadPlatformState();
    res.json({
      courses: state.courses,
      categories: state.categories,
      schoolLevels: state.schoolLevels,
      settings: state.settings,
    });
  });

  app.get('/api/public/certificates/:numero', (req: Request, res: Response) => {
    const target = clampStr(req.params.numero, 64).toUpperCase();
    if (!target) {
      res.status(400).json({ error: 'Numéro de certificat invalide.' });
      return;
    }
    const state = loadPlatformState();
    const cert = state.certificates.find(
      (c) => c.certificateNumber.toUpperCase() === target
    );
    if (!cert) {
      res.status(404).json({ error: 'Certificat introuvable.' });
      return;
    }
    res.json({ certificate: cert });
  });

  app.post('/api/public/enrollments', (req: Request, res: Response) => {
    const childInput = req.body?.child as Partial<ChildProfile> | undefined;
    const enrInput = req.body?.enrollment as Partial<Enrollment> | undefined;
    if (!childInput || !enrInput) {
      res.status(400).json({ error: 'Données d’inscription incomplètes.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const childId = clampStr(childInput.id, 128) || `child_${Date.now()}`;
    const enrId = clampStr(enrInput.id, 128) || `enr_${Date.now()}`;
    const parentId = clampStr(enrInput.parentId || childInput.parentId, 128) || `inscrit_${Date.now()}`;

    const firstName = clampStr(childInput.firstName, 80);
    const lastName = clampStr(childInput.lastName, 80);
    const schoolLevel = clampStr(childInput.schoolLevel, 60);
    const address = clampStr(enrInput.address, 300);
    const preferredSchedule = clampStr(enrInput.preferredSchedule, 200);
    const phone = clampStr(enrInput.phone, 30);
    const courseId = clampStr(enrInput.courseId, 128);
    const courseTitle = clampStr(enrInput.courseTitle, 140);

    if (firstName.length < 2 || lastName.length < 2 || address.length < 5) {
      res.status(400).json({ error: 'Champs obligatoires invalides.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
      return;
    }

    const child: ChildProfile = {
      id: childId,
      parentId,
      firstName,
      lastName,
      birthDate: clampStr(childInput.birthDate, 20) || '2005-01-01',
      schoolLevel: schoolLevel || 'Niveau à préciser',
      createdAt: nowIso,
    };

    const childName = clampStr(enrInput.childName, 160) || `${firstName} ${lastName}`.trim();
    const parentName = clampStr(enrInput.parentName, 120) || childName;
    const parentEmail = clampStr(enrInput.parentEmail, 200) || 'contact@demande-client.fr';

    const enrollment: Enrollment = {
      id: enrId,
      parentId,
      parentName,
      parentEmail,
      childId: child.id,
      childName,
      courseId: courseId || 'course_custom',
      courseTitle: courseTitle || 'Formation à domicile',
      address,
      preferredSchedule: preferredSchedule || 'À convenir',
      phone,
      status: 'en_attente',
      paymentStatus: 'en_attente',
      paymentMethod:
        enrInput.paymentMethod === 'mobile_money' ||
        enrInput.paymentMethod === 'carte' ||
        enrInput.paymentMethod === 'especes'
          ? enrInput.paymentMethod
          : 'especes',
      amount: Math.max(0, Number(enrInput.amount) || 0),
      progressPercent: 0,
      completedSessions: 0,
      totalSessions: Math.max(1, Number(enrInput.totalSessions) || 1),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const state = loadPlatformState();
    const userExists = state.registeredUsers.some((u) => u.uid === parentId);
    if (!userExists) {
      state.registeredUsers.unshift({
        uid: parentId,
        email: parentEmail,
        displayName: parentName,
        phone,
        address,
        role: 'parent',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    state.children.unshift(child);
    state.enrollments.unshift(enrollment);
    savePlatformState(state);

    res.status(201).json({ ok: true, child, enrollment });
  });

  app.post('/api/public/enrollments/batch', (req: Request, res: Response) => {
    const childInput = req.body?.child as Partial<ChildProfile> | undefined;
    const enrList = req.body?.enrollments as Partial<Enrollment>[] | undefined;
    if (!childInput || !Array.isArray(enrList) || enrList.length === 0 || enrList.length > 25) {
      res.status(400).json({ error: 'Données d’inscription incomplètes.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const childId = clampStr(childInput.id, 128) || makeServerId('child');
    const parentId =
      clampStr(enrList[0]?.parentId || childInput.parentId, 128) || makeNumericParentId();

    const firstName = clampStr(childInput.firstName, 80);
    const lastName = clampStr(childInput.lastName, 80);
    const schoolLevel = clampStr(childInput.schoolLevel, 60);

    if (firstName.length < 2 || lastName.length < 2) {
      res.status(400).json({ error: 'Champs obligatoires de l’apprenant invalides.' });
      return;
    }

    const child: ChildProfile = {
      id: childId,
      parentId,
      firstName,
      lastName,
      birthDate: clampStr(childInput.birthDate, 20) || '2005-01-01',
      schoolLevel: schoolLevel || 'Niveau à préciser',
      createdAt: nowIso,
    };

    const childName = clampStr(enrList[0]?.childName, 160) || `${firstName} ${lastName}`.trim();
    const createdEnrollments: Enrollment[] = [];

    for (const enrInput of enrList) {
      const address = clampStr(enrInput.address, 300);
      const preferredSchedule = clampStr(enrInput.preferredSchedule, 200);
      const phone = clampStr(enrInput.phone, 30);
      const courseId = clampStr(enrInput.courseId, 128);
      const courseTitle = clampStr(enrInput.courseTitle, 140);

      if (address.length < 5) {
        res.status(400).json({ error: 'Adresse invalide (minimum 5 caractères).' });
        return;
      }
      if (!isValidPhone(phone)) {
        res
          .status(400)
          .json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
        return;
      }

      const enrId = clampStr(enrInput.id, 128) || makeServerId('enr');
      const parentName = clampStr(enrInput.parentName, 120) || childName;
      const parentEmail = clampStr(enrInput.parentEmail, 200) || 'contact@demande-client.fr';

      createdEnrollments.push({
        id: enrId,
        parentId,
        parentName,
        parentEmail,
        childId: child.id,
        childName,
        courseId: courseId || 'course_custom',
        courseTitle: courseTitle || 'Formation à domicile',
        address,
        preferredSchedule: preferredSchedule || 'À convenir',
        phone,
        status: 'en_attente',
        paymentStatus: 'en_attente',
        paymentMethod:
          enrInput.paymentMethod === 'mobile_money' ||
          enrInput.paymentMethod === 'carte' ||
          enrInput.paymentMethod === 'especes'
            ? enrInput.paymentMethod
            : 'especes',
        amount: Math.max(0, Number(enrInput.amount) || 0),
        progressPercent: 0,
        completedSessions: 0,
        totalSessions: Math.max(1, Number(enrInput.totalSessions) || 1),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    const firstEnr = createdEnrollments[0];
    const state = loadPlatformState();
    const userExists = state.registeredUsers.some((u) => u.uid === parentId);
    if (!userExists && firstEnr) {
      state.registeredUsers.unshift({
        uid: parentId,
        email: firstEnr.parentEmail,
        displayName: firstEnr.parentName,
        phone: firstEnr.phone,
        address: firstEnr.address,
        role: 'parent',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    state.children.unshift(child);
    state.enrollments.unshift(...createdEnrollments);
    savePlatformState(state);

    res.status(201).json({ ok: true, child, enrollments: createdEnrollments });
  });

  app.post('/api/public/teacher-applications', (req: Request, res: Response) => {
    const body = req.body as Partial<TeacherApplication> | undefined;
    if (!body) {
      res.status(400).json({ error: 'Données de candidature requises.' });
      return;
    }

    const fullName = clampStr(body.fullName, 120);
    const phone = clampStr(body.phone, 30);
    const specialty = clampStr(body.specialty, 120);
    const teachingTracks = clampStr(body.teachingTracks, 120);
    const cityZone = clampStr(body.cityZone, 120);
    const experience = clampStr(body.experience, 300);
    const availability = clampStr(body.availability, 200);

    if (
      fullName.length < 2 ||
      specialty.length < 2 ||
      teachingTracks.length < 2 ||
      cityZone.length < 2 ||
      experience.length < 2 ||
      availability.length < 2
    ) {
      res.status(400).json({ error: 'Veuillez renseigner tous les champs obligatoires.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const email = clampStr(body.email, 200);
    const application: TeacherApplication = {
      id: clampStr(body.id, 128) || `tapp_${Date.now()}`,
      fullName,
      phone,
      ...(email ? { email } : {}),
      specialty,
      teachingTracks,
      cityZone,
      experience,
      availability,
      status: 'en_attente',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const state = loadPlatformState();
    state.teacherApplications.unshift(application);
    savePlatformState(state);

    res.status(201).json({ ok: true, application });
  });

  // --- Admin Protected Routes ---
  app.get('/api/admin/state', requireAdmin, (req: Request, res: Response) => {
    const admin = (req as Request & { admin?: VerifiedAdmin }).admin!;
    const state = loadPlatformState();
    res.json({
      adminUsername: admin.username,
      ...state,
    });
  });

  // Users
  app.put('/api/admin/users/:uid', requireAdmin, (req: Request, res: Response) => {
    const uid = clampStr(req.params.uid, 128);
    if (!isNonEmptyId(uid)) {
      res.status(400).json({ error: 'Identifiant utilisateur invalide.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.registeredUsers.findIndex((u) => u.uid === uid);
    if (idx === -1) {
      res.status(404).json({ error: 'Utilisateur introuvable.' });
      return;
    }
    const current = state.registeredUsers[idx];
    const body = req.body as Partial<AppUser>;
    if (body.role !== undefined && body.role !== current.role) {
      res.status(403).json({ error: 'Le rôle d’une personne inscrite ne peut plus être modifié.' });
      return;
    }
    const nextPhone = body.phone !== undefined ? clampStr(body.phone, 30) : current.phone;
    if (body.phone !== undefined && nextPhone && !isValidPhone(nextPhone)) {
      res.status(400).json({ error: 'Numéro de téléphone invalide (au moins 8 chiffres).' });
      return;
    }
    const nextUser: AppUser = {
      ...current,
      ...(body.displayName !== undefined ? { displayName: clampStr(body.displayName, 120) } : {}),
      ...(body.email !== undefined ? { email: clampStr(body.email, 200) } : {}),
      ...(body.phone !== undefined ? { phone: nextPhone } : {}),
      ...(body.address !== undefined ? { address: clampStr(body.address, 250) } : {}),
      role: current.role,
      updatedAt: new Date().toISOString(),
    };
    state.registeredUsers[idx] = nextUser;
    savePlatformState(state);
    res.json({ ok: true, user: nextUser });
  });

  app.delete('/api/admin/users/:uid', requireAdmin, (req: Request, res: Response) => {
    const uid = clampStr(req.params.uid, 128);
    const state = loadPlatformState();
    const nextUsers = state.registeredUsers.filter((u) => u.uid !== uid);
    if (nextUsers.length === state.registeredUsers.length) {
      res.status(404).json({ error: 'Utilisateur introuvable.' });
      return;
    }
    state.registeredUsers = nextUsers;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Children
  app.put('/api/admin/children/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const idx = state.children.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Élève introuvable.' });
      return;
    }
    const current = state.children[idx];
    const body = req.body as Partial<ChildProfile>;
    const nextChild: ChildProfile = {
      ...current,
      ...(body.firstName !== undefined ? { firstName: clampStr(body.firstName, 80) } : {}),
      ...(body.lastName !== undefined ? { lastName: clampStr(body.lastName, 80) } : {}),
      ...(body.birthDate !== undefined ? { birthDate: clampStr(body.birthDate, 20) } : {}),
      ...(body.schoolLevel !== undefined ? { schoolLevel: clampStr(body.schoolLevel, 60) } : {}),
    };
    state.children[idx] = nextChild;
    savePlatformState(state);
    res.json({ ok: true, child: nextChild });
  });

  app.delete('/api/admin/children/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextChildren = state.children.filter((c) => c.id !== id);
    if (nextChildren.length === state.children.length) {
      res.status(404).json({ error: 'Élève introuvable.' });
      return;
    }
    state.children = nextChildren;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Enrollments
  app.post('/api/admin/enrollments', requireAdmin, (req: Request, res: Response) => {
    const childInput = req.body?.child as ChildProfile | undefined;
    const enrInput = req.body?.enrollment as Enrollment | undefined;
    if (!childInput || !enrInput) {
      res.status(400).json({ error: 'Données incomplètes.' });
      return;
    }
    const adminPhone = clampStr(enrInput.phone, 30);
    if (!isValidPhone(adminPhone)) {
      res.status(400).json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const child: ChildProfile = {
      ...childInput,
      id: clampStr(childInput.id, 128) || `child_${Date.now()}`,
      createdAt: childInput.createdAt || nowIso,
    };
    const enrollment: Enrollment = {
      ...enrInput,
      id: clampStr(enrInput.id, 128) || `enr_${Date.now()}`,
      childId: child.id,
      createdAt: enrInput.createdAt || nowIso,
      updatedAt: nowIso,
    };
    const state = loadPlatformState();
    const userExists = state.registeredUsers.some((u) => u.uid === enrollment.parentId);
    if (!userExists) {
      state.registeredUsers.unshift({
        uid: enrollment.parentId,
        email: enrollment.parentEmail,
        displayName: enrollment.parentName,
        phone: enrollment.phone,
        address: enrollment.address,
        role: 'parent',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    state.children.unshift(child);
    state.enrollments.unshift(enrollment);
    savePlatformState(state);
    res.status(201).json({ ok: true, child, enrollment });
  });

  app.post('/api/admin/enrollments/batch', requireAdmin, (req: Request, res: Response) => {
    const childInput = req.body?.child as ChildProfile | undefined;
    const enrList = req.body?.enrollments as Enrollment[] | undefined;
    if (!childInput || !Array.isArray(enrList) || enrList.length === 0 || enrList.length > 25) {
      res.status(400).json({ error: 'Données incomplètes.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const child: ChildProfile = {
      ...childInput,
      id: clampStr(childInput.id, 128) || makeServerId('child'),
      createdAt: childInput.createdAt || nowIso,
    };
    const createdEnrollments: Enrollment[] = [];
    for (const enrInput of enrList) {
      const adminPhone = clampStr(enrInput.phone, 30);
      if (!isValidPhone(adminPhone)) {
        res
          .status(400)
          .json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
        return;
      }
      createdEnrollments.push({
        ...enrInput,
        id: clampStr(enrInput.id, 128) || makeServerId('enr'),
        childId: child.id,
        createdAt: enrInput.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }
    const firstEnr = createdEnrollments[0];
    const state = loadPlatformState();
    const userExists = state.registeredUsers.some((u) => u.uid === firstEnr.parentId);
    if (!userExists) {
      state.registeredUsers.unshift({
        uid: firstEnr.parentId,
        email: firstEnr.parentEmail,
        displayName: firstEnr.parentName,
        phone: firstEnr.phone,
        address: firstEnr.address,
        role: 'parent',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    state.children.unshift(child);
    state.enrollments.unshift(...createdEnrollments);
    savePlatformState(state);
    res.status(201).json({ ok: true, child, enrollments: createdEnrollments });
  });

  app.put('/api/admin/enrollments/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const idx = state.enrollments.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inscription introuvable.' });
      return;
    }
    const current = state.enrollments[idx];
    const body = req.body as Partial<Enrollment>;
    const nowIso = new Date().toISOString();
    const nextEnrollment: Enrollment = {
      ...current,
      ...(body.parentName !== undefined ? { parentName: clampStr(body.parentName, 120) } : {}),
      ...(body.parentEmail !== undefined ? { parentEmail: clampStr(body.parentEmail, 200) } : {}),
      ...(body.childName !== undefined ? { childName: clampStr(body.childName, 160) } : {}),
      ...(body.courseId !== undefined ? { courseId: clampStr(body.courseId, 128) } : {}),
      ...(body.courseTitle !== undefined ? { courseTitle: clampStr(body.courseTitle, 140) } : {}),
      ...(body.trainerId !== undefined && body.trainerId !== ''
        ? { trainerId: clampStr(body.trainerId, 128) }
        : {}),
      ...(body.trainerUserId !== undefined && body.trainerId !== ''
        ? { trainerUserId: clampStr(body.trainerUserId, 128) }
        : {}),
      ...(body.trainerName !== undefined && body.trainerId !== ''
        ? { trainerName: clampStr(body.trainerName, 120) }
        : {}),
      ...(body.address !== undefined ? { address: clampStr(body.address, 300) } : {}),
      ...(body.preferredSchedule !== undefined
        ? { preferredSchedule: clampStr(body.preferredSchedule, 200) }
        : {}),
      ...(body.phone !== undefined ? { phone: clampStr(body.phone, 30) } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.paymentStatus !== undefined ? { paymentStatus: body.paymentStatus } : {}),
      ...(body.paymentMethod !== undefined ? { paymentMethod: body.paymentMethod } : {}),
      ...(body.amount !== undefined ? { amount: Math.max(0, Number(body.amount) || 0) } : {}),
      ...(body.progressPercent !== undefined
        ? { progressPercent: Math.max(0, Math.min(100, Number(body.progressPercent) || 0)) }
        : {}),
      ...(body.completedSessions !== undefined
        ? { completedSessions: Math.max(0, Number(body.completedSessions) || 0) }
        : {}),
      ...(body.totalSessions !== undefined
        ? { totalSessions: Math.max(1, Number(body.totalSessions) || 1) }
        : {}),
      ...(body.trainerNotes !== undefined ? { trainerNotes: clampStr(body.trainerNotes, 1000) } : {}),
      ...(body.certificateNumber !== undefined
        ? { certificateNumber: clampStr(body.certificateNumber, 64) }
        : {}),
      updatedAt: nowIso,
    };
    if (body.trainerId === '') {
      delete nextEnrollment.trainerId;
      delete nextEnrollment.trainerUserId;
      delete nextEnrollment.trainerName;
    }

    let createdCert: CertificateRecord | undefined;
    let createdNotif: AppNotification | undefined;

    // Auto-generate official certificate & notification when enrollment transitions to "terminee"
    if (current.status !== 'terminee' && nextEnrollment.status === 'terminee') {
      nextEnrollment.progressPercent = 100;
      nextEnrollment.completedSessions = nextEnrollment.totalSessions;
      const year = new Date().getFullYear();
      const suffix = nextEnrollment.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase() || '000001';
      const certNumber = nextEnrollment.certificateNumber || `SCV-${year}-${suffix}`;
      nextEnrollment.certificateNumber = certNumber;

      const existingCert = state.certificates.find((c) => c.certificateNumber === certNumber);
      if (!existingCert) {
        createdCert = {
          certificateNumber: certNumber,
          enrollmentId: nextEnrollment.id,
          parentId: nextEnrollment.parentId,
          childName: nextEnrollment.childName,
          courseTitle: nextEnrollment.courseTitle,
          trainerName: nextEnrollment.trainerName || state.settings.directorName || 'Équipe pédagogique',
          issuedAtLabel: new Date().toLocaleDateString('fr-FR', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          }),
          valid: true,
          createdAt: nowIso,
        };
        state.certificates.unshift(createdCert);
      }

      createdNotif = {
        id: makeServerId('notif'),
        userId: nextEnrollment.parentId,
        title: 'Certificat officiel disponible !',
        message: `Félicitations ! Le certificat de ${nextEnrollment.childName} pour "${nextEnrollment.courseTitle}" (${certNumber}) est prêt au téléchargement.`,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(createdNotif);
    } else if (nextEnrollment.status !== current.status) {
      const statusLabels: Record<string, string> = {
        en_attente: 'En attente',
        confirmee: 'Confirmée',
        en_cours: 'En cours',
        terminee: 'Terminée',
        refusee: 'Refusée',
      };
      createdNotif = {
        id: makeServerId('notif'),
        userId: nextEnrollment.parentId,
        title: `Statut mis à jour : ${statusLabels[nextEnrollment.status] || nextEnrollment.status}`,
        message: `L’inscription de ${nextEnrollment.childName} (${nextEnrollment.courseTitle}) est désormais "${statusLabels[nextEnrollment.status] || nextEnrollment.status}".`,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(createdNotif);
    } else if (nextEnrollment.trainerId && nextEnrollment.trainerId !== current.trainerId) {
      createdNotif = {
        id: makeServerId('notif'),
        userId: nextEnrollment.parentId,
        title: 'Formateur assigné',
        message: `${nextEnrollment.trainerName || 'Un formateur'} a été assigné pour accompagner ${nextEnrollment.childName}.`,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(createdNotif);
    }

    state.enrollments[idx] = nextEnrollment;
    savePlatformState(state);
    res.json({
      ok: true,
      enrollment: nextEnrollment,
      ...(createdCert ? { certificate: createdCert } : {}),
      ...(createdNotif ? { notification: createdNotif } : {}),
    });
  });

  app.delete('/api/admin/enrollments/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextEnrollments = state.enrollments.filter((e) => e.id !== id);
    if (nextEnrollments.length === state.enrollments.length) {
      res.status(404).json({ error: 'Inscription introuvable.' });
      return;
    }
    state.enrollments = nextEnrollments;
    state.sessions = state.sessions.filter((s) => s.enrollmentId !== id);
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Sessions
  app.put('/api/admin/sessions/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const idx = state.sessions.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Séance introuvable.' });
      return;
    }
    const current = state.sessions[idx];
    const body = req.body as Partial<TrainingSession>;
    const nextSession: TrainingSession = {
      ...current,
      ...(body.sessionNumber !== undefined
        ? { sessionNumber: Math.max(1, Number(body.sessionNumber) || 1) }
        : {}),
      ...(body.scheduledDate !== undefined
        ? { scheduledDate: clampStr(body.scheduledDate, 40) }
        : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.summary !== undefined ? { summary: clampStr(body.summary, 500) } : {}),
    };
    state.sessions[idx] = nextSession;
    savePlatformState(state);
    res.json({ ok: true, session: nextSession });
  });

  app.delete('/api/admin/sessions/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextSessions = state.sessions.filter((s) => s.id !== id);
    if (nextSessions.length === state.sessions.length) {
      res.status(404).json({ error: 'Séance introuvable.' });
      return;
    }
    state.sessions = nextSessions;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Teacher Applications
  app.put('/api/admin/teacher-applications/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const idx = state.teacherApplications.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Candidature introuvable.' });
      return;
    }
    const current = state.teacherApplications[idx];
    const body = req.body as Partial<TeacherApplication>;
    const nextApp: TeacherApplication = {
      ...current,
      ...(body.fullName !== undefined ? { fullName: clampStr(body.fullName, 120) } : {}),
      ...(body.phone !== undefined ? { phone: clampStr(body.phone, 30) } : {}),
      ...(body.email !== undefined ? { email: clampStr(body.email, 200) } : {}),
      ...(body.specialty !== undefined ? { specialty: clampStr(body.specialty, 120) } : {}),
      ...(body.teachingTracks !== undefined
        ? { teachingTracks: clampStr(body.teachingTracks, 120) }
        : {}),
      ...(body.cityZone !== undefined ? { cityZone: clampStr(body.cityZone, 120) } : {}),
      ...(body.experience !== undefined ? { experience: clampStr(body.experience, 300) } : {}),
      ...(body.availability !== undefined ? { availability: clampStr(body.availability, 200) } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      updatedAt: new Date().toISOString(),
    };
    state.teacherApplications[idx] = nextApp;
    savePlatformState(state);
    res.json({ ok: true, application: nextApp });
  });

  app.delete('/api/admin/teacher-applications/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextApps = state.teacherApplications.filter((a) => a.id !== id);
    if (nextApps.length === state.teacherApplications.length) {
      res.status(404).json({ error: 'Candidature introuvable.' });
      return;
    }
    state.teacherApplications = nextApps;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Courses
  app.put('/api/admin/courses/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const body = req.body as Course;
    if (!id || !body?.title) {
      res.status(400).json({ error: 'Données de formation invalides.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.courses.findIndex((c) => c.id === id);
    const course: Course = {
      ...body,
      id,
      title: clampStr(body.title, 140),
      category: clampStr(body.category, 60),
      ageRange: clampStr(body.ageRange, 40),
      shortDescription: clampStr(body.shortDescription, 300),
      description: clampStr(body.description, 2000),
      imageUrl: clampStr(body.imageUrl, 250000),
      objectives: Array.isArray(body.objectives) ? body.objectives.slice(0, 12) : [],
      program: Array.isArray(body.program) ? body.program.slice(0, 20) : [],
      active: Boolean(body.active),
      createdAt: body.createdAt || (idx >= 0 ? state.courses[idx].createdAt : new Date().toISOString()),
    };
    if (idx >= 0) {
      state.courses[idx] = course;
    } else {
      state.courses.unshift(course);
    }
    savePlatformState(state);
    res.json({ ok: true, course });
  });

  app.delete('/api/admin/courses/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextCourses = state.courses.filter((c) => c.id !== id);
    if (nextCourses.length === state.courses.length) {
      res.status(404).json({ error: 'Formation introuvable.' });
      return;
    }
    state.courses = nextCourses;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Categories
  app.put('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const body = req.body as Category;
    if (!id || !body?.name) {
      res.status(400).json({ error: 'Données de catégorie invalides.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.categories.findIndex((c) => c.id === id);
    const category: Category = {
      id,
      name: clampStr(body.name, 60),
      ...(body.description ? { description: clampStr(body.description, 300) } : {}),
      active: Boolean(body.active),
      createdAt:
        body.createdAt || (idx >= 0 ? state.categories[idx].createdAt : new Date().toISOString()),
    };
    if (idx >= 0) {
      state.categories[idx] = category;
    } else {
      state.categories.unshift(category);
    }
    savePlatformState(state);
    res.json({ ok: true, category });
  });

  app.delete('/api/admin/categories/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextCategories = state.categories.filter((c) => c.id !== id);
    if (nextCategories.length === state.categories.length) {
      res.status(404).json({ error: 'Catégorie introuvable.' });
      return;
    }
    state.categories = nextCategories;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // School Levels
  app.put('/api/admin/school-levels/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const body = req.body as SchoolLevel;
    if (!id || !body?.name) {
      res.status(400).json({ error: 'Données de classe invalides.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.schoolLevels.findIndex((l) => l.id === id);
    const level: SchoolLevel = {
      id,
      name: clampStr(body.name, 60),
      order: Math.max(0, Math.min(100, Number(body.order) || 0)),
      active: Boolean(body.active),
      createdAt:
        body.createdAt || (idx >= 0 ? state.schoolLevels[idx].createdAt : new Date().toISOString()),
    };
    if (idx >= 0) {
      state.schoolLevels[idx] = level;
    } else {
      state.schoolLevels.push(level);
    }
    savePlatformState(state);
    res.json({ ok: true, level });
  });

  app.delete('/api/admin/school-levels/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextLevels = state.schoolLevels.filter((l) => l.id !== id);
    if (nextLevels.length === state.schoolLevels.length) {
      res.status(404).json({ error: 'Classe introuvable.' });
      return;
    }
    state.schoolLevels = nextLevels;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Trainers
  app.put('/api/admin/trainers/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const body = req.body as Trainer;
    if (!id || !body?.fullName) {
      res.status(400).json({ error: 'Données de formateur invalides.' });
      return;
    }
    if (!isValidPhone(clampStr(body.phone, 30))) {
      res.status(400).json({ error: 'Un numéro de téléphone valide (au moins 8 chiffres) est obligatoire.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.trainers.findIndex((t) => t.id === id);
    const trainer: Trainer = {
      id,
      ...(body.userId ? { userId: clampStr(body.userId, 128) } : {}),
      fullName: clampStr(body.fullName, 120),
      email: clampStr(body.email, 200),
      phone: clampStr(body.phone, 30),
      specialty: clampStr(body.specialty, 120),
      cityZone: clampStr(body.cityZone, 120),
      active: Boolean(body.active),
      createdAt:
        body.createdAt || (idx >= 0 ? state.trainers[idx].createdAt : new Date().toISOString()),
    };
    if (idx >= 0) {
      state.trainers[idx] = trainer;
    } else {
      state.trainers.unshift(trainer);
    }
    savePlatformState(state);
    res.json({ ok: true, trainer });
  });

  app.delete('/api/admin/trainers/:id', requireAdmin, (req: Request, res: Response) => {
    const id = clampStr(req.params.id, 128);
    const state = loadPlatformState();
    const nextTrainers = state.trainers.filter((t) => t.id !== id);
    if (nextTrainers.length === state.trainers.length) {
      res.status(404).json({ error: 'Formateur introuvable.' });
      return;
    }
    state.trainers = nextTrainers;
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Certificates
  app.post('/api/admin/certificates', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as CertificateRecord;
    const certNumber = clampStr(body?.certificateNumber, 64);
    if (!certNumber) {
      res.status(400).json({ error: 'Numéro de certificat requis.' });
      return;
    }
    const state = loadPlatformState();
    const idx = state.certificates.findIndex((c) => c.certificateNumber === certNumber);
    const cert: CertificateRecord = {
      certificateNumber: certNumber,
      enrollmentId: clampStr(body.enrollmentId, 128),
      parentId: clampStr(body.parentId, 128),
      childName: clampStr(body.childName, 160),
      courseTitle: clampStr(body.courseTitle, 140),
      trainerName: clampStr(body.trainerName, 120),
      issuedAtLabel: clampStr(body.issuedAtLabel, 40),
      valid: Boolean(body.valid),
      createdAt:
        body.createdAt || (idx >= 0 ? state.certificates[idx].createdAt : new Date().toISOString()),
    };
    if (idx >= 0) {
      state.certificates[idx] = cert;
    } else {
      state.certificates.unshift(cert);
    }
    savePlatformState(state);
    res.status(201).json({ ok: true, certificate: cert });
  });

  app.put('/api/admin/certificates/:certNumber', requireAdmin, (req: Request, res: Response) => {
    const certNumber = clampStr(req.params.certNumber, 64);
    const state = loadPlatformState();
    const idx = state.certificates.findIndex((c) => c.certificateNumber === certNumber);
    if (idx === -1) {
      res.status(404).json({ error: 'Certificat introuvable.' });
      return;
    }
    const current = state.certificates[idx];
    const body = req.body as Partial<CertificateRecord>;
    const nextCert: CertificateRecord = {
      ...current,
      ...(body.childName !== undefined ? { childName: clampStr(body.childName, 160) } : {}),
      ...(body.courseTitle !== undefined ? { courseTitle: clampStr(body.courseTitle, 140) } : {}),
      ...(body.trainerName !== undefined ? { trainerName: clampStr(body.trainerName, 120) } : {}),
      ...(body.issuedAtLabel !== undefined
        ? { issuedAtLabel: clampStr(body.issuedAtLabel, 40) }
        : {}),
      ...(body.valid !== undefined ? { valid: Boolean(body.valid) } : {}),
    };
    state.certificates[idx] = nextCert;
    savePlatformState(state);
    res.json({ ok: true, certificate: nextCert });
  });

  app.delete('/api/admin/certificates/:certNumber', requireAdmin, (req: Request, res: Response) => {
    const certNumber = clampStr(req.params.certNumber, 64);
    const state = loadPlatformState();
    const nextCerts = state.certificates.filter((c) => c.certificateNumber !== certNumber);
    if (nextCerts.length === state.certificates.length) {
      res.status(404).json({ error: 'Certificat introuvable.' });
      return;
    }
    state.certificates = nextCerts;
    state.enrollments = state.enrollments.map((e) =>
      e.certificateNumber === certNumber ? { ...e, certificateNumber: undefined } : e
    );
    savePlatformState(state);
    res.json({ ok: true });
  });

  // Settings
  app.put('/api/admin/settings', requireAdmin, (req: Request, res: Response) => {
    const body = req.body as Partial<SiteSettings>;
    const state = loadPlatformState();
    const nextSettings: SiteSettings = {
      ...state.settings,
      ...(body.siteName !== undefined ? { siteName: clampStr(body.siteName, 80) } : {}),
      ...(body.slogan !== undefined ? { slogan: clampStr(body.slogan, 200) } : {}),
      ...(body.logoUrl !== undefined ? { logoUrl: clampStr(body.logoUrl, 250000) } : {}),
      ...(body.heroSubtitle !== undefined ? { heroSubtitle: clampStr(body.heroSubtitle, 160) } : {}),
      ...(body.heroDescription !== undefined
        ? { heroDescription: clampStr(body.heroDescription, 500) }
        : {}),
      ...(body.officeAddress !== undefined
        ? { officeAddress: clampStr(body.officeAddress, 250) }
        : {}),
      ...(body.serviceCities !== undefined
        ? { serviceCities: clampStr(body.serviceCities, 250) }
        : {}),
      ...(body.openingHours !== undefined ? { openingHours: clampStr(body.openingHours, 160) } : {}),
      ...(body.directorName !== undefined ? { directorName: clampStr(body.directorName, 120) } : {}),
      ...(body.legalNotice !== undefined ? { legalNotice: clampStr(body.legalNotice, 300) } : {}),
      ...(body.contactPhone !== undefined ? { contactPhone: clampStr(body.contactPhone, 30) } : {}),
      ...(body.whatsappNumber !== undefined
        ? { whatsappNumber: clampStr(body.whatsappNumber, 30) }
        : {}),
      ...(body.contactEmail !== undefined ? { contactEmail: clampStr(body.contactEmail, 200) } : {}),
      ...(body.currency !== undefined ? { currency: clampStr(body.currency, 16) } : {}),
      ...(body.homeFee !== undefined ? { homeFee: Math.max(0, Number(body.homeFee) || 0) } : {}),
      updatedAt: new Date().toISOString(),
    };
    state.settings = nextSettings;
    savePlatformState(state);
    res.json({ ok: true, settings: nextSettings });
  });

  app.post('/api/admin/cleanup-demo', requireAdmin, (_req: Request, res: Response) => {
    const state = loadPlatformState();
    const seedUserIds = new Set(SEED_REGISTERED_USERS.map((u) => u.uid));
    const seedChildIds = new Set(SEED_CHILDREN.map((c) => c.id));
    const seedEnrollmentIds = new Set(SEED_ENROLLMENTS.map((e) => e.id));
    const seedSessionIds = new Set(SEED_SESSIONS.map((s) => s.id));
    const seedCertNumbers = new Set(SEED_CERTIFICATES.map((c) => c.certificateNumber));
    const seedNotifIds = new Set(SEED_NOTIFICATIONS.map((n) => n.id));
    const seedAppIds = new Set(SEED_TEACHER_APPLICATIONS.map((a) => a.id));
    const seedTrainerIds = new Set(SEED_TRAINERS.map((t) => t.id));

    state.registeredUsers = state.registeredUsers.filter((u) => !seedUserIds.has(u.uid));
    state.children = state.children.filter((c) => !seedChildIds.has(c.id));
    state.enrollments = state.enrollments.filter((e) => !seedEnrollmentIds.has(e.id));
    state.sessions = state.sessions.filter((s) => !seedSessionIds.has(s.id));
    state.certificates = state.certificates.filter((c) => !seedCertNumbers.has(c.certificateNumber));
    state.notifications = state.notifications.filter((n) => !seedNotifIds.has(n.id));
    state.teacherApplications = state.teacherApplications.filter((a) => !seedAppIds.has(a.id));
    state.trainers = state.trainers.filter((t) => !seedTrainerIds.has(t.id));

    savePlatformState(state);
    res.json({ ok: true, state });
  });

  // --- Vite Dev Middleware / Production Static ---
  if (options.withFrontend !== false) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve('dist');
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response, next: NextFunction) => {
        if (req.path.startsWith('/api/')) {
          next();
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

async function startServer(): Promise<void> {
  const app = await createApp({ withFrontend: true });
  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

if (!IS_VERCEL) {
  void startServer();
}
