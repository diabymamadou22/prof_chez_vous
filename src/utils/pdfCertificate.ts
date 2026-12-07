import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { CertificateRecord } from '../types/domain';

export async function generateCertificatePdf(
  certificate: CertificateRecord,
  siteName = 'SavoirChezVous',
  directorName = 'Direction pédagogique'
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  // Warm cream background
  doc.setFillColor(255, 253, 249);
  doc.rect(0, 0, width, height, 'F');

  // Deep blue outer frame
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(2.5);
  doc.rect(10, 10, width - 20, height - 20);

  // Orange inner frame
  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, width - 28, height - 28);

  // Header brand badge
  doc.setFillColor(30, 58, 138);
  doc.roundedRect(24, 24, 62, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(siteName.toUpperCase(), 55, 31.8, { align: 'center' });

  // Certificate number top right
  doc.setTextColor(100, 116, 139);
  doc.setFont('courier', 'bold');
  doc.setFontSize(10);
  doc.text(`N° ${certificate.certificateNumber}`, width - 24, 31.5, { align: 'right' });

  // Main title
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(30);
  doc.text('CERTIFICAT DE RÉUSSITE', width / 2, 56, { align: 'center' });

  doc.setTextColor(249, 115, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('FORMATION CERTIFIANTE À DOMICILE', width / 2, 65, { align: 'center' });

  // Divider
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(70, 72, width - 70, 72);

  // Body
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.text('Ce certificat est officiellement décerné à', width / 2, 86, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text(certificate.childName, width / 2, 102, { align: 'center' });

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.text('pour avoir complété avec succès le programme à domicile :', width / 2, 116, {
    align: 'center',
  });

  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(certificate.courseTitle, width / 2, 128, { align: 'center' });

  // Date & Trainer
  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Délivré le ${certificate.issuedAtLabel}`, width / 2, 142, { align: 'center' });

  // Signature block left
  doc.setDrawColor(148, 163, 184);
  doc.line(30, 174, 98, 174);
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(certificate.trainerName, 64, 168, { align: 'center' });
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Formateur référent & ${directorName}`.slice(0, 64), 64, 180, { align: 'center' });

  // Official seal center
  doc.setDrawColor(249, 115, 22);
  doc.setLineWidth(1.2);
  doc.circle(width / 2, 170, 14);
  doc.setTextColor(249, 115, 22);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('CERTIFIÉ', width / 2, 169, { align: 'center' });
  doc.text('OFFICIEL', width / 2, 174, { align: 'center' });

  // QR Code verification right
  const verifyUrl = `${window.location.origin}/verifier/${encodeURIComponent(
    certificate.certificateNumber
  )}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: {
      dark: '#1E3A8A',
      light: '#FFFDF9',
    },
  });

  doc.addImage(qrDataUrl, 'PNG', width - 58, 148, 30, 30);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Scanner pour vérifier', width - 43, 182, { align: 'center' });

  const safeFilename = `Certificat_${certificate.childName
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')}_${certificate.certificateNumber}.pdf`;
  doc.save(safeFilename);
}
