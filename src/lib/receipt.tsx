import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import QRCode from 'qrcode';
import { api, Customer } from './api';
import { openLink } from './telegram';
import { ReceiptData, ReceiptTemplate, ReceiptItem } from '../components/ReceiptTemplate';

export interface ProfileInfo {
  full_name?: string;
  phone?: string;
  business_name?: string;
  currency?: string;
}

export interface ReceiptSendResult {
  mode: 'bot' | 'share';
  imageUrl?: string;
}

let fontsReady: Promise<unknown> | null = null;

/**
 * Render the digital receipt template into a high-res PNG blob (scale 2).
 * Runs fully client-side to keep server costs at zero.
 */
export async function renderReceiptToPng(data: ReceiptData): Promise<Blob> {
  try {
    if (!fontsReady) fontsReady = document.fonts ? document.fonts.ready : null;
    if (fontsReady) await fontsReady;
  } catch {
    // font loading is best-effort
  }

  const host = document.createElement('div');
  host.style.position = 'absolute';
  host.style.left = '-9999px';
  host.style.top = '0';
  host.style.zIndex = '-9999';
  host.style.pointerEvents = 'none';
  document.body.appendChild(host);

  const root = createRoot(host);
  root.render(<ReceiptTemplate data={data} />);

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

  try {
    const el = host.firstElementChild as HTMLElement | null;
    if (!el) throw new Error('Chek sahifasi yaratilmadi');

    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG yaratishda xatolik'))), 'image/png');
    });
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}

export async function makeQrDataUrl(value: string): Promise<string | undefined> {
  try {
    return await QRCode.toDataURL(value, {
      margin: 1,
      width: 128,
      color: { dark: '#111111', light: '#ffffff' },
    });
  } catch {
    return undefined;
  }
}

export function formatMoney(amount: number): string {
  return new Intl.NumberFormat('uz-UZ').format(amount);
}

export function formatReceiptDate(date: Date = new Date()): string {
  return date.toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generateReceiptId(): string {
  const now = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `R-${now}-${rand}`;
}

export function buildShareLinks(imageUrl: string, text: string): { telegram: string; whatsapp: string } {
  return {
    telegram: `https://t.me/share/url?url=${encodeURIComponent(imageUrl)}&text=${encodeURIComponent(text)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text}\n${imageUrl}`)}`,
  };
}

export interface SendDigitalReceiptInput {
  customer: Customer;
  profile: ProfileInfo;
  totalLabel: string;
  items: ReceiptItem[];
  amount: number;
  status?: string;
  statusColor?: string;
  botMessage?: string;
  shareText?: string;
}

/**
 * The full "Automatic Digital Receipt (IOU) + Reminder" flow.
 *
 * Scenario A (customer linked to the bot): the PNG is uploaded to the backend,
 * which delivers it to the customer's Telegram chat via the bot. The shopkeeper
 * sees only a success message.
 *
 * Scenario B (not linked): the PNG is uploaded to get a public URL and the TMA
 * opens the Telegram/WhatsApp share sheet pre-filled with text + receipt preview.
 * The shopkeeper just taps Send.
 */
export async function sendDigitalReceipt(input: SendDigitalReceiptInput): Promise<ReceiptSendResult> {
  const shopName = input.profile.business_name || input.profile.full_name || "Do'kon";
  const qrDataUrl = await makeQrDataUrl('https://debter.uz');

  const data: ReceiptData = {
    shopName,
    ownerName: input.profile.full_name || undefined,
    ownerPhone: input.profile.phone || undefined,
    customerName: input.customer.name,
    date: formatReceiptDate(),
    items: input.items,
    total: input.amount,
    totalLabel: input.totalLabel,
    status: input.status,
    statusColor: input.statusColor,
    qrDataUrl,
    receiptId: generateReceiptId(),
    brandUrl: 'debter.uz',
  };

  const png = await renderReceiptToPng(data);

  if (input.customer.is_linked) {
    try {
      await api.sendReceipt(input.customer.id, png, input.botMessage);
      return { mode: 'bot' };
    } catch {
      // Link may have been removed — fall through to the share flow.
    }
  }

  const { url } = await api.uploadReceipt(png);
  return { mode: 'share', imageUrl: url };
}

/** Open a share target (Telegram / WhatsApp) with the receipt link preview. */
export function openReceiptShare(link: string): void {
  openLink(link);
}
