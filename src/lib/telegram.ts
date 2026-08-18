declare global {
  interface Window {
    Telegram?: {
      WebApp: TelegramWebApp;
    };
  }
}

interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    start_param?: string;
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  ready: () => void;
  expand: () => void;
  close: () => void;
  enableClosingConfirmation: () => void;
  disableClosingConfirmation: () => void;
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    setText: (text: string) => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
  };
  BackButton: {
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
  };
  HapticFeedback: {
    impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
    notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
    selectionChanged: () => void;
  };
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  onEvent: (eventType: string, callback: () => void) => void;
  offEvent: (eventType: string, callback: () => void) => void;
}

const tg = window.Telegram?.WebApp;

export function isTelegramWebApp(): boolean {
  return !!tg;
}

export function getPlatform(): string | undefined {
  return tg?.platform;
}

export function initTelegram(): void {
  if (tg) {
    tg.ready();
    tg.expand();
    tg.enableClosingConfirmation();

    // For development: if no initData, use test data
    if (!tg.initData) {
      console.warn('No initData found, using test data for development');
      const testData = new URLSearchParams({
        user: JSON.stringify({
          id: 8567714899,
          first_name: 'Uzgenboyev',
          last_name: '',
          username: 'archai_biz',
          language_code: 'en',
          allows_write_to_pm: true
        }),
        auth_date: Math.floor(Date.now() / 1000).toString(),
        hash: 'test_hash_development_only'
      }).toString();
      (tg as any).initData = testData;
      console.log('Test initData set:', testData.substring(0, 50) + '...');
    }
  }
}

export function hapticImpact(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'medium'): void {
  try {
    tg?.HapticFeedback?.impactOccurred(style);
  } catch {
    // Haptic not available
  }
}

export function hapticNotification(type: 'error' | 'success' | 'warning'): void {
  try {
    tg?.HapticFeedback?.notificationOccurred(type);
  } catch {
    // Haptic not available
  }
}

export function hapticSelection(): void {
  try {
    tg?.HapticFeedback?.selectionChanged();
  } catch {
    // Haptic not available
  }
}

export function closeTelegram(): void {
  tg?.close();
}

export function openLink(url: string): void {
  try {
    if (tg) {
      tg.openLink(url);
    } else {
      window.open(url, '_blank', 'noopener');
    }
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

export function getUserName(): string {
  const user = tg?.initDataUnsafe?.user;
  if (!user) return 'Foydalanuvchi';
  return user.first_name + (user.last_name ? ` ${user.last_name}` : '');
}

export function getColorScheme(): 'light' | 'dark' {
  return tg?.colorScheme || 'light';
}

let currentBackButtonCallback: (() => void) | null = null;

export function showBackButton(callback: () => void): void {
  if (tg?.BackButton) {
    if (currentBackButtonCallback) {
      tg.BackButton.offClick(currentBackButtonCallback);
    }
    currentBackButtonCallback = callback;
    tg.BackButton.onClick(callback);
    tg.BackButton.show();
  }
}

export function hideBackButton(): void {
  if (tg?.BackButton) {
    if (currentBackButtonCallback) {
      tg.BackButton.offClick(currentBackButtonCallback);
      currentBackButtonCallback = null;
    }
    tg.BackButton.hide();
  }
}

export default tg;
