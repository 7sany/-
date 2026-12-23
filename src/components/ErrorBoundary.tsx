import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { getStoredLanguage } from '../lib/i18n';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  errorDetail: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorDetail: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    const en = getStoredLanguage() === 'en';
    let message = en
      ? 'An unexpected error occurred while rendering the app.'
      : 'حدث خطأ غير متوقع أثناء تشغيل الواجهة.';
    if (error.message.includes('Quota exceeded')) {
      message = en
        ? 'Daily free database quota reached. It resets automatically tomorrow.'
        : 'تم الوصول للحد اليومي المجاني لقاعدة البيانات. يُعاد التفعيل تلقائياً غداً.';
    } else if (
      error.message.includes('permission-denied') ||
      error.message.includes('Missing or insufficient permissions')
    ) {
      message = en
        ? 'A data permission conflict occurred. Please reload the page.'
        : 'حدث تعارض في صلاحيات الوصول للبيانات. يرجى إعادة تحميل الصفحة.';
    }
    return {
      hasError: true,
      errorMessage: message,
      errorDetail: `${error.name || 'Error'}: ${String(error.message || '').slice(0, 180)}`,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  handleClearAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister().catch(() => {})));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k).catch(() => {})));
      }
    } catch {
      // ignore cleanup failures
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      const en = getStoredLanguage() === 'en';
      return (
        <div
          dir={en ? 'ltr' : 'rtl'}
          className="flex min-h-screen items-center justify-center bg-[#f4f7fb] p-6 text-[#15243a] dark:bg-[#09111f] dark:text-slate-100"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-[#101c30]">
            <h1 className="font-display mb-3 text-xl font-bold text-[#082653] dark:text-white">
              {en ? 'Unable to load app right now' : 'تعذّر عرض التطبيق مؤقتاً'}
            </h1>
            <p className="mb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {this.state.errorMessage}
            </p>
            {this.state.errorDetail ? (
              <p
                dir="ltr"
                className="mb-6 break-words rounded-lg bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              >
                {this.state.errorDetail}
              </p>
            ) : null}
            <button
              type="button"
              onClick={this.handleClearAndReload}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#082653] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" />
              {en ? 'Clear Cache & Reload' : 'تنظيف الكاش وإعادة التشغيل'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
