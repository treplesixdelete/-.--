import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export type TaskStatus = 'active' | 'in_progress' | 'review' | 'completed' | 'cancelled';

export type Task = {
  id: string;
  title: string;
  description: string;
  price: number;
  radius: number;
  latitude: number;
  longitude: number;
  authorId: string;
  executorId?: string | null;
  status: TaskStatus;
  createdAt?: unknown;
};

export type NewTaskInput = Pick<Task, 'title' | 'description' | 'price' | 'radius' | 'latitude' | 'longitude'>;

export const MIN_PRICE = 10;
export const RADIUS_OPTIONS = [50, 100, 200, 500];

type Tone = 'primary' | 'neutral' | 'success' | 'danger' | 'info';

export const STATUS_INFO: Record<TaskStatus, { text: string; tone: Tone }> = {
  active: { text: 'Активно', tone: 'primary' },
  in_progress: { text: 'Выполняется', tone: 'info' },
  review: { text: 'На проверке', tone: 'info' },
  completed: { text: 'Выполнено', tone: 'success' },
  cancelled: { text: 'Отменено', tone: 'neutral' },
};

/** Подписка на все неотменённые задания (обновляется в реальном времени) */
export function subscribeTasks(onChange: (tasks: Task[]) => void, onError?: (e: Error) => void) {
  const q = query(collection(db, 'tasks'), where('status', '!=', 'cancelled'));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Task)),
    (e) => onError?.(e)
  );
}

/**
 * Создание задания. Атомарно:
 *  1) проверяем баланс заказчика,
 *  2) списываем (замораживаем) цену задания,
 *  3) создаём задание,
 *  4) пишем запись в историю операций.
 */
export async function createTask(uid: string, input: NewTaskInput): Promise<string> {
  const userRef = doc(db, 'users', uid);
  const taskRef = doc(collection(db, 'tasks'));
  const txRef = doc(collection(db, 'transactions'));

  await runTransaction(db, async (tx) => {
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) throw new Error('Профиль пользователя не найден');

    const balance: number = userSnap.data().balance ?? 0;
    if (balance < input.price) throw new Error('Недостаточно монет на балансе');

    tx.update(userRef, { balance: balance - input.price });
    tx.set(taskRef, {
      ...input,
      authorId: uid,
      executorId: null,
      status: 'active',
      createdAt: serverTimestamp(),
    });
    tx.set(txRef, {
      userId: uid,
      taskId: taskRef.id,
      type: 'freeze',
      amount: -input.price,
      createdAt: serverTimestamp(),
    });
  });

  return taskRef.id;
}

/** Отмена задания заказчиком (только пока его никто не взял). Монеты возвращаются. */
export async function cancelTask(uid: string, taskId: string) {
  const userRef = doc(db, 'users', uid);
  const taskRef = doc(db, 'tasks', taskId);
  const txRef = doc(collection(db, 'transactions'));

  await runTransaction(db, async (tx) => {
    const taskSnap = await tx.get(taskRef);
    const userSnap = await tx.get(userRef);
    if (!taskSnap.exists()) throw new Error('Задание не найдено');

    const task = taskSnap.data() as Task;
    if (task.authorId !== uid) throw new Error('Можно отменить только своё задание');
    if (task.status !== 'active') throw new Error('Задание уже выполняется, отменить нельзя');

    const balance: number = userSnap.data()?.balance ?? 0;
    tx.update(taskRef, { status: 'cancelled' });
    tx.update(userRef, { balance: balance + task.price });
    tx.set(txRef, {
      userId: uid,
      taskId,
      type: 'refund',
      amount: task.price,
      createdAt: serverTimestamp(),
    });
  });
}
