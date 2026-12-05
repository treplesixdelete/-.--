import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import type { Task } from './tasks';

export type TransactionType = 'freeze' | 'refund' | 'payout';

export type Transaction = {
  id: string;
  userId: string;
  taskId: string;
  type: TransactionType;
  amount: number;
  createdAt?: { toMillis: () => number; toDate: () => Date } | null;
};

export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  freeze: 'Создание задания',
  refund: 'Возврат за отмену',
  payout: 'Оплата за выполнение',
};

type WithDate = { createdAt?: any };
const byDateDesc = (a: WithDate, b: WithDate) =>
  (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now());

/** Подписка на документы коллекции по одному полю, отсортированные по дате (новые сверху) */
function subscribeBy<T extends WithDate>(col: string, field: string, value: string, onChange: (items: T[]) => void) {
  const q = query(collection(db, col), where(field, '==', value));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as unknown as T).sort(byDateDesc)),
    (e) => console.log(`Ошибка загрузки ${col}:`, e)
  );
}

/** Задания, которые я создал */
export const subscribeMyTasks = (uid: string, cb: (t: Task[]) => void) =>
  subscribeBy<Task>('tasks', 'authorId', uid, cb);

/** Задания, которые я выполняю / выполнил */
export const subscribeExecutingTasks = (uid: string, cb: (t: Task[]) => void) =>
  subscribeBy<Task>('tasks', 'executorId', uid, cb);

/** История операций с монетами */
export const subscribeTransactions = (uid: string, cb: (t: Transaction[]) => void) =>
  subscribeBy<Transaction>('transactions', 'userId', uid, cb);

export function formatDate(ts?: { toDate: () => Date } | null) {
  const d = ts?.toDate?.();
  if (!d) return 'только что';
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
