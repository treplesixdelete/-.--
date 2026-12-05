import { collection, doc, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from '../firebase';
import { useAuth } from './use-auth';

export type NotificationType = 'video_submitted' | 'video_accepted' | 'video_rejected';

export type AppNotification = {
  id: string;
  userId: string;
  type: NotificationType;
  taskId: string;
  text: string;
  read: boolean;
  createdAt?: { toMillis: () => number; toDate: () => Date } | null;
};

/** Уведомления текущего пользователя (новые сверху) + число непрочитанных */
export function useNotifications() {
  const { user } = useAuth();
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as AppNotification);
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now()));
        setItems(list);
      },
      (e) => console.log('Ошибка загрузки уведомлений:', e)
    );
  }, [user]);

  const unreadCount = items.filter((n) => !n.read).length;
  return { items, unreadCount };
}

export function markRead(id: string) {
  return updateDoc(doc(db, 'notifications', id), { read: true });
}

export async function markAllRead(items: AppNotification[]) {
  const unread = items.filter((n) => !n.read);
  if (!unread.length) return;
  const batch = writeBatch(db);
  unread.forEach((n) => batch.update(doc(db, 'notifications', n.id), { read: true }));
  await batch.commit();
}
