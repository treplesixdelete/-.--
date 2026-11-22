import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import type { UserProfile } from '../services/users';

type AuthContextValue = {
  /** Пользователь Firebase Auth (null — не вошёл) */
  user: User | null;
  /** Профиль из Firestore (users/{uid}), обновляется в реальном времени */
  profile: UserProfile | null;
  /** true, пока Firebase восстанавливает сессию при запуске */
  initializing: boolean;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  profile: null,
  initializing: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(true);

  // Следим за входом / выходом
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setInitializing(false);
    });
  }, []);

  // Подписываемся на профиль (баланс и т.д.) текущего пользователя
  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    return onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        setProfile(snap.exists() ? ({ uid: snap.id, ...snap.data() } as UserProfile) : null);
      },
      (error) => console.log('Ошибка загрузки профиля:', error)
    );
  }, [user]);

  return (
    <AuthContext.Provider value={{ user, profile, initializing }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
