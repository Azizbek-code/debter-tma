import i18n from '../i18n';
import { formatMoneyWithCurrency as formatMoneyWithCurrencyImpl } from './currency';

const SUPPORTED_LOCALES: Record<string, string> = {
  uz: 'uz-UZ',
  ru: 'ru-RU',
};

function getLocale(): string {
  const lang = i18n.language || 'uz';
  return SUPPORTED_LOCALES[lang] || 'uz-UZ';
}

export function formatMoney(amount: number | string): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  const locale = getLocale();
  // For Uzbek locale prefer dot as thousands separator for readability
  if (locale.startsWith('uz')) {
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  return new Intl.NumberFormat(locale).format(rounded);
}

export function formatMoneyWithCurrency(amount: number | string, currency?: string): string {
  return formatMoneyWithCurrencyImpl(amount, currency);
}

export function formatDate(dateStr: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(getLocale(), options || { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  // Include day, month, year and time for full timestamp
  return date.toLocaleString(getLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeDay(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfDate) / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return i18n.t('customerDetail.today');
  if (diffDays === 1) return i18n.t('customerDetail.yesterday');
  if (diffDays < 7) return i18n.t('customerDetail.daysAgo', { days: diffDays });
  return date.toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });
}

export function formatCompactNumber(amount: number | string): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (!Number.isFinite(value)) return '0';
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString(getLocale(), { maximumFractionDigits: 1 })}M`;
  if (value >= 1_000) return `${(value / 1_000).toLocaleString(getLocale(), { maximumFractionDigits: 0 })}k`;
  return String(value);
}
