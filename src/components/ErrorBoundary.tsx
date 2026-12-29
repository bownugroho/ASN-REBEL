import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi gangguan pada aplikasi.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      const detail = this.state.message.slice(0, 180);
      return (
        <div className="min-h-screen w-full bg-[#0b1018] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-slate-900 border border-white/10 rounded-xl p-6 text-center space-y-4">
            <h1 className="font-display text-3xl font-bold tracking-wide text-amber-400">
              Koneksi Terganggu
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Aplikasi mengalami kesalahan tak terduga. Muat ulang halaman untuk kembali masuk ke Kota Indramayu.
            </p>
            {detail && (
              <div className="text-[11px] font-mono text-slate-400 bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 break-words text-left">
                {detail}
              </div>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
