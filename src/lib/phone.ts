const COUNTRY_CODE = '+998';

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatPhoneInput(value: string): string {
  let d = digitsOnly(value);
  if (!d) return '';

  if (d.startsWith('998')) d = d.slice(3);
  if (d.startsWith('8') && d.length === 10) d = d.slice(1);
  if (d.length > 9) d = d.slice(0, 9);

  let result = COUNTRY_CODE;
  if (d.length > 0) result += ' ' + d.slice(0, 2);
  if (d.length > 2) result += ' ' + d.slice(2, 5);
  if (d.length > 5) result += ' ' + d.slice(5, 7);
  if (d.length > 7) result += ' ' + d.slice(7, 9);
  return result;
}

export function formatPhoneDisplay(value: string): string {
  if (!value) return '';
  if (value.trim() === COUNTRY_CODE) return COUNTRY_CODE;
  return formatPhoneInput(value);
}
