import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from '../hooks/useAuth';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/api';

const TOKEN_STORAGE_KEY = 'personal_todo_auth_token';

function readStoredToken() {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => readStoredToken());
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(() => Boolean(readStoredToken()));

  const clearSession = useCallback(() => {
    writeStoredToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function verifyExistingSession() {
      const storedToken = readStoredToken();
      if (!storedToken) {
        if (!isCancelled) {
          setIsInitializing(false);
        }
        return;
      }

      try {
        const data = await fetchCurrentUser(storedToken);
        if (!isCancelled) {
          setToken(storedToken);
          setUser(data.user);
        }
      } catch {
        if (!isCancelled) {
          clearSession();
        }
      } finally {
        if (!isCancelled) {
          setIsInitializing(false);
        }
      }
    }

    verifyExistingSession();

    return () => {
      isCancelled = true;
    };
  }, [clearSession]);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await registerUser({ name, email, password });
    writeStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });
    writeStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async () => {
    const activeToken = token;
    clearSession();

    if (activeToken) {
      try {
        await logoutUser(activeToken);
      } catch {
        // Client session is already cleared; ignore network errors during logout.
      }
    }
  }, [clearSession, token]);

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isInitializing,
    register,
    login,
    logout,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
