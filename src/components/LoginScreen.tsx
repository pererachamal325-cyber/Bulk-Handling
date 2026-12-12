import React, { useState } from 'react';
import { Boxes, Moon, Sun } from 'lucide-react';
import type { Role } from '../types';

interface LoginScreenProps {
  hasAdminAccount: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLoginSubmit: (role: Role, username: string, password: string) => boolean;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  hasAdminAccount,
  theme,
  onToggleTheme,
  onLoginSubmit,
}) => {
  const [role, setRole] = useState<Role>('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  const needsPassword = role === 'user' || hasAdminAccount;

  const handleRoleChange = (nextRole: Role) => {
    setRole(nextRole);
    setUsername('');
    setPassword('');
    setError(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onLoginSubmit(role, username.trim(), password.trim());
    if (!ok) {
      setError(true);
    }
  };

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
              Warehouse Inventory &amp; FEFO Operations
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleRoleChange('admin')}
            className={`min-h-[38px] py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              role === 'admin'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            Admin
          </button>
          <button
            type="button"
            onClick={() => handleRoleChange('user')}
            className={`min-h-[38px] py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              role === 'user'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            User
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              {role === 'admin' ? 'Admin ID' : 'User ID'}
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="off"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                setError(false);
              }}
              placeholder={role === 'admin' ? 'Admin ID' : 'User ID'}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
            />
          </div>

          {needsPassword && (
            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(false);
                }}
                placeholder="Password"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-indigo-500 dark:focus:border-indigo-400 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
              />
            </div>
          )}

          {!needsPassword && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              First-time setup: enter an Admin ID and click Login to configure your Admin credentials.
            </p>
          )}

          {error && (
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
              Invalid credentials
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[42px] py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors"
          >
            Login
          </button>
        </form>
      </div>
    </div>
  );
};
