import { useRef, useState } from 'react';
import { api, Customer } from './api';
import { ProfileInfo, sendDigitalReceipt } from './receipt';
import { ReceiptItem } from '../components/ReceiptTemplate';
import { setCurrency } from './currency';

export interface ReceiptFlowState {
  generating: boolean;
  mode: 'bot' | 'share' | null;
  imageUrl?: string;
  shareText?: string;
}

export interface SendReceiptInput {
  customer: Customer;
  totalLabel: string;
  items: ReceiptItem[];
  amount: number;
  status?: string;
  statusColor?: string;
  botMessage?: (profile: ProfileInfo) => string;
  shareText?: (profile: ProfileInfo) => string;
}

/**
 * Shared automation for the "Digital Receipt (IOU) + Reminder" flow.
 *
 * Generates the receipt image on the client (html2canvas), then either:
 *  - Scenario A: delivers it to a linked customer via the Telegram bot
 *  - Scenario B: uploads it for a public URL and hands the share links to the page
 */
export function useDigitalReceipt() {
  const [state, setState] = useState<ReceiptFlowState>({ generating: false, mode: null });
  const profileRef = useRef<ProfileInfo | null>(null);

  async function ensureProfile(): Promise<ProfileInfo> {
    if (profileRef.current) return profileRef.current;
    try {
      profileRef.current = await api.getProfile();
      if (profileRef.current?.currency) setCurrency(profileRef.current.currency);
    } catch {
      profileRef.current = {};
    }
    return profileRef.current as ProfileInfo;
  }

  async function send(input: SendReceiptInput): Promise<boolean> {
    setState({ generating: false, mode: null });
    try {
      const profile = await ensureProfile();
      const botMessage = input.botMessage ? input.botMessage(profile) : undefined;
      let shareText = input.shareText ? input.shareText(profile) : undefined;

      // Append the personal bot invite link so the customer can bind their
      // Telegram account and see the debt inside the bot (central profile).
      if (shareText) {
        const invite = await api.createInvite(input.customer.id).catch(() => null);
        if (invite) {
          shareText += `\n\n🤖 Qarzingizni Debter botda ko'rish uchun:\n${invite.link}`;
        }
      }

      const result = await sendDigitalReceipt({ ...input, profile, botMessage, shareText });
      setState({ generating: false, mode: result.mode, imageUrl: result.imageUrl, shareText });
      return true;
    } catch (err) {
    setState({ generating: true, mode: null });
      throw err;
    }
  }

  function reset(): void {
    setState({ generating: false, mode: null });
  }

  return { ...state, send, reset };
}
