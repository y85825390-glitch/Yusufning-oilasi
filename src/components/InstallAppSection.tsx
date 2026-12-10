import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface InstallAppProps {
  variant?: 'hero' | 'compact';
}

export const InstallAppAction: React.FC<InstallAppProps> = ({
  variant = 'hero',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isInIframe,
    installing,
    install,
    markInstalled,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Remove the download/install button completely for the user who installed the app
  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  if (variant === 'compact') {
    return (
      <>
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={installing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#043931] text-white text-sm font-medium hover:bg-[#064e43] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <Download className="w-4 h-4" />
          {installing ? "O'rnatilmoqda..." : "Ilovani yuklab olish"}
        </button>
        {showGuideModal && (
          <InstallGuideModal
            isIOS={isIOS}
            isInIframe={isInIframe}
            onConfirmInstalled={() => {
              markInstalled();
              setShowGuideModal(false);
            }}
            onClose={() => setShowGuideModal(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Yusufning Oilasi ilova belgisi"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl border border-slate-200 object-cover shrink-0 bg-[#043931]"
            />
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-slate-900 truncate">
                Yusufning Oilasi Ilovasi
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Telefon va noutbukka to'g'ridan-to'g'ri o'rnatish
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Android · iOS · Windows · macOS
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#043931] text-white text-sm font-semibold hover:bg-[#064e43] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer min-h-[48px]"
            >
              <Download className="w-4 h-4" />
              {installing ? "O'rnatilmoqda..." : "Ilovani yuklab olish"}
            </button>
          </div>
        </div>
      </div>

      {showGuideModal && (
        <InstallGuideModal
          isIOS={isIOS}
          isInIframe={isInIframe}
          onConfirmInstalled={() => {
            markInstalled();
            setShowGuideModal(false);
          }}
          onClose={() => setShowGuideModal(false)}
        />
      )}
    </>
  );
};

interface InstallGuideModalProps {
  isIOS: boolean;
  isInIframe: boolean;
  onConfirmInstalled: () => void;
  onClose: () => void;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  isIOS,
  isInIframe,
  onConfirmInstalled,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="w-full sm:max-w-md bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="Yusufning Oilasi"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl border border-slate-200 object-cover bg-[#043931]"
            />
            <div>
              <h3
                id="install-modal-title"
                className="text-base font-bold text-slate-900"
              >
                Yusufning Oilasi — O'rnatish
              </h3>
              <p className="text-xs text-slate-500">
                Play Market kabi asosiy ekranga qo'shish
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isInIframe && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
            <p className="font-medium mb-2">
              To'g'ridan-to'g'ri o'rnatish uchun brauzerning alohida oynasida oching:
            </p>
            <a
              href={typeof window !== 'undefined' ? window.location.href : '/'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#043931] text-white text-xs font-semibold hover:bg-[#064e43] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Brauzerda ochish va o'rnatish
            </a>
          </div>
        )}

        {isIOS ? (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Share className="w-5 h-5 text-[#043931] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">
                  1-qadam: Ulashish (Share) tugmasi
                </p>
                <p className="text-slate-600 mt-0.5">
                  Safari pastki panelidagi <strong>Ulashish</strong> belgisini bosing.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Smartphone className="w-5 h-5 text-[#043931] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">
                  2-qadam: Asosiy ekranga qo'shish
                </p>
                <p className="text-slate-600 mt-0.5">
                  Ro'yxatdan <strong>Add to Home Screen</strong> (Asosiy ekranga qo'shish) tugmasini bosing.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-slate-700">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Smartphone className="w-5 h-5 text-[#043931] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">
                  Android telefonda o'rnatish
                </p>
                <p className="text-slate-600 mt-0.5">
                  Chrome menyusidan (⋮) <strong>"Ilovani o'rnatish"</strong> (Install app) tugmasini bosing — ilova telefoningizga mustaqil dastur sifatida o'rnatiladi.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <Laptop className="w-5 h-5 text-[#043931] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">
                  Noutbukda (Windows / macOS) o'rnatish
                </p>
                <p className="text-slate-600 mt-0.5">
                  Brauzer manzil qatorining o'ng tomonidagi <strong>O'rnatish (Install)</strong> belgisini bosing.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onConfirmInstalled}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#043931] text-white text-xs sm:text-sm font-semibold hover:bg-[#064e43] transition-colors cursor-pointer min-h-[44px]"
          >
            <CheckCircle2 className="w-4 h-4" />
            O'rnatib bo'ldim
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-3 rounded-xl bg-slate-100 text-slate-900 text-xs sm:text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer min-h-[44px]"
          >
            Keyinroq
          </button>
        </div>
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Oflayn rejim — keshlangan ma'lumotlar ko'rsatilmoqda</span>
    </div>
  );
};
