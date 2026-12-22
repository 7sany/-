import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let message = 'حدث خطأ غير متوقع أثناء تشغيل الواجهة.';
    if (error.message.includes('Quota exceeded')) {
      message = 'تم الوصول للحد اليومي المجاني لقاعدة البيانات. يُعاد التفعيل تلقائياً غداً.';
    } else if (error.message.includes('permission-denied') || error.message.includes('Missing or insufficient permissions')) {
      message = 'حدث تعارض في صلاحيات الوصول للبيانات. يرجى إعادة تحميل الصفحة.';
    }
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen items-center justify-center bg-[#f4f7fb] p-6 text-[#15243a] dark:bg-[#09111f] dark:text-slate-100"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-[#101c30]">
            <h1 className="font-display mb-3 text-xl font-bold text-[#082653] dark:text-white">
              تعذّر عرض التطبيق مؤقتاً
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#082653] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <RefreshCw className="h-4 w-4" />
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
