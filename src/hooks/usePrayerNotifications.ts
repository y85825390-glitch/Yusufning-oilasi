import { useCallback, useEffect, useRef, useState } from 'react';
import { formatTimeHHMM, getTodayDateKey } from '../lib/prayers';
import type { PrayerTimeEntry } from '../types';

export interface PrayerAlertBanner {
  id: string;
  title: string;
  body: string;
  time: string;
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);

      gain.gain.setValueAtTime(0.001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.18 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.7);
    });
  } catch {
    // Ignore audio context block before user gesture
  }
}

async function dispatchSystemNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      if (registration && 'showNotification' in registration) {
        await registration.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `yusuf-prayer-${Date.now()}`,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
    });
  } catch {
    // Fallback silently if environment blocks Notification constructor
  }
}

export function usePrayerNotifications(
  entries: PrayerTimeEntry[],
  enabled: boolean,
  soundEnabled: boolean
) {
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );
  const [activeAlert, setActiveAlert] = useState<PrayerAlertBanner | null>(null);
  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'denied';
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    return result;
  }, []);

  const triggerPrayerAlert = useCallback(
    async (title: string, body: string, time: string) => {
      setActiveAlert({
        id: `${Date.now()}`,
        title,
        body,
        time,
      });
      if (soundRef.current) {
        playGentleChime();
      }
      await dispatchSystemNotification(title, body);
    },
    []
  );

  const sendTestNotification = useCallback(async () => {
    let currentPerm = permission;
    if (currentPerm === 'default') {
      currentPerm = await requestPermission();
    }
    const nowTime = formatTimeHHMM(new Date());
    await triggerPrayerAlert(
      'Yusufning Oilasi · Sinov xabari',
      `Namoz vaqti kirganda xuddi shunday bildirishnoma keladi (${nowTime}).`,
      nowTime
    );
  }, [permission, requestPermission, triggerPrayerAlert]);

  useEffect(() => {
    if (!enabled || entries.length === 0) return;

    const checkSchedule = () => {
      const now = new Date();
      const todayKey = getTodayDateKey(now);
      const currentHHMM = formatTimeHHMM(now);

      for (const entry of entries) {
        if (entry.timeFormatted === currentHHMM) {
          const storageKey = `yusuf_notified_${todayKey}_${entry.key}`;
          if (!localStorage.getItem(storageKey)) {
            localStorage.setItem(storageKey, '1');
            void triggerPrayerAlert(
              `${entry.label} namozi vaqti kirdi (${entry.timeFormatted})`,
              `Shaxsiy kabinetga kirib ${entry.label} namozini belgilang va +${entry.points} ball oling.`,
              entry.timeFormatted
            );
          }
        }
      }
    };

    checkSchedule();
    const timer = window.setInterval(checkSchedule, 15000);
    return () => window.clearInterval(timer);
  }, [enabled, entries, triggerPrayerAlert]);

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
  }, []);

  return {
    permission,
    supported: typeof window !== 'undefined' && 'Notification' in window,
    activeAlert,
    requestPermission,
    sendTestNotification,
    dismissAlert,
  };
}
