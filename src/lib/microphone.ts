export type MicIssueReason =
  | 'unsupported_platform'
  | 'denied'
  | 'prompt'
  | 'unknown';

const DESKTOP_PLATFORMS = ['tdesktop', 'macos'];

export function isMicUnsupportedPlatform(platform?: string): boolean {
  return platform ? DESKTOP_PLATFORMS.includes(platform) : false;
}

export async function getMicPermissionState(): Promise<PermissionState | null> {
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      return status.state;
    }
  } catch {
    // permissions.query is not supported for 'microphone' in this webview
  }
  return null;
}

export async function diagnoseMicDenial(platform?: string): Promise<MicIssueReason> {
  if (isMicUnsupportedPlatform(platform)) return 'unsupported_platform';

  const state = await getMicPermissionState();
  if (state === 'denied') return 'denied';

  if (state === 'prompt') return 'prompt';
  if (state === 'granted') return 'unknown';

  return 'unknown';
}

export function getTelegramPlatform(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.Telegram?.WebApp?.platform;
}
