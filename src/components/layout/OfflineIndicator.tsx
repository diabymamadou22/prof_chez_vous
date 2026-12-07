import { RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useAppStore } from '../../store/useAppStore';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const pendingSyncCount = useAppStore((s) => s.pendingSyncCount);
  const syncOfflineQueue = useAppStore((s) => s.syncOfflineQueue);

  if (isOnline && pendingSyncCount === 0) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] left-3 md:bottom-4 md:left-4 z-40 max-w-[calc(100vw-10rem)] sm:max-w-md flex items-center gap-2 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-medium text-white shadow-lg"
      >
        <WifiOff className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
        <span className="truncate sm:whitespace-normal">
          Hors ligne
          {pendingSyncCount > 0 ? ` · ${pendingSyncCount} en attente` : ' · Catalogue actif'}
        </span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] left-3 md:bottom-4 md:left-4 z-40 max-w-[calc(100vw-10rem)] sm:max-w-md flex flex-wrap items-center gap-2 rounded-xl bg-[#1E3A8A] px-3 py-2 text-xs font-medium text-white shadow-lg"
    >
      <span className="tabular-nums">{pendingSyncCount} en attente</span>
      <button
        type="button"
        onClick={() => void syncOfflineQueue()}
        className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] hover:bg-orange-600 px-2.5 py-1 text-xs font-semibold text-white transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Synchroniser</span>
      </button>
    </div>
  );
}
