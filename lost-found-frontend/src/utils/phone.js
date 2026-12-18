// Helper normalisasi dan pemformatan nomor HP di frontend

export function normalizePhone(rawPhone) {
  if (typeof rawPhone !== 'string') return '';
  let cleaned = rawPhone.replace(/[\s\-\(\)\.]+/g, '').trim();
  if (!cleaned) return '';

  if (cleaned.startsWith('+62')) {
    cleaned = '62' + cleaned.slice(3);
  } else if (cleaned.startsWith('08')) {
    cleaned = '628' + cleaned.slice(2);
  } else if (cleaned.startsWith('8')) {
    cleaned = '628' + cleaned.slice(1);
  } else if (cleaned.startsWith('6208')) {
    cleaned = '628' + cleaned.slice(4);
  }

  return cleaned;
}

export function validatePhone(rawPhone) {
  const normalized = normalizePhone(rawPhone);
  if (!normalized || !/^628\d{7,11}$/.test(normalized)) {
    return {
      valid: false,
      error: 'Nomor HP tidak valid. Masukkan nomor Indonesia (contoh: 0812-3456-7890).',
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
