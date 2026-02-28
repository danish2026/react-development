import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { POST, SetAuthToken } from '../config/apiClient';
import { API } from '../config/api';

interface RegisterPayload {
  username?: string;
  name?: string;
  email: string;
  password: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  login: (emailOrUsername: string, password: string) => Promise<boolean>;
  register: (payload: RegisterPayload) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
}

interface AuthResponse {
  token: string;
  user?: { id: string; username?: string; email: string };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_FLAG_KEY = 'isAuthenticated';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem(AUTH_FLAG_KEY);
    return stored === 'true';
  });

  useEffect(() => {
    const stored = localStorage.getItem(AUTH_FLAG_KEY);
    setIsAuthenticated(stored === 'true');
  }, []);

  const login = async (emailOrUsername: string, password: string): Promise<boolean> => {
    try {
      const isEmail = emailOrUsername.includes('@');
      const payload = isEmail
        ? { email: emailOrUsername, password }
        : { username: emailOrUsername, password };
      const data = await POST<AuthResponse, Record<string, string>>(API.LOGIN, payload);

      if (data?.token) {
        SetAuthToken(data.token);
        setIsAuthenticated(true);
        localStorage.setItem(AUTH_FLAG_KEY, 'true');
        return true;
      }

      return false;
    } catch {
      return false;
    }
  };

  const register = async (payload: RegisterPayload): Promise<{ success: boolean; message?: string }> => {
    try {
      const data = await POST<AuthResponse, RegisterPayload>(API.REGISTER, payload);
      if (data?.token) {
        SetAuthToken(data.token);
        setIsAuthenticated(true);
        localStorage.setItem(AUTH_FLAG_KEY, 'true');
        return { success: true };
      }
      return { success: false, message: 'Registration failed' };
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
        : undefined;
      return { success: false, message: msg || 'Registration failed' };
    }
  };

  const logout = () => {
    SetAuthToken(null);
    setIsAuthenticated(false);
    localStorage.removeItem(AUTH_FLAG_KEY);
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
