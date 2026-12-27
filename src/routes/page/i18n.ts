// Strings that the checking-page designer needs beyond the legacy keys in src/locales.
import i18n from '@/lib/i18n'

const en = {
  page: {
    tabs: {
      texts: 'Texts',
      look: 'Look',
      mascot: 'Mascot and images',
      progress: 'Progress and timing',
      languages: 'Languages',
      advanced: 'Custom CSS',
    },
    slot: {
      uploading: 'Uploading…',
    },
  },
}

const ru = {
  page: {
    tabs: {
      texts: 'Тексты',
      look: 'Оформление',
      mascot: 'Маскот и изображения',
      progress: 'Прогресс и тайминги',
      languages: 'Языки',
      advanced: 'Свой CSS',
    },
    slot: {
      uploading: 'Загрузка…',
    },
  },
}

const uk = {
  page: {
    tabs: {
      texts: 'Тексти',
      look: 'Оформлення',
      mascot: 'Маскот і зображення',
      progress: 'Прогрес і таймінги',
      languages: 'Мови',
      advanced: 'Власний CSS',
    },
    slot: {
      uploading: 'Завантаження…',
    },
  },
}

i18n.addResourceBundle('en', 'translation', en, true, false)
i18n.addResourceBundle('ru', 'translation', ru, true, false)
i18n.addResourceBundle('uk', 'translation', uk, true, false)
