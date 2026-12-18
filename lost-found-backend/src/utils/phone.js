// Helper normalisasi & validasi nomor telepon Indonesia

export function normalizePhone(rawPhone) {
  if (typeof rawPhone !== 'string') return null;
  // Bersihkan spasi, strip, tanda kurung, titik
  let cleaned = rawPhone.replace(/[\s\-\(\)\.]+/g, '').trim();
  if (!cleaned) return null;

  // Tangani format internasional +62 atau prefix lokal 08 atau 628
  if (cleaned.startsWith('+62')) {
    cleaned = '62' + cleaned.slice(3);
  } else if (cleaned.startsWith('08')) {
    cleaned = '628' + cleaned.slice(2);
  } else if (cleaned.startsWith('8')) {
    cleaned = '628' + cleaned.slice(1);
  } else if (cleaned.startsWith('6208')) {
    cleaned = '628' + cleaned.slice(4);
  }

  // Standar: diawali 628 dan panjang 10 - 14 digit (misal: 628123456789)
  if (!/^628\d{7,11}$/.test(cleaned)) {
    return null;
  }

  return cleaned;
}

export function validatePhone(rawPhone) {
  const normalized = normalizePhone(rawPhone);
  if (!normalized) {
    return {
      valid: false,
      error: 'Nomor HP tidak valid. Masukkan nomor Indonesia yang benar (contoh: 0812-3456-7890 atau +62 812-3456-7890).',
    };
  }
  return { valid: true, phone: normalized };
}

export function formatPhoneDisplay(phone) {
  if (!phone) return '-';
  const str = String(phone);
  if (str.startsWith('628')) {
    const local = '08' + str.slice(3);
    if (local.length >= 10) {
      return `${local.slice(0, 4)}-${local.slice(4, 8)}-${local.slice(8)}`;
    }
    return local;
  }
  return str;
}
