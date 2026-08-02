import { useState } from 'react';
import { hapticImpact, hapticNotification } from '../lib/telegram';
import { api } from '../lib/api';
import { formatPhoneInput } from '../lib/phone';

interface OnboardingProps {
  onComplete: () => void;
}

const slides = [
  {
    icon: 'account_balance_wallet',
    color: 'bg-primary',
    title: "Qarzlarni oson boshqaring",
    description: "Barcha qarz va to'lovlarni bir joyda kuzating. Hech narsa unutilmaydi.",
  },
  {
    icon: 'mic',
    color: 'bg-emerald-500',
    title: "Ovoz bilan yozing",
    description: "\"Anvardan 50 ming qarz\" — shunchaki gapiring, biz yozib olamiz.",
  },
  {
    icon: 'document_scanner',
    color: 'bg-violet-500',
    title: "Chek va daftarni skanerlang",
    description: "Kamerani yo'naltiring — AI avtomatik ma'lumotni ajratib oladi.",
  },
  {
    icon: 'notifications_active',
    color: 'bg-amber-500',
    title: "Qarzdorlarga eslatma",
    description: "Telegram orqali avtomatik eslatma yuboring — ular darhol bilishadi.",
  },
];

function OnboardingPage({ onComplete }: OnboardingProps) {
  const [current, setCurrent] = useState(0);
  const [showRegister, setShowRegister] = useState(false);
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function next() {
    hapticImpact('light');
    if (current < slides.length - 1) {
      setCurrent(current + 1);
    } else {
      setShowRegister(true);
    }
  }

  function skip() {
    if (!showRegister) {
      setShowRegister(true);
      return;
    }
    finish();
  }

  function finish() {
    localStorage.setItem('onboarding_done', '1');
    onComplete();
  }

  async function handleRegister() {
    if (!name.trim()) {
      setError("Ismingizni kiriting");
      return;
    }

    setSaving(true);
    setError('');
    try {
      await api.updateProfile({
        full_name: name.trim(),
        phone: phone.trim() || undefined,
      });
      hapticNotification('success');
      finish();
    } catch {
      finish();
    } finally {
      setSaving(false);
    }
  }

  if (showRegister) {
    return (
      <div className="fixed inset-0 z-[100] bg-white dark:bg-dark-bg flex flex-col">
        <div className="flex justify-end p-5">
          <button
            onClick={finish}
            className="text-[14px] font-medium text-text-hint active:scale-[0.97] transition-transform"
          >
            Keyinroq
          </button>
        </div>

        <div className="flex-1 flex flex-col justify-center px-8 animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
            <span className="material-symbols-outlined text-primary text-3xl fill-1">person</span>
          </div>

          <h1 className="text-[24px] font-bold text-text-primary dark:text-white leading-tight">
            Ma'lumotlaringiz
          </h1>
          <p className="text-[14px] text-text-hint mt-2 leading-relaxed">
            Ismingiz va raqamingizni kiriting — mijozlaringiz sizni taniy oladi
          </p>

          <div className="mt-8 space-y-4">
            <div>
              <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">
                Ism <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => { setName(e.target.value); setError(''); }}
                placeholder="Ismingiz"
                autoFocus
                className="w-full h-13 mt-1.5 px-4 rounded-xl bg-surface-card dark:bg-dark-card text-[16px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            <div>
              <label className="text-[12px] font-medium text-text-hint uppercase tracking-wider">Telefon raqam</label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                placeholder="+998 90 123 45 67"
                className="w-full h-13 mt-1.5 px-4 rounded-xl bg-surface-card dark:bg-dark-card text-[16px] text-text-primary dark:text-white outline-none focus:ring-2 focus:ring-primary/20 transition-all"
              />
              <p className="text-[12px] text-text-hint mt-1.5">Qarzdorlaringizga eslatma yuborish uchun kerak</p>
            </div>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 text-error">
              <span className="material-symbols-outlined text-sm">error</span>
              <span className="text-[13px] font-medium">{error}</span>
            </div>
          )}
        </div>

        <div className="px-8 pb-12">
          <button
            onClick={handleRegister}
            disabled={saving}
            className="w-full py-4 bg-primary text-white font-semibold text-[16px] rounded-2xl shadow-button active:scale-[0.97] transition-transform disabled:opacity-50"
          >
            {saving ? "Saqlanmoqda..." : "Boshlash"}
          </button>
        </div>
      </div>
    );
  }

  const slide = slides[current];

  return (
    <div className="fixed inset-0 z-[100] bg-white dark:bg-dark-bg flex flex-col">
      {/* Skip */}
      <div className="flex justify-end p-5">
        <button
          onClick={skip}
          className="text-[14px] font-medium text-text-hint active:scale-[0.97] transition-transform"
        >
          O'tkazish
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-8 animate-fade-in" key={current}>
        <div className={`w-28 h-28 rounded-[32px] ${slide.color} flex items-center justify-center shadow-elevated mb-8`}>
          <span className="material-symbols-outlined text-white text-5xl fill-1">{slide.icon}</span>
        </div>
        <h1 className="text-[24px] font-bold text-text-primary dark:text-white text-center leading-tight">
          {slide.title}
        </h1>
        <p className="text-[15px] text-text-hint text-center mt-3 max-w-[280px] leading-relaxed">
          {slide.description}
        </p>
      </div>

      {/* Bottom */}
      <div className="px-8 pb-12 space-y-5">
        {/* Dots */}
        <div className="flex justify-center gap-2">
          {slides.map((_, idx) => (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === current ? 'w-7 bg-primary' : 'w-2 bg-text-hint/20'
              }`}
            />
          ))}
        </div>

        {/* Button */}
        <button
          onClick={next}
          className="w-full py-4 bg-primary text-white font-semibold text-[16px] rounded-2xl shadow-button active:scale-[0.97] transition-transform"
        >
          Davom etish
        </button>
      </div>
    </div>
  );
}

export default OnboardingPage;
