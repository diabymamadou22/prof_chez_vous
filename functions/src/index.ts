/**
 * Cloud Functions Firebase pour SavoirChezVous
 * Déclencheur automatique : lorsqu'une inscription passe à "terminee",
 * génère le certificat officiel et envoie une notification/email au parent.
 */
import * as functions from 'firebase-functions/v2';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();

export const onEnrollmentCompleted = functions.firestore.onDocumentUpdated(
  'enrollments/{enrollmentId}',
  async (event) => {
    const before = event.data?.before.data();
    const after = event.data?.after.data();
    if (!before || !after) return;

    if (before.status !== 'terminee' && after.status === 'terminee') {
      const certNumber = after.certificateNumber || `SCV-${new Date().getFullYear()}-${event.params.enrollmentId.slice(0, 6).toUpperCase()}`;

      await db.collection('certificates').doc(certNumber).set({
        certificateNumber: certNumber,
        enrollmentId: event.params.enrollmentId,
        parentId: after.parentId,
        childName: after.childName,
        courseTitle: after.courseTitle,
        trainerName: after.trainerName || 'Équipe pédagogique SavoirChezVous',
        issuedAtLabel: new Date().toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
        valid: true,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });

      await db.collection('notifications').add({
        id: `notif_${Date.now()}`,
        userId: after.parentId,
        title: 'Certificat officiel disponible !',
        message: `Félicitations ! Le certificat de ${after.childName} pour "${after.courseTitle}" (${certNumber}) est prêt à être téléchargé.`,
        read: false,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
  }
);
