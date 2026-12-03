const CLOUDINARY_SETTINGS_KEY = 'catatuang_cloudinary_config';

export function getCloudinaryConfig() {
  try {
    const saved = localStorage.getItem(CLOUDINARY_SETTINGS_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // ignore
  }
  return {
    cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '',
    uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '',
  };
}

export function saveCloudinaryConfig(config) {
  localStorage.setItem(CLOUDINARY_SETTINGS_KEY, JSON.stringify(config));
}

function compressImageToBase64(file, maxWidth = 800, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
    };
    reader.onerror = reject;
  });
}

/**
 * Mengunggah gambar struk ke Cloudinary (Unsigned Upload API).
 * Jika Cloud Name atau Upload Preset belum diisi, otomatis fallback ke kompresi lokal base64.
 */
export async function uploadReceiptImage(file) {
  const { cloudName, uploadPreset } = getCloudinaryConfig();

  if (cloudName && uploadPreset) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', 'catatuang_struk');

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName.trim()}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!response.ok) {
      throw new Error('Gagal mengunggah ke Cloudinary. Periksa Cloud Name & Upload Preset Anda.');
    }

    const data = await response.json();
    return {
      url: data.secure_url,
      source: 'cloudinary',
    };
  }

  // Fallback kompresi lokal agar fitur tetap bisa dicoba tanpa akun Cloudinary
  const base64Url = await compressImageToBase64(file);
  return {
    url: base64Url,
    source: 'local',
  };
}
