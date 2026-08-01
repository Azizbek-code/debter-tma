import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import uz from './uz.json';
import ru from './ru.json';

const savedLang = localStorage.getItem('app_language') || 'ru';

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: uz },
    ru: { translation: ru },
  },
  lng: savedLang,
  fallbackLng: 'ru',
  interpolation: {
    escapeValue: false,
  },
});

export function changeLanguage(lang: string) {
  localStorage.setItem('app_language', lang);
  i18n.changeLanguage(lang);
}

export default i18n;
