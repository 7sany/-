import { useState } from 'react';
import { MonitorDown, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'panel';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'header'
      ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/20 sm:text-sm'
      : 'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <MonitorDown className="h-4 w-4 shrink-0" />
        <span>{isIOS ? 'تثبيت على الهاتف' : 'تثبيت كبرنامج'}</span>
      </button>

      {showGuide ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-right text-slate-900 shadow-xl dark:border-slate-700 dark:bg-[#101c30] dark:text-slate-100">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h3 id="pwa-guide-title" className="font-display text-lg font-bold text-[#082653] dark:text-white">
                {isIOS ? 'تثبيت التطبيق على iPhone / iPad' : 'تثبيت التطبيق على سطح المكتب'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="list-inside list-decimal space-y-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
                <li>افتح رابط التطبيق في متصفح <strong>Safari</strong>.</li>
                <li>اضغط زر <strong>المشاركة (Share)</strong> بأسفل الشاشة.</li>
                <li>اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                <p>
                  افتح رابط التطبيق مباشرة في متصفح <strong>Google Chrome</strong> أو <strong>Microsoft Edge</strong> (خارج نافذة المعاينة)، ثم:
                </p>
                <ol className="list-inside list-decimal space-y-1.5">
                  <li>
                    من شريط العنوان بالأعلى، اضغط أيقونة <strong>التثبيت</strong> أو القائمة <strong>⋮</strong>.
                  </li>
                  <li>
                    في <strong>Chrome</strong>: اختر <strong>إرسال وحفظ ومشاركة ← تثبيت الصفحة كتطبيق</strong>.
                  </li>
                  <li>
                    في <strong>Edge</strong>: اختر <strong>التطبيقات ← تثبيت هذا الموقع كتطبيق</strong>.
                  </li>
                </ol>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  راح ينزل البرنامج كأيقونة مباشرة على سطح المكتب وتشتغل بنافذة مستقلة بدون شريط المتصفح وبنفس المزامنة المباشرة.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="brand-primary-bg mt-5 w-full cursor-pointer rounded-xl py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              فهمت
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
