import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';

interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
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

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const message = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: message }]);
    setLoading(true);

    try {
      const response = await api.chat(message);
      setMessages(prev => [...prev, { role: 'ai', text: response.reply }]);
    } catch {
      setMessages(prev => [...prev, { role: 'ai', text: t('aiChat.error') }]);
    } finally {
      setLoading(false);
    }
  }

  const quickPrompts = [
    t('aiChat.quickPrompt1'),
    t('aiChat.quickPrompt2'),
    t('aiChat.quickPrompt3'),
    t('aiChat.quickPrompt4'),
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* AI Welcome */}
      {messages.length === 0 && (
        <div className="px-5 pt-5 pb-2">
          <div className="bg-gradient-to-br from-primary/15 to-primary/5 dark:from-primary/20 dark:to-primary/5 border border-primary/20 rounded-2xl p-5 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-primary flex items-center justify-center shrink-0 shadow-button">
              <span className="material-symbols-outlined text-white text-2xl fill-1">smart_toy</span>
            </div>
            <div>
              <h3 className="font-bold text-[17px] text-text-primary dark:text-white">{t('aiChat.title')}</h3>
              <p className="text-[13px] text-text-hint mt-1 leading-relaxed">{t('aiChat.subtitle')}</p>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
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
            <div
              className={`max-w-[80%] px-4 py-3 rounded-2xl text-[14px] leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-white rounded-br-md'
                  : 'bg-surface-card dark:bg-dark-card text-text-primary dark:text-white rounded-bl-md'
              }`}
            >
              {msg.text}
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
          <p className="text-[12px] text-text-hint font-medium uppercase tracking-wider mb-2">{t('aiChat.quickPromptsLabel')}</p>
          <div className="grid grid-cols-2 gap-2">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => { setInput(prompt); }}
                className="px-3 py-3 bg-white dark:bg-dark-card rounded-xl text-[13px] font-medium text-text-primary dark:text-white text-left shadow-card border border-border/20 dark:border-dark-border/20 active:scale-[0.97] transition-transform leading-snug"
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
            className="flex-1 h-11 px-4 rounded-xl bg-surface-card dark:bg-dark-card text-[14px] text-text-primary dark:text-white placeholder:text-text-hint outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="submit"
            aria-label={t('aiChat.send')}
            disabled={loading || !input.trim()}
            className="w-11 h-11 rounded-xl bg-primary text-white flex items-center justify-center disabled:opacity-30 active:scale-[0.97] transition-transform"
          >
            <span className="material-symbols-outlined fill-1 text-xl">send</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default AIChatPage;
