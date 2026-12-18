import { useEffect, useState } from 'react';
import { client, resolveFileUrl } from '../api/client.js';

// <img> biasa tidak bisa mengirim header Authorization, sehingga foto yang belum
// disetujui moderasi (milik pemilik/admin) dan bukti klaim tidak bisa dimuat langsung.
// Komponen ini mengambil file lewat axios (membawa token) lalu menampilkannya dari blob.
export default function SecureImage({ src, alt = '', className = '', fallback = null }) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return undefined;
    let cancelled = false;
    let created = null;
    setFailed(false);
    setObjectUrl(null);
    client
      .get(resolveFileUrl(src), { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        created = URL.createObjectURL(res.data);
        setObjectUrl(created);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [src]);

  if (!src || failed) {
    return fallback ?? <div className="flex h-full w-full items-center justify-center text-xs text-ink-400">Tanpa foto</div>;
  }
  if (!objectUrl) return <div className="h-full w-full animate-pulse bg-paper-dim" aria-hidden="true" />;
  return <img src={objectUrl} alt={alt} className={className} />;
}

// Membuka file privat (mis. bukti klaim) di tab baru dengan token.
export async function openSecureFile(path) {
  const popup = window.open('', '_blank');
  try {
    const res = await client.get(resolveFileUrl(path), { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    if (popup) popup.location.href = url; else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (error) {
    if (popup) popup.close();
    throw error;
  }
}
