import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Award,
  Bell,
  Calendar,
  Download,
  ExternalLink,
  LogOut,
  MapPin,
  Plus,
  User,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { EnrollmentStatusLabel, PaymentStatusLabel } from '../components/ui/StatusLabel';
import { formatCurrency } from '../utils/businessRules';
import { generateCertificatePdf } from '../utils/pdfCertificate';
import {
  MotionCardItem,
  MotionPage,
  MotionStaggerList,
} from '../components/ui/MotionPrimitives';

export function ParentDashboardPage() {
  const user = useAppStore((s) => s.user);
  const children = useAppStore((s) => s.children);
  const enrollments = useAppStore((s) => s.enrollments);
  const sessions = useAppStore((s) => s.sessions);
  const certificates = useAppStore((s) => s.certificates);
  const notifications = useAppStore((s) => s.notifications);
  const settings = useAppStore((s) => s.settings);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const logout = useAppStore((s) => s.logout);

  if (!user) {
    return (
      <MotionPage className="max-w-xl mx-auto px-4 py-8 text-center">
        <h1 className="font-display text-2xl font-bold text-[#1E3A8A]">Espace Parent</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Connectez-vous à votre compte parent pour suivre les séances à domicile et les certificats de vos enfants.
        </p>
        <Link
          to="/"
          className="btn-pro mt-4 inline-flex items-center justify-center rounded-xl bg-[#1E3A8A] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Retour à l’accueil
        </Link>
      </MotionPage>
    );
  }

  const myChildren = children.filter((c) => c.parentId === user.uid || user.role === 'admin');
  const myEnrollments = enrollments.filter((e) => e.parentId === user.uid || user.role === 'admin');
  const myNotifs = notifications.filter((n) => n.userId === user.uid);
  const unreadCount = myNotifs.filter((n) => !n.read).length;

  return (
    <MotionPage className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 space-y-3.5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-[#F97316]">Espace Parent</p>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A] mt-0.5">
            Bonjour, {user.displayName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/inscrire"
            className="btn-pro inline-flex items-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-4 sm:px-5 py-2.5 text-sm font-semibold text-white min-h-[42px]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Inscrire un enfant</span>
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 min-h-[42px]"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Notifications + Children Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
              <User className="w-4 h-4 text-[#1E3A8A]" aria-hidden="true" />
              <span>Mes enfants ({myChildren.length})</span>
            </h2>
          </div>

          {myChildren.length === 0 ? (
            <p className="text-sm text-slate-500">
              Aucun enfant enregistré pour le moment. Utilisez « Inscrire un enfant » ci-dessus pour démarrer.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {myChildren.map((child) => (
                <li key={child.id} className="py-2 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {child.firstName} {child.lastName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Niveau : {child.schoolLevel}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#F97316]" aria-hidden="true" />
              <span>Notifications récentes</span>
            </h2>
            {unreadCount > 0 && (
              <span className="text-xs font-semibold text-[#F97316] tabular-nums">
                {unreadCount} non lue(s)
              </span>
            )}
          </div>

          {myNotifs.length === 0 ? (
            <p className="text-sm text-slate-500">
              Vous serez informé ici à chaque validation, séance ou remise de certificat.
            </p>
          ) : (
            <ul className="space-y-3">
              {myNotifs.slice(0, 4).map((n) => (
                <li
                  key={n.id}
                  className={`rounded-xl border p-3.5 text-sm flex items-start justify-between gap-3 ${
                    n.read ? 'border-slate-100 bg-slate-50/40' : 'border-orange-200 bg-orange-50/40'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-slate-900">{n.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                  </div>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline whitespace-nowrap shrink-0"
                    >
                      Marquer lu
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Enrollments & Certificates */}
      <section className="space-y-3">
        <h2 className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A]">
          Suivi des formations et certificats ({myEnrollments.length})
        </h2>

        {myEnrollments.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              Aucune inscription en cours
            </p>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Choisissez une formation adaptée à l’âge de votre enfant via le bouton « Inscrire un enfant » en haut.
            </p>
          </div>
        ) : (
          <MotionStaggerList className="grid grid-cols-1 gap-3.5">
            {myEnrollments.map((enr) => {
              const cert = certificates.find(
                (c) => c.enrollmentId === enr.id || c.certificateNumber === enr.certificateNumber
              );
              const enrSessions = sessions.filter((s) => s.enrollmentId === enr.id);

              return (
                <MotionCardItem
                  key={enr.id}
                  hoverLift={false}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-sm space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <EnrollmentStatusLabel status={enr.status} />
                        <PaymentStatusLabel status={enr.paymentStatus} />
                      </div>
                      <h3 className="mt-2.5 font-display text-lg font-bold text-slate-900">
                        {enr.childName} — {enr.courseTitle}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {enr.address}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {enr.preferredSchedule}
                        </span>
                      </div>
                    </div>

                    <div className="text-left md:text-right shrink-0">
                      <p className="font-display text-lg font-bold text-[#1E3A8A] tabular-nums">
                        {formatCurrency(enr.amount, settings.currency)}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Formateur :{' '}
                        <span className="font-semibold text-slate-800">
                          {enr.trainerName || 'En cours d’assignation'}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Animated Progress bar */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
                      <span>
                        Progression : {enr.completedSessions}/{enr.totalSessions} séances effectuées
                      </span>
                      <span className="tabular-nums font-bold text-[#1E3A8A]">
                        {enr.progressPercent}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <motion.div
                        className="h-full w-full bg-[#1E3A8A] origin-left"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: Math.max(0, Math.min(1, enr.progressPercent / 100)) }}
                        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>

                  {enr.trainerNotes && (
                    <p className="text-sm text-slate-700 bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                      <span className="font-semibold text-slate-900">Bilan du formateur : </span>
                      {enr.trainerNotes}
                    </p>
                  )}

                  {/* Sessions list */}
                  {enrSessions.length > 0 && (
                    <div className="pt-2">
                      <p className="text-xs font-semibold text-slate-500 mb-2">
                        Séances enregistrées et à venir
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {enrSessions.map((s) => (
                          <div
                            key={s.id}
                            className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs flex items-start justify-between gap-2"
                          >
                            <div>
                              <p className="font-semibold text-slate-800">
                                Séance {s.sessionNumber} · {s.scheduledDate}
                              </p>
                              {s.summary && <p className="text-slate-600 mt-0.5">{s.summary}</p>}
                            </div>
                            <span
                              className={`font-semibold whitespace-nowrap ${
                                s.status === 'effectuee' ? 'text-emerald-700' : 'text-[#1E3A8A]'
                              }`}
                            >
                              {s.status === 'effectuee' ? 'Effectuée' : 'Planifiée'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Certificate Download Banner */}
                  {enr.status === 'terminee' && cert && (
                    <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Award className="w-6 h-6 text-emerald-700 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-bold text-emerald-950">
                            Certificat officiel délivré ({cert.certificateNumber})
                          </p>
                          <p className="text-xs text-emerald-800">
                            Téléchargez le PDF avec QR code ou partagez le lien d’authenticité.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void generateCertificatePdf(cert, settings.siteName, settings.directorName)
                          }
                          className="btn-pro inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white min-h-[40px]"
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          <span>Télécharger Certificat PDF</span>
                        </button>
                        <Link
                          to={`/verifier/${cert.certificateNumber}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 min-h-[40px]"
                        >
                          <span>Vérifier</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}
                </MotionCardItem>
              );
            })}
          </MotionStaggerList>
        )}
      </section>
    </MotionPage>
  );
}
