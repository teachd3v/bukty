import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { captureException } from '../../services/monitoring';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    captureException(error, { componentStack: errorInfo?.componentStack });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FFFDF5] text-[#111827] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border-[3px] border-[#111827] rounded-3xl p-6 sm:p-8 shadow-[6px_6px_0px_#111827] text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#DC2626] border-2 border-[#111827] flex items-center justify-center mx-auto shadow-[2px_2px_0px_#111827]">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg sm:text-xl font-black font-heading">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-xs sm:text-sm text-gray-600 font-semibold leading-relaxed">
              Maaf, halaman mengalami kendala teknis tak terduga. Data draft formulir Anda tetap aman tersimpan di browser.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-primary w-full py-3 text-xs sm:text-sm"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
