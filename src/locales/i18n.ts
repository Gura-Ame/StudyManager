import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import zhTW from './zh-TW/translation.json';
import ja from './ja/translation.json';
import en from './en/translation.json';

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      'zh-TW': { translation: zhTW },
      ja: { translation: ja },
      en: { translation: en },
    },
    fallbackLng: 'zh-TW',
    supportedLngs: ['zh-TW', 'ja', 'en'],
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'studymanager:lang',
    },
  });

export default i18n;
