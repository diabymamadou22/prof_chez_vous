import { z } from 'zod';
import { isValidPhoneNumber } from './businessRules';

const requiredPhoneSchema = z
  .string()
  .trim()
  .min(1, 'Le numéro de téléphone est obligatoire.')
  .max(30, 'Numéro de téléphone trop long.')
  .refine(isValidPhoneNumber, {
    message: 'Numéro de téléphone obligatoire et valide (au moins 8 chiffres, ex : +223 70 00 00 00).',
  });

export const loginSchema = z.object({
  email: z.string().trim().email('Veuillez saisir une adresse email valide.').max(200),
  password: z
    .string()
    .min(6, 'Le mot de passe doit contenir au moins 6 caractères.')
    .max(120),
});

export const adminLoginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, 'Veuillez saisir votre nom d’utilisateur (min. 2 caractères).')
    .max(60),
  login: z
    .string()
    .trim()
    .min(4, 'Veuillez saisir votre login (min. 4 caractères).')
    .max(120),
});

export const registerSchema = loginSchema.extend({
  displayName: z
    .string()
    .trim()
    .min(2, 'Veuillez saisir votre nom complet (min. 2 caractères).')
    .max(120),
  phone: requiredPhoneSchema,
});

export const childStepSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(2, 'Le prénom doit contenir au moins 2 caractères.')
    .max(80),
  lastName: z
    .string()
    .trim()
    .min(2, 'Le nom doit contenir au moins 2 caractères.')
    .max(80),
  birthDate: z
    .string()
    .max(20)
    .optional(),
  schoolLevel: z
    .string()
    .trim()
    .min(2, 'Veuillez préciser la classe ou le niveau.')
    .max(60),
});

export const logisticsStepSchema = z.object({
  address: z
    .string()
    .trim()
    .min(5, 'Veuillez indiquer votre adresse ou quartier (min. 5 caractères).')
    .max(300),
  preferredSchedule: z
    .string()
    .trim()
    .min(3, 'Indiquez vos jours et disponibilités préférés.')
    .max(200),
  phone: requiredPhoneSchema,
  email: z
    .string()
    .trim()
    .max(200)
    .optional(),
  paymentMethod: z.enum(['mobile_money', 'carte', 'especes']).optional(),
});

export const courseFormSchema = z.object({
  title: z.string().trim().min(3, 'Titre requis (min. 3 caractères)').max(140),
  category: z.string().trim().min(2, 'Catégorie requise').max(60),
  ageRange: z.string().trim().min(3, 'Tranche d’âge requise').max(40),
  minAge: z.coerce.number().min(3).max(18),
  maxAge: z.coerce.number().min(3).max(20),
  level: z.enum(['Débutant', 'Intermédiaire', 'Avancé']),
  durationHours: z.coerce.number().min(1).max(500),
  sessionsCount: z.coerce.number().min(1).max(200),
  price: z.coerce.number().min(0).max(10000000),
  imageUrl: z.string().trim().min(1, 'URL image requise').max(500),
  shortDescription: z.string().trim().min(10).max(300),
  description: z.string().trim().min(20).max(2000),
  active: z.boolean(),
});

export const trainerFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Nom complet requis').max(120),
  email: z.string().trim().email('Email invalide').max(200),
  phone: requiredPhoneSchema,
  specialty: z.string().trim().min(2, 'Spécialité requise').max(120),
  cityZone: z.string().trim().min(2, 'Zone d’intervention requise').max(120),
  userId: z.string().trim().max(128).optional(),
});

export const teacherApplicationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Veuillez saisir votre nom complet (min. 2 caractères).')
    .max(120),
  phone: requiredPhoneSchema,
  email: z
    .string()
    .trim()
    .max(200)
    .optional(),
  specialty: z
    .string()
    .trim()
    .min(2, 'Veuillez indiquer la ou les matières enseignées.')
    .max(120),
  teachingTracks: z
    .string()
    .trim()
    .min(2, 'Veuillez choisir un parcours.')
    .max(120),
  cityZone: z
    .string()
    .trim()
    .min(2, 'Veuillez indiquer votre ville ou quartier.')
    .max(120),
  experience: z
    .string()
    .trim()
    .min(2, 'Décrivez brièvement votre expérience.')
    .max(300),
  availability: z
    .string()
    .trim()
    .min(2, 'Indiquez vos disponibilités.')
    .max(200),
});
