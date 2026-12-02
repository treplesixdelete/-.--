/**
 * Загрузка видео в Cloudinary (unsigned upload preset).
 * Настройки: Cloudinary → Settings → Upload → Upload presets → «videomap» (Unsigned).
 */
const CLOUD_NAME = 'fsfznvpw';
const UPLOAD_PRESET = 'videomap';
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`;

export type UploadedVideo = {
  videoUrl: string;
  thumbnailUrl: string;
  publicId: string;
  duration: number; // секунды
};

/**
 * Загружает локальный файл видео. onProgress получает число от 0 до 1.
 * Используем XMLHttpRequest, потому что fetch не умеет сообщать прогресс загрузки.
 */
export function uploadVideo(fileUri: string, onProgress?: (p: number) => void): Promise<UploadedVideo> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append('file', { uri: fileUri, type: 'video/mp4', name: 'video.mp4' } as any);
    form.append('upload_preset', UPLOAD_PRESET);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', UPLOAD_URL);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };

    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          const videoUrl: string = res.secure_url;
          resolve({
            videoUrl,
            // Cloudinary сам делает превью: та же ссылка, но с расширением .jpg
            thumbnailUrl: videoUrl.replace(/\.[^./]+$/, '.jpg'),
            publicId: res.public_id,
            duration: Math.round(res.duration ?? 0),
          });
        } else {
          reject(new Error(res?.error?.message ?? `Ошибка загрузки (${xhr.status})`));
        }
      } catch {
        reject(new Error('Некорректный ответ сервера'));
      }
    };

    xhr.onerror = () => reject(new Error('Нет соединения с интернетом'));
    xhr.ontimeout = () => reject(new Error('Превышено время ожидания'));
    xhr.timeout = 5 * 60 * 1000;

    xhr.send(form);
  });
}
