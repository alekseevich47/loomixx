export type TBankOfferId = 'installment' | 'cashback';

export type TBankOffer = {
  id: TBankOfferId;
  title: string;
  image: string;
  alt: string;
  summary: string;
  details: string[];
  link?: { href: string; label: string };
};

export type TBankDoc = { href: string; label: string };

const ASSET_BASE = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');

export const TBANK_INSTALLMENT_PATH = '/rassrochka';

export const TBANK_DISCLAIMER =
  'Рассрочку и кэшбэк предоставляет АО «ТБанк» по своим правилам; одобрение, сроки и итоговые условия определяет банк. Информация не является публичной офертой (ст. 3 ФЗ-38).';

/** Обязательный дисклеймер Т-Банка для партнёров (353-ФЗ, без изменений формулировки). */
export const TBANK_INSTALLMENT_DISCLAIMER =
  'Рассрочка — это форма кредита с оплатой товаров или услуг несколькими частями, при котором проценты по кредиту частично или полностью компенсирует продавец. Пос‑кредит (заем) — форма кредита (займа), предоставленная непосредственно в точке продаж или на сайте интернет-магазина. Минимальная сумма — 3 000 ₽, максимальная сумма — 500 000 ₽. Срок предоставления — от 3 до 36 месяцев. Ваш тариф и размер ежемесячного платежа будут определены по результатам рассмотрения заявки. Условия АО «ТБанк» и ООО МФК «Т‑Финанс».';

export const TBANK_DOCS: TBankDoc[] = [
  {
    href: 'https://acdn.tinkoff.ru/static/documents/docs-all-about-installment-terms.pdf',
    label: 'Всё об условиях рассрочки',
  },
  {
    href: 'https://acdn.tinkoff.ru/static/documents/docs-credit-and-installment-conditions.pdf',
    label: 'Условия рассрочки и кредита',
  },
  {
    href: 'https://acdn.tinkoff.ru/static/documents/b5802475-a663-4ac2-90b3-aeb7781df0a9.pdf',
    label: 'Общие условия договора потребительского займа (353-ФЗ)',
  },
  {
    href: 'https://acdn.tinkoff.ru/static/documents/tinkoff-credit-broker-integration-guidebook.pdf',
    label: 'Материалы Т-Банка для размещения информации о рассрочке',
  },
];

export function isTbankPdfUrl(href: string) {
  try {
    const url = new URL(href);
    return (
      url.protocol === 'https:' &&
      url.hostname === 'acdn.tinkoff.ru' &&
      url.pathname.startsWith('/static/documents/') &&
      url.pathname.endsWith('.pdf') &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export const TBANK_OFFERS: TBankOffer[] = [
  {
    id: 'installment',
    title: 'Рассрочка от Т-Банка',
    image: `${ASSET_BASE}assets/tbank/installment.webp`,
    alt: 'Рассрочка от Т-Банка',
    summary: 'Мы сотрудничаем с банком «Т-Банк».',
    details: [],
    link: { href: TBANK_INSTALLMENT_PATH, label: 'Подробнее по условиям рассрочки' },
  },
  {
    id: 'cashback',
    title: 'Кэшбэк 20% от Т-Банка',
    image: `${ASSET_BASE}assets/tbank/cashback.webp`,
    alt: 'Кэшбэк 20% от Т-Банка',
    summary: 'Клиенты Т-Банка получают кэшбэк 20% при оплате услуг Loomixx картой Т-Банка.',
    details: [
      'Оплатите разработку сайта, мини-приложения или другого продукта картой Т-Банка — банк вернёт 20% от суммы покупки кэшбэком.',
      'Перед оплатой проверьте предложение в приложении Т-Банка в разделе «Кэшбэк и бонусы»: там указаны актуальные условия, лимит и срок начисления кэшбэка. Время акции ограничено.',
    ],
  },
];
