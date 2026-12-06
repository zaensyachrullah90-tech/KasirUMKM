const KEYS = {
  PRODUCTS: 'umkm_pos_products',
  TRANSACTIONS: 'umkm_pos_transactions',
  SETTINGS: 'umkm_pos_settings',
  QUEUE: 'umkm_pos_sync_queue'
};

export const ADMIN_CODE = 'AdmDabar1';

export const DEFAULT_SETTINGS = {
  storeName: 'TOKO UMKM MAJU JAYA',
  storeAddress: 'Kalimantan Selatan',
  gasUrl: 'https://script.google.com/macros/s/AKfycbzELADvZ0IVTH4iTUjdDmk4ieAskZl_SOATicmoex1_PC-7HIclVDuyaVndKLJktUOh/exec',
  spreadsheetUrl: '',
  spreadsheetId: '',
  discountEnabled: false,
  discountType: 'percent',
  discountValue: 0,
  discountMinSpend: 0,
  giftEnabled: false,
  giftMinSpend: 50000,
  giftName: 'Bonus Spesial',
  couponEnabled: false,
  couponName: 'Kupon Undian',
  couponMinSpend: 50000,
  couponMode: 'multiple' // 'multiple' (kelipatan) | 'single' (1 per nota)
};

export function extractSpreadsheetId(input) {
  if (!input) return '';
  const trimmed = input.trim();
  const match = trimmed.match(/\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

export function getWitaDateTime() {
  const now = new Date();
  const witaString = now.toLocaleString('en-US', { timeZone: 'Asia/Makassar' });
  const wita = new Date(witaString);

  const year = wita.getFullYear();
  const month = String(wita.getMonth() + 1).padStart(2, '0');
  const day = String(wita.getDate()).padStart(2, '0');
  const hours = String(wita.getHours()).padStart(2, '0');
  const minutes = String(wita.getMinutes()).padStart(2, '0');
  const seconds = String(wita.getSeconds()).padStart(2, '0');

  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}:${seconds} WITA`,
    timestamp: wita.getTime()
  };
}

export function formatRupiah(num) {
  const n = Math.round(Number(num || 0));
  return `Rp ${n.toLocaleString('id-ID')}`;
}

export function formatRibuan(value) {
  if (value === null || value === undefined || value === '') return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (num === 0) return '0';
  return num.toLocaleString('id-ID');
}

export function parseRibuan(formatted) {
  if (!formatted) return 0;
  const digits = String(formatted).replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
}

export const loadCache = () => {
  const savedSettings = JSON.parse(localStorage.getItem(KEYS.SETTINGS) || '{}');
  return {
    products: JSON.parse(localStorage.getItem(KEYS.PRODUCTS) || '[]'),
    transactions: JSON.parse(localStorage.getItem(KEYS.TRANSACTIONS) || '[]'),
    settings: {
      ...DEFAULT_SETTINGS,
      ...savedSettings,
      gasUrl: savedSettings.gasUrl || DEFAULT_SETTINGS.gasUrl
    },
    queue: JSON.parse(localStorage.getItem(KEYS.QUEUE) || '[]')
  };
};

export const saveCache = (key, data) => {
  localStorage.setItem(KEYS[key], JSON.stringify(data));
};

export async function pushToGas(gasUrl, payload) {
  if (!gasUrl) return false;
  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    return json.status === 'success' ? json : false;
  } catch (e) {
    return false;
  }
}

export async function pullFromGas(gasUrl, ssId = '') {
  if (!gasUrl) return null;
  try {
    const query = ssId
      ? `?action=syncAll&ssId=${encodeURIComponent(ssId)}&_t=${Date.now()}`
      : `?action=syncAll&_t=${Date.now()}`;
    const res = await fetch(`${gasUrl}${query}`, { cache: 'no-store' });
    const json = await res.json();
    return json.status === 'success' ? json : null;
  } catch (e) {
    return null;
  }
}