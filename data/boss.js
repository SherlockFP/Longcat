// Boss lane (src/game/boss.js rules, src/ui/boss.js view): every 20th level is a Big Boss Cat who wants a giant order.
// 12 named bosses rotate (one per 20-level chapter); four painted portraits (public/assets/r7/boss_<art>.webp), each
// worn by three bosses with its own tint (CSS filter) and a little accessory drawn on top.
// (which levels: src/core/generate.js isBossLevel)

// rule: the signature rule kind (RULES below; src/game/boss.js ruleOf checks the board really has it); art: the portrait; tint: a CSS filter over it; acc: the accessory badge (src/ui/boss.js ACC); hue: the HP bar colour
export const BOSSES = [
  { id: 'duke', art: 'duke', rule: 'court', tint: '', acc: '', hue: '#d9443a', name: { en: 'Duke Fluffington', tr: 'Dük Pofuduk' } },
  { id: 'pirate', art: 'pirate', rule: 'deck', tint: '', acc: '', hue: '#d9443a', name: { en: 'Captain Whiskerbeard', tr: 'Kaptan Bıyıksakal' } },
  { id: 'chef', art: 'chef', rule: 'parade', tint: '', acc: '', hue: '#d9443a', name: { en: 'Chef Purrcini', tr: 'Şef Mırçini' } },
  { id: 'wizard', art: 'wizard', rule: 'dog', tint: '', acc: '', hue: '#d9443a', name: { en: 'Merlin Meowmore', tr: 'Büyücü Miyavmor' } },
  { id: 'baroness', art: 'duke', rule: 'swivel', tint: 'hue-rotate(300deg) saturate(1.2)', acc: 'bow', hue: '#c2408f', name: { en: 'Baroness Biscuit', tr: 'Barones Bisküvi' } },
  { id: 'admiral', art: 'pirate', rule: 'spring', tint: 'hue-rotate(190deg) saturate(.9)', acc: 'star', hue: '#3b78c4', name: { en: 'Admiral Sardine', tr: 'Amiral Sardalya' } },
  { id: 'meringue', art: 'chef', rule: 'frozen', tint: 'hue-rotate(320deg) saturate(1.3)', acc: 'bow', hue: '#d65a9a', name: { en: 'Madame Meringue', tr: 'Madam Beze' } },
  { id: 'nightpaw', art: 'wizard', rule: 'mystery', tint: 'hue-rotate(200deg) brightness(.9)', acc: 'moon', hue: '#5a55c8', name: { en: 'Professor Nightpaw', tr: 'Profesör Gecepati' } },
  { id: 'chonk', art: 'duke', rule: 'yarn', tint: 'hue-rotate(80deg) saturate(1.1)', acc: 'crown', hue: '#3f9a52', name: { en: 'Lord Chonkington', tr: 'Lord Tombulyan' } },
  { id: 'salty', art: 'pirate', rule: 'lock', tint: 'hue-rotate(120deg) saturate(.85)', acc: 'crown', hue: '#2f9a8c', name: { en: 'Salty Sal', tr: 'Tuzlu Sal' } },
  { id: 'crumbs', art: 'chef', rule: 'gate', tint: 'sepia(.5) hue-rotate(-10deg) saturate(1.4)', acc: 'star', hue: '#c9822c', name: { en: 'Sir Crumbsworth', tr: 'Sör Kırıntı' } },
  { id: 'moonbeam', art: 'wizard', rule: 'twin', tint: 'hue-rotate(60deg) saturate(1.2)', acc: 'crown', hue: '#b0912a', name: { en: 'Empress Moonbeam', tr: 'İmparatoriçe Ayışığı' } },
];
// R23: a boss's identity. Each signature rule is a NAME + one telegraph line that must match what the board really holds
// (src/game/boss.js ruleOf: the boss's own rule when its board has the thing, else the board's strongest real feature).
// It is presentational only: no rule here changes a board, the solver or a score. {b} = bench seats, {n} = mom + kitten pairs.
export const RULES = {
  trio: { name: { en: 'Triple Hop', tr: 'Üçlü Sıçrayış' }, line: { en: 'Park the three blues. Fill pink and they all hop in!', tr: 'Üç maviyi minderlerde beklet. Pembe taşıyıcı dolunca üçü birden atlar!' } },
  court: { name: { en: 'Royal Cushions', tr: 'Saray Minderleri' }, line: { en: '{b} cushions at court. A mom and kitten take 2!', tr: 'Sarayda {b} minder var. Anne ve yavrusu 2 yer kaplar!' } },
  deck: { name: { en: 'Tight Deck', tr: 'Dar Güverte' }, line: { en: 'Just {b} cushions on deck. Park with care!', tr: 'Güvertede sadece {b} minder var. Dikkatli park et!' } },
  parade: { name: { en: 'Kitten Parade', tr: 'Yavru Geçidi' }, line: { en: '{n} moms lead their kittens out. A parked pair takes 2 seats.', tr: '{n} anne yavrusunu önüne katıp çıkar. Park eden çift 2 yer tutar.' } },
  dog: { name: { en: 'Sleeping Spell', tr: 'Uyku Büyüsü' }, line: { en: 'A dog dozes on the board. It wakes after 3 nearby cats leave.', tr: 'Tahtada bir köpek uyuyor. Yanındaki 3 kedi gidince uyanır.' } },
  swivel: { name: { en: 'Twirling Bed', tr: 'Dönen Yatak' }, line: { en: 'Each cat that leaves beside the swivel bed turns it and opens a new way.', tr: 'Dönen yatağın yanından her kedi gidince yatak döner, yeni yol açılır.' } },
  spring: { name: { en: 'Spring Hops', tr: 'Yay Zıplaması' }, line: { en: 'Spring cats hop over ONE blocker. Two in a row still stop them.', tr: 'Yaylı kediler TEK engelin üstünden atlar. Arka arkaya iki engel durdurur.' } },
  frozen: { name: { en: 'Deep Frost', tr: 'Derin Kırağı' }, line: { en: 'Frozen cats thaw after 2 neighbours leave.', tr: 'Donmuş kediler, 2 komşu gidince çözülür.' } },
  mystery: { name: { en: 'Secret Colours', tr: 'Gizli Renkler' }, line: { en: 'A mystery cat shows its colour once a neighbour leaves.', tr: 'Gizemli kedi, komşusu gidince rengini gösterir.' } },
  yarn: { name: { en: 'Yarn Storm', tr: 'Yumak Fırtınası' }, line: { en: 'Yarn rolls away when a cat races past it.', tr: 'Yanından kedi geçince yumak yuvarlanıp gider.' } },
  lock: { name: { en: 'Locked Vault', tr: 'Kilitli Kasa' }, line: { en: 'Padlocked cats wait for the gold-key cat to leave.', tr: 'Asma kilitli kediler, altın anahtarlı kedi gidene kadar bekler.' } },
  gate: { name: { en: 'Colour Gate', tr: 'Renkli Kapı' }, line: { en: 'A gate stays shut until a carrier of its colour drives off.', tr: 'Kapı, kendi renginde bir taşıyıcı gidene kadar kapalı kalır.' } },
  twin: { name: { en: 'Twin Dance', tr: 'İkizlerin Dansı' }, line: { en: 'Twins run together. Both ways out must be clear.', tr: 'İkizler birlikte koşar. İki yol da açık olmalı.' } },
};
// when a boss's own rule is not on its board (a later lap), the board's strongest real feature is named instead
export const RULE_ORDER = ['dog', 'yarn', 'gate', 'twin', 'lock', 'frozen', 'mystery', 'swivel', 'spring', 'parade', 'deck'];
// the boss portrait's own lines, by painted art (tinted bosses share their art's voice): a chain of 2+, a blocked tap
// (every 3rd), and once per level when the bench is down to its last seat
export const REACT = {
  duke: { chain: { en: 'Preposterous! A chain!', tr: 'Saçmalık! Bir zincir!' }, bonk: { en: 'Hah! Blocked, darling.', tr: 'Hah! Tıkandın, canım.' }, gloat: { en: 'One seat left? Splendid!', tr: 'Tek yer mi kaldı? Harika!' } },
  pirate: { chain: { en: 'Arr! Ye hop like a flea!', tr: 'Arr! Pire gibi zıplıyorsun!' }, bonk: { en: 'Bonk! Right into me barrel!', tr: 'Bonk! Tam fıçıma!' }, gloat: { en: 'Walk the plank, ye be full!', tr: 'Tahtada yürü, yerin doldu!' } },
  chef: { chain: { en: 'Mamma mia, a combo!', tr: 'Mamma mia, kombo!' }, bonk: { en: 'Bonk! Overcooked!', tr: 'Bonk! Fazla pişti!' }, gloat: { en: 'The kitchen is nearly full!', tr: 'Mutfak neredeyse dolu!' } },
  wizard: { chain: { en: 'My spell! You stole it!', tr: 'Benim büyüm! Çaldın!' }, bonk: { en: 'Abra-ka-BONK!', tr: 'Abra-ka-BONK!' }, gloat: { en: 'One seat left... doom!', tr: 'Tek yer kaldı... kıyamet!' } },
};
// R13: the first session ends on a mini boss (L10, src/game/boss.js MINI): a little chef with his own lines
// (R14: its own kitten portrait boss_muffin; L20's Duke follows right after, the big chef boss is L60)
export const MINI_BOSS = { id: 'muffin', art: 'muffin', rule: 'trio', hue: '#e8590c', name: { en: 'Little Chef Muffin', tr: 'Minik Şef Muffin' },
  taunt: { en: 'My little order is BIG!', tr: 'Minik siparişim KOCAMAN!' }, defeat: { en: 'Fine! Take my first treasure!', tr: 'Peki! İlk hazinem senin olsun!' } };

// what a boss says: on the intro card (taunt), at 75 / 50 / 25% HP (hurt), when beaten (defeat)
export const TAUNTS = [
  { en: 'Not one cat less!', tr: 'Bir kedi bile eksik olmasın!' },
  { en: 'My cushions demand cats!', tr: 'Minderlerim kedi istiyor!' },
  { en: 'You will never fill my order!', tr: 'Siparişimi asla dolduramazsın!' },
  { en: 'Bring them all. Now!', tr: 'Hepsini getir. Hemen!' },
];
export const HURT = [
  { en: 'Hmph!', tr: 'Hıh!' },
  { en: 'Ouch, my whiskers!', tr: 'Ay, bıyıklarım!' },
  { en: 'No fair!', tr: 'Bu haksızlık!' },
];
export const DEFEAT = [
  { en: 'Fine, fine! Take my treasure!', tr: 'Peki peki! Hazinem senin olsun!' },
  { en: 'I give up! Here, take the chest!', tr: 'Pes ediyorum! Al şu sandığı!' },
  { en: 'You win... this time!', tr: 'Kazandın... bu seferlik!' },
];

// map chapters past the 12 named stops (data/hub.js CHAPTERS): an adjective + a place, every pair different for 144
// chapters (1440 levels), then the list starts over; Turkish reads as adjective + noun with no suffix needed
export const CH_ADJ = [
  { en: 'Misty', tr: 'Sisli' }, { en: 'Golden', tr: 'Altın' }, { en: 'Velvet', tr: 'Kadife' }, { en: 'Whiskery', tr: 'Bıyıklı' },
  { en: 'Cosy', tr: 'Sıcacık' }, { en: 'Starlit', tr: 'Yıldızlı' }, { en: 'Honey', tr: 'Ballı' }, { en: 'Breezy', tr: 'Esintili' },
  { en: 'Purring', tr: 'Mırıltılı' }, { en: 'Sleepy', tr: 'Uykulu' }, { en: 'Copper', tr: 'Bakır' }, { en: 'Cotton', tr: 'Pamuk' },
];
export const CH_PLACE = [
  { en: 'Meadow', tr: 'Çayır' }, { en: 'Harbour', tr: 'Liman' }, { en: 'Slope', tr: 'Yokuş' }, { en: 'Bridge', tr: 'Köprü' },
  { en: 'Garden', tr: 'Bahçe' }, { en: 'Square', tr: 'Meydan' }, { en: 'Grove', tr: 'Koru' }, { en: 'Pier', tr: 'İskele' },
  { en: 'Market', tr: 'Pazar' }, { en: 'Hill', tr: 'Tepe' }, { en: 'Valley', tr: 'Vadi' }, { en: 'Bazaar', tr: 'Çarşı' },
];

// ---- chests ----
// milestone (every 5th level, not a boss level): a small wooden chest
export const WOOD = { coins: 30, step: 5, cap: 50, boosters: ['hint', 'undo', 'hint', 'scoop'] };
// boss chest: coins grow with the boss index; the tier (common / rare / epic) is fixed per boss index
export const BOSS_CHEST = { coins: 80, step: 5, cap: 150, rareCoins: 100, epicCoins: 250 };
