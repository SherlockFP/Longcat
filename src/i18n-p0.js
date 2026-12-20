// EN + TR strings for the R26 P0 trust fixes (qa/codex-r26-review.md 6A / 6B): a hint is paid only with a proven
// winning line, a lost bench sells only the seats that save it.
import { addStrings } from './i18n.js';

addStrings({
  en: {
    hintLost: 'No move wins from here. Undo a move first (the hint was not used)',
    hintLostNoUndo: 'No move wins from here. Retry the level (the hint was not used)',
    hintUnsure: 'No sure winning move found (the hint was not used)',
    seatNoHelp: 'Extra seats cannot save this run: take a move back or retry',
    extraSeats: '+{n} seats',
    seatsShort: '+{k} seats {n} (you have {h})',
  },
  tr: {
    hintLost: 'Buradan kazandıran hamle yok. Önce bir hamleyi geri al (ipucu kullanılmadı)',
    hintLostNoUndo: 'Buradan kazandıran hamle yok. Bölümü yeniden dene (ipucu kullanılmadı)',
    hintUnsure: 'Kesin kazandıran bir hamle bulunamadı (ipucu kullanılmadı)',
    seatNoHelp: 'Ek minder bu turu kurtaramaz: bir hamleyi geri al ya da yeniden dene',
    extraSeats: '+{n} minder',
    seatsShort: '+{k} minder {n} (sende {h})',
  },
});
