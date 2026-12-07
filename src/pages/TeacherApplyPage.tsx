import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CheckCircle2,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAppStore } from '../store/useAppStore';
import { teacherApplicationSchema } from '../utils/validation';
import { EASE_PRO, MotionPage, MotionSuccessBadge, SPRING_SNAPPY } from '../components/ui/MotionPrimitives';
import type { z } from 'zod';
import type { TeacherApplication } from '../types/domain';

type TeacherFormValues = z.infer<typeof teacherApplicationSchema>;

const SPECIALTY_PRESETS = [
  'Mathématiques',
  'Physique',
  'Chimie',
  'Anglais',
  'Informatique & Bureautique',
  'Développement Web',
  'Infographie & Design',
  'Comptabilité & Gestion',
];

const TRACK_OPTIONS = [
  'Pédagogique (5ème à Terminale)',
  'Formation Professionnelle',
  'Pédagogique & Professionnelle',
];

export function TeacherApplyPage() {
  const settings = useAppStore((s) => s.settings);
  const submitTeacherApplication = useAppStore((s) => s.submitTeacherApplication);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<TeacherApplication | null>(null);

  const form = useForm<TeacherFormValues>({
    resolver: zodResolver(teacherApplicationSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: '',
      specialty: '',
      teachingTracks: TRACK_OPTIONS[0],
      cityZone: '',
      experience: '',
      availability: '',
    },
  });

  const currentSpecialty = form.watch('specialty');

  const togglePreset = (preset: string) => {
    const parts = (currentSpecialty || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = parts.includes(preset);
    const next = exists ? parts.filter((p) => p !== preset) : [...parts, preset];
    form.setValue('specialty', next.join(', '), { shouldValidate: true });
  };

  const onSubmit = async (values: TeacherFormValues) => {
    setSubmitting(true);
    const created = await submitTeacherApplication(values);
    setSubmitting(false);
    if (created) {
      setSubmitted(created);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const cleanWhatsapp = settings.whatsappNumber.replace(/[^0-9]/g, '');

  if (submitted) {
    const waText = encodeURIComponent(
      `Bonjour, je viens d’envoyer ma candidature d’enseignant (${submitted.fullName} — ${submitted.specialty}). Mon numéro : ${submitted.phone}.`
    );

    return (
      <MotionPage className="max-w-2xl mx-auto px-4 sm:px-6 py-5">
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 sm:p-6 shadow-sm text-center space-y-4">
          <MotionSuccessBadge>
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </MotionSuccessBadge>
          <h1 className="font-display text-2xl font-bold text-[#1E3A8A]">
            Candidature envoyée
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Merci <strong>{submitted.fullName}</strong>. L’administration vous contactera au{' '}
            <strong>{submitted.phone}</strong>.
          </p>

          <dl className="text-left rounded-xl border border-slate-200 bg-slate-50/60 px-4 divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Spécialité</dt>
              <dd className="font-semibold text-[#1E3A8A] text-right">{submitted.specialty}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Téléphone</dt>
              <dd className="font-mono font-semibold text-[#1E3A8A]">{submitted.phone}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Parcours</dt>
              <dd className="font-medium text-slate-900 text-right">{submitted.teachingTracks}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Zone</dt>
              <dd className="font-medium text-slate-900 text-right">{submitted.cityZone}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">Disponibilités</dt>
              <dd className="font-medium text-slate-900 text-right">{submitted.availability}</dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            {cleanWhatsapp.length >= 6 && (
              <a
                href={`https://wa.me/${cleanWhatsapp}?text=${waText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-pro w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Confirmer sur WhatsApp</span>
              </a>
            )}
            <Link
              to="/"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 px-5 py-2.5 text-sm font-semibold text-slate-700 min-h-[44px]"
            >
              Retour à l’accueil
            </Link>
          </div>
        </div>
      </MotionPage>
    );
  }

  return (
    <MotionPage className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
      <div className="mb-3.5 pb-2.5 border-b border-slate-200">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A]">
          Devenir enseignant
        </h1>
      </div>

      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_PRO }}
        onSubmit={form.handleSubmit(onSubmit)}
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="teacher-name" className="block text-sm font-medium text-slate-700 mb-1">
              Nom complet
            </label>
            <input
              id="teacher-name"
              type="text"
              {...form.register('fullName')}
              placeholder="Ex : Ibrahim Ouattara"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
            />
            {form.formState.errors.fullName && (
              <p className="mt-1 text-xs text-red-600">{form.formState.errors.fullName.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="teacher-phone" className="block text-sm font-medium text-slate-700 mb-1">
              Téléphone / WhatsApp <span className="text-red-600">* (obligatoire)</span>
            </label>
            <input
              id="teacher-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              {...form.register('phone')}
              placeholder="+223 70 00 00 00"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
            />
            {form.formState.errors.phone && (
              <p className="mt-1 text-xs text-red-600">{form.formState.errors.phone.message}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="teacher-tracks" className="block text-sm font-medium text-slate-700 mb-1">
              Parcours enseigné
            </label>
            <select
              id="teacher-tracks"
              {...form.register('teachingTracks')}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
            >
              {TRACK_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="teacher-email" className="block text-sm font-medium text-slate-700 mb-1">
              Email <span className="text-xs text-slate-400">(optionnel)</span>
            </label>
            <input
              id="teacher-email"
              type="email"
              {...form.register('email')}
              placeholder="enseignant@exemple.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="teacher-specialty" className="block text-sm font-medium text-slate-700 mb-1">
            Matières ou domaines
          </label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {SPECIALTY_PRESETS.map((preset) => {
              const selected = (currentSpecialty || '').includes(preset);
              return (
                <motion.button
                  key={preset}
                  type="button"
                  whileHover={{ y: -2, scale: 1.03 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING_SNAPPY}
                  onClick={() => togglePreset(preset)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors ${
                    selected
                      ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] shadow-xs'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </motion.button>
              );
            })}
          </div>
          <input
            id="teacher-specialty"
            type="text"
            {...form.register('specialty')}
            placeholder="Ex : Mathématiques, Physique (5ème à Terminale)"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
          />
          {form.formState.errors.specialty && (
            <p className="mt-1 text-xs text-red-600">{form.formState.errors.specialty.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="teacher-zone" className="block text-sm font-medium text-slate-700 mb-1">
              Ville / Quartier
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                id="teacher-zone"
                type="text"
                {...form.register('cityZone')}
                placeholder="Ex : Bamako, Hamdallaye ACI"
                className="w-full rounded-xl border border-slate-200 pl-9 pr-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
              />
            </div>
            {form.formState.errors.cityZone && (
              <p className="mt-1 text-xs text-red-600">{form.formState.errors.cityZone.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="teacher-availability" className="block text-sm font-medium text-slate-700 mb-1">
              Disponibilités
            </label>
            <input
              id="teacher-availability"
              type="text"
              {...form.register('availability')}
              placeholder="Ex : Mercredi après-midi et Samedi"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
            />
            {form.formState.errors.availability && (
              <p className="mt-1 text-xs text-red-600">
                {form.formState.errors.availability.message}
              </p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="teacher-exp" className="block text-sm font-medium text-slate-700 mb-1">
            Expérience & diplôme
          </label>
          <textarea
            id="teacher-exp"
            rows={2}
            {...form.register('experience')}
            placeholder="Ex : Licence en Mathématiques, 4 ans de cours particuliers..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#1E3A8A] focus:outline-none"
          />
          {form.formState.errors.experience && (
            <p className="mt-1 text-xs text-red-600">{form.formState.errors.experience.message}</p>
          )}
        </div>

        <div className="pt-1 flex items-center justify-between gap-3">
          <Link to="/" className="text-sm font-medium text-slate-600 hover:text-[#1E3A8A]">
            Retour
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="btn-pro inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm min-h-[44px]"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>{submitting ? 'Envoi...' : 'Envoyer'}</span>
          </button>
        </div>
      </motion.form>
    </MotionPage>
  );
}
