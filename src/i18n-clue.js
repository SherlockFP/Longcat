// EN + TR strings for R21's free clue after two fails of the same level (src/ui/clue.js).
import { addStrings } from './i18n.js';

addStrings({
  en: {
    clue1: 'Free the {c} cat first: it blocks the {c2} cat.',
    clueN: 'Free the {c} cat first: it blocks {n} other cats.',
    clue0: 'Start with the {c} cat: the way through begins there.',
    clueX: 'Close',
    col_0: 'orange', col_1: 'blue', col_2: 'pink', col_3: 'green', col_4: 'purple', col_5: 'mint', col_6: 'yellow', col_7: 'red',
  },
  tr: {
    clue1: 'Önce {c} kediyi çıkar: {c2} kediyi engelliyor.',
    clueN: 'Önce {c} kediyi çıkar: {n} kediyi daha engelliyor.',
    clue0: '{c} kediyle başla: çözüm oradan açılıyor.',
    clueX: 'Kapat',
    col_0: 'turuncu', col_1: 'mavi', col_2: 'pembe', col_3: 'yeşil', col_4: 'mor', col_5: 'nane', col_6: 'sarı', col_7: 'kırmızı',
  },
});
