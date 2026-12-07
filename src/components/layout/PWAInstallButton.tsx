import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { MotionModal } from '../ui/MotionPrimitives';

export function PWAInstallButton({
  variant = 'subtle',
}: {
  variant?: 'subtle' | 'footer' | 'compact';
}) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'footer'
            ? 'inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px]'
            : variant === 'compact'
              ? 'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors whitespace-nowrap min-h-[38px] active:scale-95'
              : 'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[44px]'
        }
      >
        <Download className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
        <span>{variant === 'compact' ? 'Installer' : 'Installer l’application'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'footer'
              ? 'inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap min-h-[44px]'
              : variant === 'compact'
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors whitespace-nowrap min-h-[38px] active:scale-95'
                : 'inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[44px]'
          }
        >
          <Smartphone className="w-3.5 h-3.5 text-orange-500 shrink-0" aria-hidden="true" />
          <span>{variant === 'compact' ? 'App iOS' : 'Installer sur iPhone'}</span>
        </button>

        <MotionModal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          labelledBy="ios-install-title"
          maxWidthClass="max-w-sm"
        >
          <div className="text-slate-900">
            <h3 id="ios-install-title" className="font-display text-lg font-bold text-[#1E3A8A]">
              Installer sur iPhone / iPad
            </h3>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              1. Appuyez sur le bouton <strong>Partager</strong> dans la barre Safari.
              <br />
              2. Faites défiler et touchez <strong>Sur l’écran d’accueil</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="btn-pro mt-5 w-full rounded-xl bg-[#1E3A8A] py-2.5 text-sm font-semibold text-white hover:bg-blue-900 transition-colors min-h-[44px]"
            >
              Compris
            </button>
          </div>
        </MotionModal>
      </>
    );
  }

  return null;
}
