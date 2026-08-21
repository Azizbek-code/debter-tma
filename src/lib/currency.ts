import i18n from '../i18n';

let currentCurrency: string = 'UZS';

const SUPPORTED_LOCALES: Record<string, string> = {
  uz: 'uz-UZ',
  ru: 'ru-RU',
};

function getLocale(): string {
  const lang = i18n.language || 'uz';
  return SUPPORTED_LOCALES[lang] || 'uz-UZ';
}

export function setCurrency(currency?: string): void {
  if (currency === 'UZS' || currency === 'KGS' || currency === 'USD') {
    currentCurrency = currency;
  }
}

export function getCurrency(): string {
  return currentCurrency;
}

export function currencySuffix(currency: string = currentCurrency): string {
  switch (currency) {
    case 'USD':
      return '$';
    case 'KGS':
      return 'som';
    default:
      return "so'm";
  }
}

export function formatMoneyWithCurrency(amount: number | string, currency: string = currentCurrency): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  const locale = getLocale();
  const grouped = locale.startsWith('uz')
    ? String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    : new Intl.NumberFormat(locale).format(rounded);
  if (currency === 'USD') {
    return `$${grouped}`;
  }
  return `${grouped} ${currencySuffix(currency)}`;
}
