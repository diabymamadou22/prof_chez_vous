import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { Award, CheckCircle2, Download, Search, ShieldAlert } from 'lucide-react';
import { subscribeCertificateByNumber } from '../services/firestoreApi';
import { useAppStore } from '../store/useAppStore';
import type { CertificateRecord } from '../types/domain';
import { generateCertificatePdf } from '../utils/pdfCertificate';
import { MotionPage, MotionSuccessBadge } from '../components/ui/MotionPrimitives';

export function VerifyCertificatePage() {
  const { numero } = useParams<{ numero: string }>();
  const navigate = useNavigate();

  const localCerts = useAppStore((s) => s.certificates);
  const settings = useAppStore((s) => s.settings);

  const [queryNum, setQueryNum] = useState(numero || '');
  const [loading, setLoading] = useState(false);
  const [cert, setCert] = useState<CertificateRecord | null>(null);
  const [qrImage, setQrImage] = useState<string>('');

  useEffect(() => {
    const targetNum = (numero || '').trim();
    if (!targetNum) {
      setCert(null);
      setLoading(false);
      return;
    }
    setQueryNum(targetNum);

    const localFound = localCerts.find(
      (c) => c.certificateNumber.toUpperCase() === targetNum.toUpperCase()
    );
    if (localFound) {
      setCert(localFound);
      setLoading(false);
    } else {
      setLoading(true);
    }

    let active = true;
    const unsub = subscribeCertificateByNumber(
      targetNum,
      (remote) => {
        if (!active) return;
        if (remote) {
          setCert(remote);
          setLoading(false);
          return;
        }
        if (localFound) {
          setCert(localFound);
          setLoading(false);
          return;
        }
        void fetch(`/api/public/certificates/${encodeURIComponent(targetNum)}`)
          .then((res) => (res.ok ? res.json() : null))
          .then((payload: { certificate?: CertificateRecord } | null) => {
            if (!active) return;
            setCert(payload?.certificate ?? null);
            setLoading(false);
          })
          .catch(() => {
            if (!active) return;
            setCert(null);
            setLoading(false);
          });
      },
      () => {
        if (!active) return;
        if (!localFound) setCert(null);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      unsub();
    };
  }, [numero, localCerts]);

  useEffect(() => {
    if (!cert) {
      setQrImage('');
      return;
    }
    const url = `${window.location.origin}/verifier/${encodeURIComponent(cert.certificateNumber)}`;
    QRCode.toDataURL(url, {
      width: 220,
      margin: 1,
      color: { dark: '#1E3A8A', light: '#FFFFFF' },
    })
      .then(setQrImage)
      .catch(() => setQrImage(''));
  }, [cert]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryNum.trim()) return;
    navigate(`/verifier/${encodeURIComponent(queryNum.trim())}`);
  };

  return (
    <MotionPage className="max-w-3xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
      <div className="text-center mb-3.5">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A]">
          Vérification officielle de certificat
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-slate-600">
          Saisissez le numéro unique figurant sur le certificat ou scannez son QR code.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 mb-4">
        <label htmlFor="cert-search" className="sr-only">
          Numéro de certificat
        </label>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            id="cert-search"
            type="text"
            value={queryNum}
            onChange={(e) => setQueryNum(e.target.value)}
            placeholder="Ex : SCV-2026-KOFI01"
            className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm font-mono focus:border-[#1E3A8A] focus:outline-none min-h-[42px]"
          />
        </div>
        <button
          type="submit"
          className="btn-pro rounded-xl bg-[#1E3A8A] hover:bg-blue-900 px-5 py-2 text-sm font-semibold text-white min-h-[42px]"
        >
          Vérifier
        </button>
      </form>

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
          Vérification en cours...
        </div>
      ) : cert && cert.valid ? (
        <div className="rounded-3xl border border-emerald-200 bg-white p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <MotionSuccessBadge>
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </MotionSuccessBadge>
              <div>
                <p className="text-xs font-semibold text-emerald-700">CERTIFICAT AUTHENTIQUE ET VALIDE</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {cert.certificateNumber}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void generateCertificatePdf(cert, settings.siteName, settings.directorName)}
              className="btn-pro inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] hover:bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white min-h-[44px]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Télécharger le PDF</span>
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
            <dl className="sm:col-span-8 space-y-3 text-sm">
              <div>
                <dt className="text-slate-500">Élève certifié</dt>
                <dd className="font-display text-xl font-bold text-[#1E3A8A]">{cert.childName}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Formation suivie à domicile</dt>
                <dd className="font-semibold text-slate-900">{cert.courseTitle}</dd>
              </div>
              <div className="grid grid-cols-2 gap-4 pt-2">
                <div>
                  <dt className="text-slate-500">Formateur référent</dt>
                  <dd className="font-medium text-slate-800">{cert.trainerName}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Date d’obtention</dt>
                  <dd className="font-medium text-slate-800">{cert.issuedAtLabel}</dd>
                </div>
              </div>
            </dl>

            <div className="sm:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-slate-200 p-4 bg-slate-50/50">
              {qrImage ? (
                <img
                  src={qrImage}
                  alt={`QR code de vérification ${cert.certificateNumber}`}
                  className="w-32 h-32"
                />
              ) : (
                <Award className="w-12 h-12 text-[#1E3A8A]" aria-hidden="true" />
              )}
              <p className="mt-2 text-[11px] text-slate-500 text-center">
                Lien public vérifié par {settings.siteName}
              </p>
            </div>
          </div>
        </div>
      ) : !numero ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center space-y-2">
          <Award className="w-10 h-10 text-[#1E3A8A] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
            Entrez un numéro de certificat pour vérifier son authenticité
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            Exemple : <span className="font-mono font-semibold text-[#1E3A8A]">SCV-2026-KOFI01</span>
          </p>
        </div>
      ) : (
        <div className="rounded-3xl border border-red-200 bg-white p-5 text-center">
          <ShieldAlert className="w-10 h-10 text-red-600 mx-auto mb-3" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Aucun certificat trouvé pour « {numero} »
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Vérifiez l’orthographe exacte du numéro (exemple : SCV-2026-KOFI01).
          </p>
        </div>
      )}
    </MotionPage>
  );
}
