export const LEAD_CHANNELS = ['call', 'max', 'telegram', 'email'] as const;
export type LeadChannel = (typeof LEAD_CHANNELS)[number];

export type CisCountry = {
  id: string;
  name: string;
  dial: string;
  flag: string;
  groups: number[];
  nationalLen: number;
};

/** Только страны с флагами в селекторе номера: РФ, Беларусь, Казахстан, Узбекистан. */
export const CIS_COUNTRIES: readonly CisCountry[] = [
  { id: 'RU', name: 'Россия', dial: '7', flag: 'ru', groups: [3, 3, 2, 2], nationalLen: 10 },
  { id: 'BY', name: 'Беларусь', dial: '375', flag: 'by', groups: [2, 3, 2, 2], nationalLen: 9 },
  { id: 'KZ', name: 'Казахстан', dial: '7', flag: 'kz', groups: [3, 3, 2, 2], nationalLen: 10 },
  { id: 'UZ', name: 'Узбекистан', dial: '998', flag: 'uz', groups: [2, 3, 2, 2], nationalLen: 9 },
];

const COUNTRY_BY_ID = new Map(CIS_COUNTRIES.map((item) => [item.id, item]));

const TZ_COUNTRY: Record<string, string> = {
  'Europe/Moscow': 'RU',
  'Europe/Kaliningrad': 'RU',
  'Europe/Samara': 'RU',
  'Asia/Yekaterinburg': 'RU',
  'Asia/Omsk': 'RU',
  'Asia/Novosibirsk': 'RU',
  'Asia/Barnaul': 'RU',
  'Asia/Tomsk': 'RU',
  'Asia/Novokuznetsk': 'RU',
  'Asia/Krasnoyarsk': 'RU',
  'Asia/Irkutsk': 'RU',
  'Asia/Chita': 'RU',
  'Asia/Yakutsk': 'RU',
  'Asia/Vladivostok': 'RU',
  'Asia/Magadan': 'RU',
  'Asia/Sakhalin': 'RU',
  'Asia/Kamchatka': 'RU',
  'Asia/Anadyr': 'RU',
  'Asia/Almaty': 'KZ',
  'Asia/Qyzylorda': 'KZ',
  'Asia/Aqtobe': 'KZ',
  'Asia/Aqtau': 'KZ',
  'Asia/Atyrau': 'KZ',
  'Asia/Oral': 'KZ',
  'Europe/Minsk': 'BY',
  'Asia/Tashkent': 'UZ',
  'Asia/Samarkand': 'UZ',
};

const LANG_COUNTRY: Record<string, string> = {
  ru: 'RU',
  be: 'BY',
  kk: 'KZ',
  uz: 'UZ',
};

export function countryById(id: string): CisCountry {
  return COUNTRY_BY_ID.get(id) ?? CIS_COUNTRIES[0]!;
}

export function detectCisCountry(): string {
  if (typeof Intl !== 'undefined') {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TZ_COUNTRY[tz] && COUNTRY_BY_ID.has(TZ_COUNTRY[tz]!)) return TZ_COUNTRY[tz]!;
  }
  if (typeof navigator !== 'undefined') {
    const langs = [navigator.language, ...(navigator.languages ?? [])];
    for (const lang of langs) {
      const region = lang.split('-')[1]?.toUpperCase();
      if (region && COUNTRY_BY_ID.has(region)) return region;
      const base = lang.slice(0, 2).toLowerCase();
      if (LANG_COUNTRY[base]) return LANG_COUNTRY[base]!;
    }
  }
  return 'RU';
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function stripDial(digits: string, country: CisCountry): string {
  if (digits.startsWith(country.dial) && digits.length > country.nationalLen) {
    return digits.slice(country.dial.length);
  }
  if (country.dial === '7' && digits.startsWith('8') && digits.length === 11) {
    return digits.slice(1);
  }
  return digits;
}

export function formatNational(digits: string, country: CisCountry): string {
  const clean = digits.slice(0, country.nationalLen);
  const parts: string[] = [];
  let offset = 0;
  for (const size of country.groups) {
    if (offset >= clean.length) break;
    parts.push(clean.slice(offset, offset + size));
    offset += size;
  }
  if (!parts.length) return '';
  const [a, b, c, d] = parts;
  const area = country.groups[0] ?? 0;
  if (area === 3 && country.nationalLen === 10) {
    return `(${a}${a && a.length === 3 ? ')' : ''}${b ? ` ${b}` : ''}${c ? `-${c}` : ''}${d ? `-${d}` : ''}`;
  }
  if (area === 2 && country.nationalLen === 9) {
    return `(${a}${a && a.length === 2 ? ')' : ''}${b ? ` ${b}` : ''}${c ? `-${c}` : ''}${d ? `-${d}` : ''}`;
  }
  return parts.join(' ');
}

export function phonePlaceholder(country: CisCountry): string {
  if (country.nationalLen === 10) return '(999) 999-99-99';
  if (country.nationalLen === 9) return '(99) 999-99-99';
  return 'Номер телефона';
}

export function formatE164(digits: string, country: CisCountry): string {
  return `+${country.dial}${digits.slice(0, country.nationalLen)}`;
}

export function isCompletePhone(digits: string, country: CisCountry): boolean {
  return digits.length === country.nationalLen;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEGRAM_RE = /^[A-Za-z][A-Za-z0-9_]{4,31}$/;

export function normalizeTelegram(value: string): string {
  return value.replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 32);
}

export function isValidTelegram(value: string): boolean {
  return TELEGRAM_RE.test(normalizeTelegram(value));
}

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim()) && value.trim().length <= 200;
}

export function channelLabel(channel: LeadChannel): string {
  if (channel === 'call') return 'Звонок';
  if (channel === 'max') return 'MAX';
  if (channel === 'telegram') return 'Telegram';
  return 'Почта';
}
