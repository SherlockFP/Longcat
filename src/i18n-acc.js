// EN + TR strings for R23 accessories (src/ui/acc-ui.js, the chest reveal in src/ui/boss.js, the profile card in src/ui/cafe-life.js).
import { addStrings } from './i18n.js';

addStrings({
  en: {
    accTitle: 'Collection', accOpen: 'Hat collection', accCount: '{a} of {b} found', accSet: '{a}/{b}', accNone: 'None',
    accWear: 'Wears', accNew: 'New accessory!', accDupe: 'Already have it: +{n} coins', accDupTag: 'Duplicate', bkAcc: 'maybe a hat',
    accSetGo: 'Finish the set for +{n} coins', accClaim: 'Claim +{n} coins', accClaimed: 'Set complete!', accGot: 'Set reward: +{n} coins',
    accSrcH: 'Where they come from', accSrcBoss: 'Boss chests: always one', accSrcBask: 'Sleeping-cat baskets: {c}% common, {r}% rare, {e}% epic',
    accSrcWood: 'Milestone chests: {w}%', accSrcDup: 'A double turns into coins.', accRar_common: 'Common', accRar_rare: 'Rare', accRar_epic: 'Epic',
    accWorn: 'worn by {name}', accSlot: 'Pick a hat for {name}',
  },
  tr: {
    accTitle: 'Koleksiyon', accOpen: 'Şapka koleksiyonu', accCount: '{a} / {b} bulundu', accSet: '{a}/{b}', accNone: 'Yok',
    accWear: 'Takıyor', accNew: 'Yeni aksesuar!', accDupe: 'Zaten var: +{n} jeton', accDupTag: 'Çift', bkAcc: 'belki bir şapka',
    accSetGo: 'Seti tamamla, +{n} jeton kazan', accClaim: '+{n} jeton al', accClaimed: 'Set tamam!', accGot: 'Set ödülü: +{n} jeton',
    accSrcH: 'Nereden çıkar', accSrcBoss: 'Patron sandıkları: her seferinde bir tane', accSrcBask: 'Uyuyan kedi sepetleri: %{c} yaygın, %{r} nadir, %{e} efsanevi',
    accSrcWood: 'Kilometre taşı sandıkları: %{w}', accSrcDup: 'Çift gelen jetona döner.', accRar_common: 'Yaygın', accRar_rare: 'Nadir', accRar_epic: 'Efsanevi',
    accWorn: '{name} takıyor', accSlot: '{name} için bir şapka seç',
  },
});
