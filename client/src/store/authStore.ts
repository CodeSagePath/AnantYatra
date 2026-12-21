import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  autoCheckinEnabled: boolean;
  showAuthModal: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
  setAutoCheckinEnabled: (enabled: boolean) => void;
  setShowAuthModal: (show: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      autoCheckinEnabled: false,
      showAuthModal: false,
      setAuth: (user, token) => {
        localStorage.setItem('token', token); // Also saving in raw localStorage for axios interceptor
        set({ user, token, isAuthenticated: true });
      },
      logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('anantyatra_saved_routes');
        localStorage.removeItem('anantyatra_current_draft_route');
        localStorage.removeItem('anantyatra_recent_searches');
        if (typeof caches !== 'undefined') void caches.delete('api-saved-trips');
        set({ user: null, token: null, isAuthenticated: false });
      },
      setAutoCheckinEnabled: (enabled) => set({ autoCheckinEnabled: enabled }),
      setShowAuthModal: (show) => set({ showAuthModal: show }),
    }),
    {
      name: 'auth-storage',
      version: 1,
      // v0 had auto check-in on without asking. Turn it off once; the user can switch it back on.
      migrate: (persisted, version) => {
        const state = persisted as Partial<AuthState>;
        return version < 1 ? { ...state, autoCheckinEnabled: false } : state;
      },
    }
  )
);
