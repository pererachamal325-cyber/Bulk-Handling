import React from 'react';
import { Boxes, Clock, LogOut, Moon, ShieldAlert, Sun } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AccessRequest } from '../types';

interface LoginScreenProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  firebaseUser: User | null;
  accessRequest: AccessRequest | null;
  authLoading: boolean;
  authError: string | null;
  onGoogleSignIn: () => void;
  onRequestAccess: () => void;
  onSignOut: () => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  firebaseUser,
  accessRequest,
  authLoading,
  authError,
  onGoogleSignIn,
  onRequestAccess,
  onSignOut,
}) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 transition-colors">
      <div className="fixed top-4 right-4">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle color theme"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>
      </div>

      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5 animate-pop">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Bulk Handling
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live Synced Warehouse Inventory
            </p>
          </div>
        </div>

        {!firebaseUser ? (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in with your Google account to sync live stock, inbound putaways, and outbound picks across all devices.
            </p>

            {authError && (
              <div className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2.5">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2.5"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{authLoading ? 'Signing in...' : 'Continue with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {firebaseUser.displayName || 'Signed-in User'}
              </div>
              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 break-all">
                {firebaseUser.email}
              </div>
            </div>

            {accessRequest?.status === 'pending' ? (
              <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Waiting for Admin Approval</span>
                </div>
                <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                  Your access request has been sent. This screen will unlock automatically once approved by an Admin.
                </p>
              </div>
            ) : accessRequest?.status === 'rejected' ? (
              <div className="p-3.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-400">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Access Request Declined</span>
                </div>
                <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">
                  Contact your warehouse administrator to grant access for this Google account.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  This account is not authorized yet. Request warehouse access from the Admin to start syncing.
                </p>
                <button
                  type="button"
                  onClick={onRequestAccess}
                  className="w-full min-h-[42px] py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition-colors"
                >
                  Request Warehouse Access
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[40px] py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-rose-500 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Switch Google Account</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
