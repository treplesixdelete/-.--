import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

/** Стартовый баланс нового пользователя (виртуальные монеты) */
export const START_BALANCE = 500;

export type UserProfile = {
  uid: string;
  email: string;
  name: string;
  balance: number;
  createdAt?: unknown;
};

/**
 * Создаёт документ users/{uid}, если его ещё нет.
 * Вызывается после регистрации и после входа (для старых аккаунтов без профиля).
 */
export async function ensureUserProfile(uid: string, email: string, name?: string) {
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;

  await setDoc(ref, {
    email,
    name: name?.trim() || email.split('@')[0],
    balance: START_BALANCE,
    createdAt: serverTimestamp(),
  });
}
