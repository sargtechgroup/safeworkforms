import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import { getOfflineQueue, syncOfflineQueue } from '../utils/offlineStore';

export default function OfflineSyncBanner() {
  const { token } = useAuth();
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [queueCount, setQueueCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncedMsg, setSyncedMsg] = useState('');

  const refreshQueue = async () => {
    const items = await getOfflineQueue();
    setQueueCount(items.length);
  };

  const handleSync = async () => {
    if (!token || !navigator.onLine) return;
    setSyncing(true);
    try {
      const { synced, remaining } = await syncOfflineQueue(token);
      setQueueCount(remaining);
      if (synced > 0) {
        setSyncedMsg(`Synced ${synced} offline ${synced === 1 ? 'submission' : 'submissions'} to server.`);
        setTimeout(() => setSyncedMsg(''), 4000);
      }
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    refreshQueue();
    const onOnline = () => {
      setIsOnline(true);
      handleSync();
    };
    const onOffline = () => setIsOnline(false);
    const onQueueChange = () => refreshQueue();

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('safetydocs-offline-queue-changed', onQueueChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('safetydocs-offline-queue-changed', onQueueChange);
    };
  }, [token]);

  if (isOnline && queueCount === 0 && !syncedMsg) return null;

  return (
    <div
      className={`px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 border-b ${
        !isOnline
          ? 'bg-amber-900 text-amber-50 border-amber-800'
          : syncedMsg
            ? 'bg-emerald-600 text-white border-emerald-700'
            : 'bg-blue-600 text-white border-blue-700'
      }`}
    >
      <div className="flex items-center gap-2">
        {!isOnline ? (
          <>
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Offline Field Mode — Cached forms &amp; JSAs remain available. Submissions will queue locally and auto-sync when signal returns.
            </span>
          </>
        ) : syncedMsg ? (
          <>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncedMsg}</span>
          </>
        ) : (
          <>
            <RefreshCw className={`w-4 h-4 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
            <span>
              {queueCount} offline {queueCount === 1 ? 'item' : 'items'} ready to sync.
            </span>
          </>
        )}
      </div>

      {isOnline && queueCount > 0 && (
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="px-2.5 py-1 bg-white text-blue-700 font-bold rounded text-[11px] hover:bg-blue-50 cursor-pointer disabled:opacity-50"
        >
          {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      )}
    </div>
  );
}
