export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Resize and compress shoe photos to WebP in the browser before upload.
 * Keeps 1 GB Supabase Storage usable for thousands of shoe condition photos.
 */
export async function compressShoePhoto(
  file: File,
  maxWidth = 1024,
  quality = 0.72
): Promise<CompressedImageResult> {
  const bitmap = await createImageBitmap(file);
  const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas tidak tersedia untuk kompresi gambar.");
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error("Gagal mengompres gambar."));
      },
      "image/webp",
      quality
    );
  });

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca hasil kompresi."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca hasil kompresi."));
    reader.readAsDataURL(blob);
  });

  return {
    blob,
    dataUrl,
    originalBytes: file.size,
    compressedBytes: blob.size,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
