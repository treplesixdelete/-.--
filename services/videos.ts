import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

export const MIN_FREE_VIDEO_SEC = 15;
export const MAX_FREE_VIDEO_SEC = 60;

export type VideoPost = {
  id: string;
  authorId: string;
  authorName: string;
  caption: string;
  videoUrl: string;
  thumbnailUrl: string;
  publicId: string;
  duration: number;
  latitude: number;
  longitude: number;
  createdAt?: { toMillis: () => number; toDate: () => Date } | null;
};

export type NewVideoInput = {
  caption: string;
  videoUrl: string;
  thumbnailUrl: string;
  publicId: string;
  duration: number;
  latitude: number;
  longitude: number;
};

const byDateDesc = (a: VideoPost, b: VideoPost) =>
  (b.createdAt?.toMillis?.() ?? Date.now()) - (a.createdAt?.toMillis?.() ?? Date.now());

/** Подписка на все свободные видео на карте (новые сверху) */
export function subscribeVideos(onChange: (videos: VideoPost[]) => void, onError?: (e: Error) => void) {
  return onSnapshot(
    collection(db, 'videos'),
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as VideoPost).sort(byDateDesc)),
    (e) => onError?.(e)
  );
}

/** Подписка на видео конкретного пользователя */
export function subscribeMyVideos(uid: string, onChange: (videos: VideoPost[]) => void) {
  const q = query(collection(db, 'videos'), where('authorId', '==', uid));
  return onSnapshot(
    q,
    (snap) => onChange(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as VideoPost).sort(byDateDesc)),
    (e) => console.log('Ошибка загрузки моих видео:', e)
  );
}

/** Публикация свободного видео в текущей точке */
export async function createVideo(uid: string, authorName: string, input: NewVideoInput): Promise<string> {
  const ref = await addDoc(collection(db, 'videos'), {
    ...input,
    authorId: uid,
    authorName,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

/**
 * Удаление видео автором.
 * Файл в Cloudinary через unsigned preset с клиента удалить нельзя,
 * поэтому удаляем саму запись в Firestore, и видео исчезает с карты.
 */
export async function deleteVideo(uid: string, videoId: string) {
  const ref = doc(db, 'videos', videoId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Видео не найдено');
    const video = snap.data() as VideoPost;
    if (video.authorId !== uid) throw new Error('Можно удалить только своё видео');
    tx.delete(ref);
  });
}
