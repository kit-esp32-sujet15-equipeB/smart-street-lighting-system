import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  useEffect(() => {
    const stored = localStorage.getItem('auth');
    if (stored) {
      const parsed = JSON.parse(stored);
      setUser(parsed.user);
      setToken(parsed.token);
    }
  }, []);

  async function login(email, password) {
    // MOCK temporaire — sera remplacé par api.login à l'étape 5
    const role = email.startsWith('admin') ? 'ADMIN' : 'USER';
    const fakeUser = {
      _id: role === 'ADMIN' ? 'u-admin' : 'u-user',
      email,
      name: email.split('@')[0],
      role,
      zone: role === 'ADMIN' ? 'ALL' : 'A',
    };
    const fakeToken = 'mock-jwt-' + role;
    setUser(fakeUser);
    setToken(fakeToken);
    localStorage.setItem('auth', JSON.stringify({ user: fakeUser, token: fakeToken }));
    return fakeUser;
  }

  function logout() {
    setUser(null);
    setToken(null);
    localStorage.removeItem('auth');
  }

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}