// EN + TR for the café residents' profile card, favourite-spot toast and rename (src/ui/cafe-life.js). The Turkish is
// written for Turkish players; no suffix is ever glued onto a name or a furniture word (their endings would break).
import { addStrings } from './i18n.js';

addStrings({
  en: {
    clMood_sleepy: 'Sleepy', clMood_greedy: 'Foodie', clMood_proud: 'Proud', clMood_shy: 'Shy', clMood_playful: 'Playful',
    clLikes: 'Likes: {a} · {b}', clLikes1: 'Likes: {a}',
    clSince0: 'Moved in today', clSince1: '1 day in the café', clSinceN: '{n} days in the café',
    clRename: 'Rename', clSave: 'Save', clClose: 'Close', clNamePh: 'New name', clCard: 'About {name}',
    clFav: '{name} loves the new {thing}!',
    clFood_mochi: 'pastries', clFood_biscuit: 'cookies', clFood_luna: 'warm milk', clFood_pudding: 'cream', clFood_noodle: 'tuna',
    clFood_pepper: 'fresh fish', clFood_clover: 'catnip tea', clFood_captain: 'grilled fish', clFood_any: 'tuna',
  },
  tr: {
    clMood_sleepy: 'Uykucu', clMood_greedy: 'Oburcuk', clMood_proud: 'Gururlu', clMood_shy: 'Utangaç', clMood_playful: 'Oyuncu',
    clLikes: 'Sevdikleri: {a} · {b}', clLikes1: 'Sevdiği: {a}',
    clSince0: 'Bugün taşındı', clSince1: '1 gündür kafede', clSinceN: '{n} gündür kafede',
    clRename: 'Adını değiştir', clSave: 'Kaydet', clClose: 'Kapat', clNamePh: 'Yeni ad', clCard: '{name} hakkında',
    clFav: 'Yeni {thing} tam {name} için yapılmış!',
    clFood_mochi: 'pasta', clFood_biscuit: 'kurabiye', clFood_luna: 'ılık süt', clFood_pudding: 'kaymak', clFood_noodle: 'ton balığı',
    clFood_pepper: 'taze balık', clFood_clover: 'kedi nanesi çayı', clFood_captain: 'ızgara balık', clFood_any: 'ton balığı',
  },
});
