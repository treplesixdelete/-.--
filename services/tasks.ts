import {
  collection,
  doc,
  getDoc,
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
  submissionId?: string | null;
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

// ---------------- Выполнение задания ----------------

/** Минимальная и максимальная длительность видео, секунды */
export const MIN_VIDEO_SEC = 30;
export const MAX_VIDEO_SEC = 60;

export async function getTask(taskId: string): Promise<Task | null> {
  const snap = await getDoc(doc(db, 'tasks', taskId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Task) : null;
}

/** Исполнитель берёт задание: active → in_progress. Одновременно его может взять только один. */
export async function takeTask(uid: string, taskId: string) {
  const taskRef = doc(db, 'tasks', taskId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(taskRef);
    if (!snap.exists()) throw new Error('Задание не найдено');
    const task = snap.data() as Task;
    if (task.authorId === uid) throw new Error('Нельзя выполнить своё задание');
    if (task.status === 'in_progress' && task.executorId === uid) return; // уже взято мной
    if (task.status !== 'active') throw new Error('Задание уже взял другой исполнитель');

    tx.update(taskRef, { status: 'in_progress', executorId: uid, takenAt: serverTimestamp() });
  });
}

/** Исполнитель отказывается: задание снова становится доступным всем */
export async function abandonTask(uid: string, taskId: string) {
  const taskRef = doc(db, 'tasks', taskId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(taskRef);
    const task = snap.data() as Task | undefined;
    if (!task || task.executorId !== uid || task.status !== 'in_progress') {
      throw new Error('Отказаться можно только от взятого вами задания');
    }
    tx.update(taskRef, { status: 'active', executorId: null, takenAt: null });
  });
}

export type SubmissionInput = {
  videoUrl: string;
  thumbnailUrl: string;
  publicId: string;
  duration: number;
  /** Где реально было снято видео */
  latitude: number;
  longitude: number;
  /** Расстояние от точки съёмки до точки задания, м */
  distance: number;
};

/**
 * Сдача видео: создаём submission, задание → review, заказчику — уведомление.
 */
export async function submitVideo(uid: string, taskId: string, input: SubmissionInput) {
  const taskRef = doc(db, 'tasks', taskId);
  const submissionRef = doc(collection(db, 'submissions'));
  const notificationRef = doc(collection(db, 'notifications'));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(taskRef);
    if (!snap.exists()) throw new Error('Задание не найдено');
    const task = snap.data() as Task;
    if (task.executorId !== uid || task.status !== 'in_progress') {
      throw new Error('Задание больше не закреплено за вами');
    }

    tx.set(submissionRef, {
      ...input,
      taskId,
      executorId: uid,
      authorId: task.authorId,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    tx.update(taskRef, { status: 'review', submissionId: submissionRef.id });
    tx.set(notificationRef, {
      userId: task.authorId,
      type: 'video_submitted',
      taskId,
      text: `Исполнитель загрузил видео по заданию «${task.title}»`,
      read: false,
      createdAt: serverTimestamp(),
    });
  });
}

// ---------------- Проверка видео заказчиком ----------------

export type SubmissionStatus = 'pending' | 'accepted' | 'rejected';

export type Submission = SubmissionInput & {
  id: string;
  taskId: string;
  executorId: string;
  authorId: string;
  status: SubmissionStatus;
  rejectReason?: string;
  createdAt?: { toDate: () => Date } | null;
};

export async function getSubmission(id: string): Promise<Submission | null> {
  const snap = await getDoc(doc(db, 'submissions', id));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Submission) : null;
}

/**
 * Заказчик принимает видео. Атомарно:
 * submission → accepted, задание → completed, исполнителю начисляются монеты,
 * запись в истории операций и уведомление исполнителю.
 */
export async function acceptSubmission(uid: string, taskId: string) {
  const taskRef = doc(db, 'tasks', taskId);
  const txRef = doc(collection(db, 'transactions'));
  const notificationRef = doc(collection(db, 'notifications'));

  await runTransaction(db, async (tx) => {
    const taskSnap = await tx.get(taskRef);
    if (!taskSnap.exists()) throw new Error('Задание не найдено');
    const task = taskSnap.data() as Task & { submissionId?: string };
    if (task.authorId !== uid) throw new Error('Принять видео может только заказчик');
    if (task.status !== 'review' || !task.submissionId || !task.executorId) {
      throw new Error('Видео уже проверено');
    }

    const submissionRef = doc(db, 'submissions', task.submissionId);
    const executorRef = doc(db, 'users', task.executorId);
    const executorSnap = await tx.get(executorRef);
    const executorBalance: number = executorSnap.data()?.balance ?? 0;

    tx.update(submissionRef, { status: 'accepted', reviewedAt: serverTimestamp() });
    tx.update(taskRef, { status: 'completed', completedAt: serverTimestamp() });
    tx.update(executorRef, { balance: executorBalance + task.price });
    tx.set(txRef, {
      userId: task.executorId,
      taskId,
      type: 'payout',
      amount: task.price,
      createdAt: serverTimestamp(),
    });
    tx.set(notificationRef, {
      userId: task.executorId,
      type: 'video_accepted',
      taskId,
      text: `Видео по заданию «${task.title}» принято. Начислено ${task.price} монет`,
      read: false,
      createdAt: serverTimestamp(),
    });
  });
}

/**
 * Заказчик отклоняет видео: задание снова становится активным (монеты остаются замороженными),
 * исполнитель получает уведомление с причиной.
 */
export async function rejectSubmission(uid: string, taskId: string, reason: string) {
  const taskRef = doc(db, 'tasks', taskId);
  const notificationRef = doc(collection(db, 'notifications'));

  await runTransaction(db, async (tx) => {
    const taskSnap = await tx.get(taskRef);
    if (!taskSnap.exists()) throw new Error('Задание не найдено');
    const task = taskSnap.data() as Task & { submissionId?: string };
    if (task.authorId !== uid) throw new Error('Отклонить видео может только заказчик');
    if (task.status !== 'review' || !task.submissionId) throw new Error('Видео уже проверено');

    tx.update(doc(db, 'submissions', task.submissionId), {
      status: 'rejected',
      rejectReason: reason,
      reviewedAt: serverTimestamp(),
    });
    tx.update(taskRef, { status: 'active', executorId: null, submissionId: null, takenAt: null });
    tx.set(notificationRef, {
      userId: task.executorId,
      type: 'video_rejected',
      taskId,
      text: `Видео по заданию «${task.title}» отклонено: ${reason}`,
      read: false,
      createdAt: serverTimestamp(),
    });
  });
}
