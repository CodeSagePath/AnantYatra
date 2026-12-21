import { useState } from 'react';
import { authApi } from '../api/endpoints';
import { readApiError } from '../api/errors';
import { useAuthStore } from '../store/authStore';

export const useAuth = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setAuth, logout } = useAuthStore();

  const login = async (data: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authApi.login(data);
      setAuth(response.data.user, response.data.token);
      return true;
    } catch (err: unknown) {
      setError(readApiError(err, 'Login failed'));
      return false;
    } finally {
      setLoading(false);
    }
  };

  const register = async (data: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const response = await authApi.register(data);
      setAuth(response.data.user, response.data.token);
      return true;
    } catch (err: unknown) {
      setError(readApiError(err, 'Registration failed'));
      return false;
    } finally {
      setLoading(false);
    }
  };

  return { login, register, logout, loading, error };
};
