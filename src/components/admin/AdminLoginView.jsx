import React, { useState, useEffect } from 'react';
import { ArrowLeft, Lock, Loader2 } from 'lucide-react';
import { authApi } from '../../services/apiClient';

export default function AdminLoginView({ onLeaveAdmin, onLoginSuccess }) {
  const [loginAccount, setLoginAccount] = useState('admin');
  const [loginPanelists, setLoginPanelists] = useState([]);
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  useEffect(() => {
    let active = true;
    authApi
      .listPublicPanelists()
      .then((json) => {
        if (active && Array.isArray(json?.data)) {
          setLoginPanelists(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passwordInput) {
      setLoginError('Kata sandi wajib diisi.');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');
    try {
      const accountType = loginAccount === 'admin' ? 'admin' : 'panelist';
      const json = await authApi.login({
        accountType,
        username: loginAccount,
        password: passwordInput,
      });
      setPasswordInput('');
      onLoginSuccess({
        role: json.role || accountType,
        username: json.username || loginAccount,
        displayName: json.displayName || (accountType === 'admin' ? 'Admin Utama' : loginAccount),
      });
    } catch (err) {
      setLoginError(err?.message || 'Kata sandi salah. Silakan coba kembali.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF5] flex flex-col items-center justify-center p-4 selection:bg-[#FFD60A] selection:text-[#111827]">
      <div className="bg-white border-[3px] border-[#111827] w-full max-w-sm rounded-3xl shadow-[8px_8px_0px_#111827] p-6 sm:p-8 space-y-5 text-[#111827] relative">
        <button
          type="button"
          onClick={onLeaveAdmin}
          className="absolute top-3 left-3 inline-flex items-center gap-1 min-h-[44px] px-2 text-xs font-extrabold text-gray-600 hover:text-[#1D4ED8] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali</span>
        </button>

        <div className="text-center space-y-2 pt-8">
          <div className="w-12 h-12 bg-[#FFD60A] text-[#111827] border-2 border-[#111827] rounded-2xl mx-auto flex items-center justify-center shadow-[3px_3px_0px_#111827]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-black font-heading text-[#111827]">
            {loginAccount === 'admin' ? 'Akses Admin BUKTY' : 'Login Panelis Wawancara'}
          </h1>
          <p className="text-xs font-bold text-gray-600">Panel Seleksi Bantuan UKT Yatim 2026</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-login-account" className="form-label text-xs">
              Pilih Akun
            </label>
            <select
              id="admin-login-account"
              value={loginAccount}
              onChange={(e) => {
                setLoginAccount(e.target.value);
                setLoginError('');
              }}
              className="form-input text-xs font-black bg-[#EFF6FF] cursor-pointer"
            >
              <option value="admin">Admin Utama (Akses Penuh)</option>
              {loginPanelists.length > 0 && (
                <optgroup label={`Akun Panelis Wawancara (${loginPanelists.length} Panelis)`}>
                  {loginPanelists.map((p) => (
                    <option key={p.username} value={p.username}>
                      {p.display_name} ({p.username})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label htmlFor="admin-login-password" className="form-label text-xs">
              {loginAccount === 'admin' ? 'Kata Sandi Admin' : 'Kata Sandi Panelis'}
            </label>
            <input
              id="admin-login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi..."
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="form-input text-xs font-bold"
              autoFocus
            />
          </div>

          {loginError && (
            <div role="alert" className="p-2.5 bg-red-50 border-2 border-red-600 rounded-xl text-xs font-bold text-red-700 text-center">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoggingIn}
            className="btn-primary w-full min-h-[44px] py-2.5 text-xs disabled:opacity-65"
          >
            {isLoggingIn ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memverifikasi...</span>
              </>
            ) : (
              <span>{loginAccount === 'admin' ? 'Masuk Dashboard Admin' : 'Masuk Panel Wawancara'}</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
