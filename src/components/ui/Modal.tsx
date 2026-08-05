import { ReactNode, useEffect, useRef } from 'react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  labelledBy?: string;
}

function Modal({ open, onClose, title, children, footer, labelledBy }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);

    const panel = panelRef.current;
    const focusables = panel?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusables?.[0]?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className="w-full max-w-lg bg-white dark:bg-dark-bg rounded-t-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto animate-slide-up outline-none"
      >
        {title && (
          <div className="flex items-center justify-between pb-3">
            <h3 id={labelledBy} className="font-bold text-lg text-text-primary dark:text-white">
              {title}
            </h3>
            <button
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 flex items-center justify-center rounded-xl text-text-hint hover:bg-surface-card dark:hover:bg-dark-input active:scale-[0.97] transition-all"
            >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
          )}
          {children}
          {footer}
        </div>
      </div>
    );
  }

export default Modal;
