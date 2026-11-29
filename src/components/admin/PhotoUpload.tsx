"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ghostButtonClass } from "./ui";

/** Longest side of the stored photo: enough to see the pattern, small enough to upload over mobile data. */
const MAX_SIDE = 1600;

/** Shrinks a photo from the phone's camera to a JPEG of at most 1600 px. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob failed"))), "image/jpeg", 0.85),
  );
}

/** Takes or picks a photo of a kimono and uploads it to R2. */
export function PhotoUpload({ kimonoId, hasPhoto }: { kimonoId: string; hasPhoto: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("photo", await shrink(file), "photo.jpg");
      const response = await fetch(`/admin/kimonos/${kimonoId}/photo`, { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Không tải ảnh lên được.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải ảnh lên được.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <label className={`${ghostButtonClass} cursor-pointer ${busy ? "pointer-events-none opacity-50" : ""}`}>
        {busy ? "Đang tải ảnh…" : hasPhoto ? "Đổi ảnh" : "Chụp hoặc chọn ảnh"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-vermilion">
          {error}
        </p>
      )}
    </div>
  );
}
