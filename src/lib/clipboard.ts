export async function writeText(text: string): Promise<void> {
  if (!text) return Promise.resolve();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
  } catch (err) {
    // fall through to legacy method
  }

  // Fallback for environments without clipboard API (WebView, older browsers)
  return new Promise((resolve, reject) => {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      textarea.style.top = '0';
      textarea.setAttribute('aria-hidden', 'true');
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) resolve();
      else reject(new Error('Copy command failed'));
    } catch (e) {
      reject(e instanceof Error ? e : new Error('Copy failed'));
    }
  });
}

export default writeText;
