import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check, ShieldCheck, Copy, Download, Bell, BellRing } from 'lucide-react';
import NotificationBell from './NotificationBell';

export default function TopHeader({ activeDivision, setActiveDivision, divisions = [], user }) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // PWA Install Prompt state
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(
    () => window.matchMedia?.('(display-mode: standalone)')?.matches || false
  );

  // Browser Notifications state
  const [notifPermission, setNotifPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const seenRequestIdsRef = useRef(new Set());

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const showAppNotification = async (title, body, url = '/') => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, {
          body,
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          data: { url }
        });
        return;
      }
    } catch (e) {}
    try {
      new Notification(title, { body, icon: '/icon-192.png' });
    } catch (e) {}
  };

  // Poll for new pending signature requests when notifications are enabled
  useEffect(() => {
    if (!user || notifPermission !== 'granted') return;
    const token = localStorage.getItem('safetydocs_token');
    if (!token) return;

    const checkPending = async (notifyNew = true) => {
      try {
        const res = await fetch('/api/forms/pending-signatures', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const list = await res.json();
        if (!Array.isArray(list)) return;

        list.forEach((reqItem) => {
          if (!seenRequestIdsRef.current.has(reqItem.request_id)) {
            seenRequestIdsRef.current.add(reqItem.request_id);
            if (notifyNew) {
              showAppNotification(
                `Signature Requested: ${reqItem.form_title}`,
                `Job #${reqItem.job_number || 'General'} — Requested by ${reqItem.requested_by_first} ${reqItem.requested_by_last}`,
                reqItem.remote_token ? `/sign-remote/${reqItem.remote_token}` : '/'
              );
            }
          }
        });
      } catch (e) {}
    };

    checkPending(false); // Seed initial IDs silently
    const interval = setInterval(() => checkPending(true), 60000);
    return () => clearInterval(interval);
  }, [user, notifPermission]);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof Notification === 'undefined') {
      alert('Browser notifications are not supported on this device.');
      return;
    }
    if (notifPermission === 'granted') {
      await showAppNotification(
        'Safety Site Docs Alerts Active',
        'You will receive notifications for new signature requests and safety updates.'
      );
      return;
    }
    const result = await Notification.requestPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      await showAppNotification(
        'Safety Site Docs Notifications Enabled',
        'You will now receive alerts for pending signatures and site safety updates.'
      );
    }
  };

  const companyUuid = user?.companyUuid || 'e6365603-dd97-49d5-afbe-7df91db57573';
  const companyName = user?.companyName || 'Maxxna Energy Services';

  const handleCopyUuid = () => {
    navigator.clipboard.writeText(companyUuid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="h-11 bg-orange-500 text-slate-950 flex items-center justify-between px-3 sm:px-6 relative z-50 select-none shadow-xs gap-2">
      {/* Brand Name on Orange Bar + Company UUID Badge */}
      <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
        <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          <ShieldCheck className="w-5 h-5 text-slate-950 fill-slate-950/20" />
          <span className="text-xs sm:text-sm font-extrabold tracking-wide text-slate-950 whitespace-nowrap">
            Safety Site Docs
          </span>
        </div>

        {/* Company UUID Pill Badge */}
        {user && (
          <div
            onClick={handleCopyUuid}
            className="hidden sm:flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-orange-600/35 hover:bg-orange-600/50 transition cursor-pointer text-[11px] font-mono border border-orange-700/20 text-slate-950"
            title="Click to copy Company UUID"
          >
            <span className="font-sans font-bold opacity-80">{companyName}</span>
            <span className="opacity-40">•</span>
            <span className="font-bold select-all tracking-tight">{companyUuid}</span>
            {copied ? (
              <span className="text-[10px] font-sans font-bold bg-slate-950 text-white px-1.5 py-0.2 rounded">
                Copied!
              </span>
            ) : (
              <Copy className="w-3 h-3 text-slate-950 opacity-70" />
            )}
          </div>
        )}
      </div>

      {/* Right Side: Install PWA, Notifications & Division Selector */}
      <div className="flex items-center space-x-2">
        <NotificationBell />
        {installPrompt && !isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex items-center space-x-1 px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 text-white text-[11px] font-bold transition cursor-pointer shadow-xs"
            title="Download & Install Safety Site Docs App"
          >
            <Download className="w-3.5 h-3.5 text-orange-400" />
            <span className="hidden sm:inline">Install App</span>
          </button>
        )}

        {notifPermission !== 'unsupported' && (
          <button
            type="button"
            onClick={handleEnableNotifications}
            className={`flex items-center space-x-1 px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
              notifPermission === 'granted'
                ? 'bg-orange-600/25 hover:bg-orange-600/40 text-slate-950'
                : 'bg-white/90 hover:bg-white text-slate-900 shadow-2xs'
            }`}
            title={
              notifPermission === 'granted'
                ? 'Notifications Enabled (Click to test alert)'
                : notifPermission === 'denied'
                ? 'Notifications blocked in browser settings'
                : 'Enable Safety Notifications'
            }
          >
            {notifPermission === 'granted' ? (
              <BellRing className="w-3.5 h-3.5 text-slate-950" />
            ) : (
              <Bell className="w-3.5 h-3.5 text-orange-600" />
            )}
            <span className="hidden md:inline">
              {notifPermission === 'granted' ? 'Alerts On' : notifPermission === 'denied' ? 'Blocked' : 'Enable Alerts'}
            </span>
          </button>
        )}

        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center space-x-1 px-2.5 sm:px-3 py-1 rounded bg-orange-600/25 hover:bg-orange-600/40 transition text-xs font-bold text-slate-950 cursor-pointer"
          >
            <span className="truncate max-w-[105px] sm:max-w-[220px]">
              {activeDivision ? activeDivision.name : 'All Divisions'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-900 shrink-0" />
          </button>

        {dropdownOpen && (
          <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-slate-200 text-slate-800 rounded-lg shadow-xl py-1 z-50 max-h-72 overflow-y-auto">
            <div className="px-3 py-1.5 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-100">
              Filter by Trade Division
            </div>

            <button
              onClick={() => {
                setActiveDivision(null);
                setDropdownOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition cursor-pointer ${
                !activeDivision ? 'bg-orange-50 text-orange-700 font-bold' : 'text-slate-700'
              }`}
            >
              <span>All Divisions</span>
              {!activeDivision && <Check className="w-3.5 h-3.5 text-orange-600" />}
            </button>

            {divisions.map((d) => (
              <button
                key={d.id}
                onClick={() => {
                  setActiveDivision(d);
                  setDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition cursor-pointer ${
                  activeDivision?.id === d.id ? 'bg-orange-50 text-orange-700 font-bold' : 'text-slate-700'
                }`}
              >
                <span className="truncate">{d.name}</span>
                {activeDivision?.id === d.id && <Check className="w-3.5 h-3.5 text-orange-600 shrink-0" />}
              </button>
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
