import React, { useEffect, useState, useRef } from 'react';
import { useAuth } from '../context/useAuth';
import { Clock } from 'lucide-react';

const IDLE_LIMIT_MS = 30 * 60 * 1000; // 30 minutes (SOC 2 CC6.6)
const WARNING_MS = 60 * 1000; // 60-second warning before auto-logout

export default function IdleSessionGuard() {
  const { user, logout } = useAuth();
  const [secondsLeft, setSecondsLeft] = useState(null);
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    if (!user) return;
    lastActivityRef.current = Date.now();

    const resetTimer = () => {
      lastActivityRef.current = Date.now();
      setSecondsLeft(null);
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = IDLE_LIMIT_MS - elapsed;
      if (remaining <= 0) {
        clearInterval(interval);
        logout();
      } else if (remaining <= WARNING_MS) {
        setSecondsLeft(Math.ceil(remaining / 1000));
      } else {
        setSecondsLeft(null);
      }
    }, 1000);

    return () => {
      clearInterval(interval);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, logout]);

  if (!user || secondsLeft === null) return null;

  return (
    <div className="fixed bottom-16 md:bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-3 text-xs">
      <Clock className="w-4 h-4 text-amber-400 shrink-0" />
      <span>
        Session idle timeout in <strong className="text-amber-400">{secondsLeft}s</strong> (SOC 2 security policy).
      </span>
      <button
        type="button"
        onClick={() => {
          lastActivityRef.current = Date.now();
          setSecondsLeft(null);
        }}
        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded cursor-pointer"
      >
        Stay Signed In
      </button>
    </div>
  );
}
