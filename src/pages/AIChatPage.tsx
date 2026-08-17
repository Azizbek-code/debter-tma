import { useState, useRef, useEffect, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { api, PendingChatAction, handleLimitError } from '../lib/api';
import { formatMoney } from '../lib/format';
import { currencySuffix } from '../lib/currency';
import { FirstVisitHint } from '../components/ui';

interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  action?: PendingChatAction | null;
}

const AMOUNT_RE = /(\d[\d\s]{0,12}\d|\d)/g;

function renderRichText(text: string): ReactNode {
  const parts = text.split(AMOUNT_RE);
  return parts.map((part, i) =>
    part && AMOUNT_RE.test(part)
      ? <strong key={i} className="font-bold text-primary tabular-nums">{part}</strong>
      : <span key={i}>{part}</span>
  );
}

function AIChatPage() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function sendMessage(message: string) {
    if (!message.trim() || loading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: message.trim() }]);
    setLoading(true);

    try {
      const response = await api.chat(message.trim());
      setMessages(prev => [...prev, { role: 'ai', text: response.reply, action: response.action }]);
    } catch (err) {
      if (handleLimitError(err)) return;
      setMessages(prev => [...prev, { role: 'ai', text: t('aiChat.error') }]);
    } finally {
      setLoading(false);
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  const quickPrompts = [
    t('aiChat.quickPrompt1'),
    t('aiChat.quickPrompt2'),
    t('aiChat.quickPrompt3'),
    t('aiChat.quickPrompt4'),
  ];

  const lastAiAction = messages.length > 0 ? messages[messages.length - 1].action : null;
  const showConfirmCard = !loading && !!lastAiAction;

  return (
    <div className="flex flex-col h-[calc(100dvh-8rem)]">
      {/* AI Welcome */}
      {messages.length === 0 && (
        <div className="px-5 pt-5 pb-2 space-y-3">
          <FirstVisitHint pageKey="ai" text={t('hints.ai')} />
          <div className="bg-white dark:bg-dark-card rounded-2xl p-5 flex items-center gap-4 shadow-card">
            <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-white text-xl fill-1">smart_toy</span>
            </div>
            <div>
              <h3 className="font-bold text-[16px] text-text-primary dark:text-white">{t('aiChat.title')}</h3>
              <p className="text-[12px] text-text-hint mt-0.5">{t('aiChat.subtitle')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
          >
            {msg.role === 'ai' && (
              <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center mr-2 mt-1 shrink-0">
                <span className="material-symbols-outlined text-white text-sm fill-1">smart_toy</span>
              </div>
            )}
            <div className={`max-w-[80%] ${msg.role === 'ai' ? 'flex flex-col items-start' : ''}`}>
              <div
                className={`px-4 py-3 rounded-2xl text-[14px] leading-relaxed whitespace-pre-line ${
                  msg.role === 'user'
                    ? 'bg-primary text-white rounded-br-md'
                    : 'bg-surface-card dark:bg-dark-card text-text-primary dark:text-white rounded-bl-md'
                }`}
              >
                {renderRichText(msg.text)}
              </div>

              {/* Confirmation card for the latest pending action */}
              {msg.action && msg.role === 'ai' && idx === messages.length - 1 && (
                <div className="mt-2 w-full rounded-2xl bg-primary/5 dark:bg-primary/10 border border-primary/20 p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary text-2xl fill-1 mt-0.5">
                      {msg.action.type === 'delete_debt' ? 'delete_forever' : 'check_circle'}
                    </span>
                    <div className="flex-1">
                      <p className="text-[12px] text-text-hint font-medium uppercase tracking-wider">
                        {msg.action.type === 'delete_debt' ? t('aiChat.confirmDelete') : t('aiChat.confirmClose')}
                      </p>
                      <p className="text-[15px] font-bold text-text-primary dark:text-white mt-1">{msg.action.customer_name}</p>
                      <p className="text-[22px] font-extrabold text-primary tabular-nums mt-1">
                        {formatMoney(msg.action.amount)} <span className="text-[13px] font-semibold">{currencySuffix()}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => sendMessage('Ha')}
                      className="flex-1 py-3 rounded-xl bg-primary text-white font-semibold text-[14px] shadow-button active:scale-[0.97] transition-transform flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-lg">check</span>
                      {t('aiChat.confirmYes')}
                    </button>
                    <button
                      onClick={() => sendMessage('Yo\'q')}
                      className="flex-1 py-3 rounded-xl bg-surface-card dark:bg-dark-input text-text-secondary font-medium text-[14px] active:scale-[0.97] transition-transform flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-lg">close</span>
                      {t('aiChat.confirmNo')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start animate-fade-in">
            <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center mr-2 mt-1 shrink-0">
              <span className="material-symbols-outlined text-white text-sm fill-1">smart_toy</span>
            </div>
            <div className="bg-surface-card dark:bg-dark-card px-4 py-3.5 rounded-2xl rounded-bl-md">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 rounded-full bg-text-hint/50 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-text-hint/50 animate-bounce [animation-delay:0.1s]" />
                <div className="w-2 h-2 rounded-full bg-text-hint/50 animate-bounce [animation-delay:0.2s]" />
              </div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Quick Prompts */}
      {messages.length === 0 && (
        <div className="px-5 pb-2">
          <p className="text-[10px] text-text-hint font-medium uppercase tracking-wider mb-2">{t('aiChat.quickPromptsLabel')}</p>
          <div className="grid grid-cols-2 gap-2">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => { setInput(prompt); }}
                className="px-3 py-3 bg-white dark:bg-dark-card rounded-2xl text-[12px] font-medium text-text-primary dark:text-white text-left shadow-card border border-border/30 dark:border-dark-border/30 active:scale-[0.97] transition-transform leading-snug"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSend} className="px-5 pb-4 pt-3 border-t border-border/30 dark:border-dark-border/30 bg-white/80 dark:bg-dark-bg/80 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('aiChat.inputPlaceholder')}
            className="flex-1 h-12 px-5 rounded-4xl bg-surface-muted dark:bg-dark-input text-[14px] text-text-primary dark:text-white placeholder:text-text-hint outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="submit"
            aria-label={t('aiChat.send')}
            disabled={loading || !input.trim()}
            className="w-12 h-12 rounded-full bg-surface-muted dark:bg-dark-input text-text-secondary dark:text-white flex items-center justify-center disabled:opacity-30 active:scale-[0.97] transition-transform"
          >
            <span className="material-symbols-outlined fill-1 text-xl">send</span>
          </button>
        </div>
        {showConfirmCard && (
          <p className="text-[12px] text-text-hint mt-2 text-center">{t('aiChat.confirmHint')}</p>
        )}
      </form>
    </div>
  );
}

export default AIChatPage;
