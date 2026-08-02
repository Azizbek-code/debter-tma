import { useState } from 'react';
import { hapticImpact } from '../lib/telegram';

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
    icon: 'smart_toy',
    color: 'bg-amber-500',
    title: "AI yordamchi",
    description: "Statistika, tahlil va maslahatlar — sun'iy intellekt sizga yordam beradi.",
  },
];

function OnboardingPage({ onComplete }: OnboardingProps) {
  const [current, setCurrent] = useState(0);

  function next() {
    hapticImpact('light');
    if (current < slides.length - 1) {
      setCurrent(current + 1);
    } else {
      localStorage.setItem('onboarding_done', '1');
      onComplete();
    }
  }

  function skip() {
    localStorage.setItem('onboarding_done', '1');
    onComplete();
  }

  const slide = slides[current];
  const isLast = current === slides.length - 1;

  return (
    <div className="fixed inset-0 z-[100] bg-white dark:bg-dark-bg flex flex-col">
      {/* Skip */}
      <div className="flex justify-end p-5">
        {!isLast && (
          <button
            onClick={skip}
            className="text-[14px] font-medium text-text-hint active:scale-[0.97] transition-transform"
          >
            O'tkazish
          </button>
        )}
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
          {isLast ? "Boshlash" : "Davom etish"}
        </button>
      </div>
    </div>
  );
}

export default OnboardingPage;
