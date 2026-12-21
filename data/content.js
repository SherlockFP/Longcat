// Content packs past L60 (src/core/content-mech.js, src/game/content.js, src/ui/content.js): 20-level themed packs, each
// with a host cat who moves into the café when the pack is cleared. The first lap brings the two new mechanics in
// gently (spring cats in Rainy Day, swivel beds in Bakery Rush). R27: packs 5-12 (L141-L300) are eight themes of their own,
// each with a host and a three-line story; from L301 the twelve come round again. Boards only depend on the first three.
// Art: <dir>/vis7_<host>.webp (portrait), <dir>/bg_<theme>.webp (the play room); dir = r7, or r27 for the new eight.
export const PACK_FROM = 61;
export const PACK_LEN = 20;

// mech: what each slot of the pack asks the generator for (i = 0..19 inside the pack). 'teach' = the lesson level
// (generate.js TEACH), 'solo' = only the new piece, 'pair' = the new piece plus one older one, null = the usual mix.
export const PACKS = [
  {
    id: 'rainy', theme: 'rainy', host: 'drizzle', teach: 'spring', color: '#4f86b8',
    name: { en: 'Rainy Day', tr: 'Yağmurlu Gün' },
    blurb: { en: 'Puddles, paper boats and cats who bounce.', tr: 'Su birikintileri, kâğıt kayıklar ve zıplayan kediler.' },
  },
  {
    id: 'bakery', theme: 'bakery', host: 'brioche', teach: 'swivel', color: '#d9873a',
    name: { en: 'Bakery Rush', tr: 'Fırın Telaşı' },
    blurb: { en: 'Warm bread and beds that turn.', tr: 'Sıcak ekmek ve dönen yataklar.' },
  },
  {
    id: 'garden', theme: 'garden', host: 'fern', teach: null, color: '#5aa35a',
    name: { en: 'Garden Party', tr: 'Bahçe Partisi' },
    blurb: { en: 'Springs and swivels, all on one lawn.', tr: 'Yaylar ve dönen yataklar aynı çimende.' },
  },
  {
    id: 'starry', theme: 'starry', host: 'comet', teach: null, color: '#5b5fb8',
    name: { en: 'Starry Night', tr: 'Yıldızlı Gece' },
    blurb: { en: 'Every trick you know, under the stars.', tr: 'Bildiğin her numara, yıldızların altında.' },
  },
  {
    id: 'snow', theme: 'snow', host: 'tofu', teach: null, color: '#5f86c0',
    name: { en: 'Snow Day', tr: 'Kar Tatili' },
    blurb: { en: 'Frosty windows, warm paws.', tr: 'Buğulu camlar, sıcacık patiler.' },
    story: {
      open: { en: 'It snowed all night, and Tofu can\'t find the second mitten.', tr: 'Bütün gece kar yağdı; Tofu eldiveninin tekini bulamıyor.' },
      mid: { en: 'Found it! The toy mouse was using it as a sleeping bag.', tr: 'Bulundu! Oyuncak fare onu uyku tulumu yapmış.' },
      end: { en: 'Two mittens, one snow cat, and cocoa for everyone.', tr: 'İki eldiven, bir kardan kedi ve herkese sıcak kakao.' },
    },
  },
  {
    id: 'seaside', theme: 'seaside', host: 'marlin', teach: null, color: '#1f8fa8',
    name: { en: 'Seaside Days', tr: 'Deniz Günleri' },
    blurb: { en: 'Warm sand and a bell that rings at tide.', tr: 'Ilık kum ve dalgayla çalan bir çan.' },
    story: {
      open: { en: 'Marlin lost a favourite shell somewhere along the beach.', tr: 'Marlin en sevdiği deniz kabuğunu sahilde bir yerde düşürdü.' },
      mid: { en: 'A crab has it. The crab wants to negotiate.', tr: 'Kabuk bir yengeçte. Yengeç pazarlık istiyor.' },
      end: { en: 'Traded for one fish biscuit. Both sides are delighted.', tr: 'Bir balıklı bisküviye takas edildi. İki taraf da çok memnun.' },
    },
  },
  {
    id: 'library', theme: 'library', host: 'sage', teach: null, color: '#3f7a5c',
    name: { en: 'Quiet Library', tr: 'Sessiz Kütüphane' },
    blurb: { en: 'Tall shelves, soft lamps, no meowing.', tr: 'Yüksek raflar, loş lambalar, miyavlamak yok.' },
    story: {
      open: { en: 'Sage is one page from the end, and that page is missing.', tr: 'Sage kitabın son sayfasına geldi ama o sayfa kayıp.' },
      mid: { en: 'Paw prints on the shelf. Somebody borrowed the ending.', tr: 'Rafta pati izleri var. Sonunu biri ödünç almış.' },
      end: { en: 'It was a bookmark all along. They lived happily ever after.', tr: 'Meğer ayraç olarak kullanılmış. Sonsuza dek mutlu yaşamışlar.' },
    },
  },
  {
    id: 'lantern', theme: 'lantern', host: 'poppy', teach: null, color: '#a8364c',
    name: { en: 'Lantern Night', tr: 'Fener Gecesi' },
    blurb: { en: 'Paper lights over the rooftops.', tr: 'Çatıların üstünde kâğıt ışıklar.' },
    story: {
      open: { en: 'Tonight is Lantern Night, and Poppy\'s lantern won\'t light.', tr: 'Bu gece Fener Gecesi ama Poppy\'nin feneri yanmıyor.' },
      mid: { en: 'A firefly offers to help. Just one. It\'s trying its best.', tr: 'Bir ateş böceği yardıma geldi. Tek başına. Elinden geleni yapıyor.' },
      end: { en: 'A hundred fireflies came. You could see it from the moon.', tr: 'Yüz ateş böceği geldi. Işığı aydan bile görünüyordu.' },
    },
  },
  {
    id: 'blossom', theme: 'blossom', host: 'peaches', teach: null, color: '#d9628a',
    name: { en: 'Blossom Picnic', tr: 'Çiçek Pikniği' },
    blurb: { en: 'Petals in the tea, naps in the shade.', tr: 'Çayda yapraklar, gölgede şekerlemeler.' },
    story: {
      open: { en: 'Peaches has packed the picnic. Only the guests are missing.', tr: 'Peaches piknik sepetini hazırladı. Bir tek misafirler eksik.' },
      mid: { en: 'The wind delivered the invitations to all the wrong doors.', tr: 'Rüzgâr davetiyeleri hep yanlış kapılara bırakmış.' },
      end: { en: 'Strangers came, ate cake and left as friends.', tr: 'Tanımadığı kediler geldi, pasta yedi ve dost olup gitti.' },
    },
  },
  {
    id: 'kite', theme: 'kite', host: 'skipper', teach: null, color: '#2f9a6a',
    name: { en: 'Kite Hill', tr: 'Uçurtma Tepesi' },
    blurb: { en: 'A green hill and a very good wind.', tr: 'Yemyeşil bir tepe ve tam kıvamında bir rüzgâr.' },
    story: {
      open: { en: 'Skipper built a kite big enough to carry a cat. Probably.', tr: 'Skipper bir kedi taşıyacak kadar büyük bir uçurtma yaptı. Galiba.' },
      mid: { en: 'Test flight: two inches up. A new world record.', tr: 'Deneme uçuşu: yerden iki parmak. Yeni dünya rekoru.' },
      end: { en: 'Skipper flew, waved, and landed in the picnic basket.', tr: 'Skipper uçtu, el salladı ve piknik sepetine indi.' },
    },
  },
  {
    id: 'harvest', theme: 'harvest', host: 'nutmeg', teach: null, color: '#c4661f',
    name: { en: 'Pumpkin Harvest', tr: 'Balkabağı Hasadı' },
    blurb: { en: 'Crunchy leaves and a very big pumpkin.', tr: 'Hışırdayan yapraklar ve kocaman bir balkabağı.' },
    story: {
      open: { en: 'Nutmeg grew one pumpkin. It is now bigger than the shed.', tr: 'Nutmeg tek bir balkabağı yetiştirdi. Artık kulübeden büyük.' },
      mid: { en: 'It won\'t roll. Every neighbour has come to push.', tr: 'Yuvarlanmıyor. Bütün komşular itmeye geldi.' },
      end: { en: 'Soup for the whole street, and seconds for Nutmeg.', tr: 'Bütün sokağa çorba, Nutmeg\'e de ikinci tabak.' },
    },
  },
  {
    id: 'music', theme: 'music', host: 'viola', teach: null, color: '#6a4bb0',
    name: { en: 'Music Night', tr: 'Müzik Gecesi' },
    blurb: { en: 'A small stage and a brave violin.', tr: 'Küçük bir sahne ve cesur bir keman.' },
    story: {
      open: { en: 'Viola has a concert tonight and knows exactly one tune.', tr: 'Viola\'nın bu gece konseri var ve topu topu bir ezgi biliyor.' },
      mid: { en: 'Rehearsal was a success. Only two neighbours moved away.', tr: 'Prova başarılı geçti. Yalnızca iki komşu taşındı.' },
      end: { en: 'Encore! They asked for the same tune, three times.', tr: 'Bis! Aynı ezgiyi tam üç kez daha istediler.' },
    },
  },
];

// the hosts: residents who move in when their pack is cleared (shown in the café like the visiting cats)
export const HOSTS = {
  drizzle: {
    name: 'Drizzle',
    line: { en: 'Every puddle is a tiny lake. I checked them all.', tr: 'Her su birikintisi minik bir göldür. Hepsine baktım.' },
    bio: { en: 'Folds paper boats and races them down the gutter. Has never lost a race to a leaf.', tr: 'Kâğıttan kayık katlar, oluktan aşağı yarıştırır. Bir yaprağa hiç yenilmedi.' },
  },
  brioche: {
    name: 'Brioche',
    line: { en: 'Up at four to knead the dough. Napping by five past.', tr: 'Hamur yoğurmak için dörtte kalkarım. Dördü beş geçe uyurum.' },
    bio: { en: 'Bakes one croissant a day and guards it with great care. Sometimes shares the crumbs.', tr: 'Günde bir kruvasan pişirir ve onu özenle korur. Bazen kırıntıları paylaşır.' },
  },
  fern: {
    name: 'Fern',
    line: { en: 'The snails are late again. They are always late.', tr: 'Salyangozlar yine gecikti. Hep gecikirler.' },
    bio: { en: 'Throws a garden party every Sunday. The guest list is mostly snails and one shy hedgehog.', tr: 'Her pazar bahçe partisi verir. Davetlilerin çoğu salyangoz, bir de utangaç bir kirpi.' },
  },
  comet: {
    name: 'Comet',
    line: { en: 'One star, two stars... I always fall asleep at seven.', tr: 'Bir yıldız, iki yıldız... Hep yedide uyuyakalırım.' },
    bio: { en: 'Counts the stars from the rooftop every night. Keeps a little brass telescope polished just in case.', tr: 'Her gece çatıdan yıldızları sayar. Ne olur ne olmaz diye pirinç dürbününü hep parlatır.' },
  },
  tofu: {
    name: 'Tofu', dir: 'r27',
    line: { en: 'Snow on my nose means it\'s officially winter.', tr: 'Burnuma kar düştüyse kış resmen gelmiştir.' },
    bio: { en: 'Catches snowflakes on a toy mouse\'s behalf. Has a hat for every kind of weather.', tr: 'Oyuncak faresi adına kar tanesi yakalar. Her havaya göre bir beresi var.' },
  },
  marlin: {
    name: 'Marlin', dir: 'r27',
    line: { en: 'I can hear the sea in any teacup.', tr: 'Her çay fincanında denizin sesini duyarım.' },
    bio: { en: 'Collects shells and sorts them by how nice they are to nap beside.', tr: 'Deniz kabuğu toplar, yanında uyumanın keyfine göre dizer.' },
  },
  sage: {
    name: 'Sage', dir: 'r27',
    line: { en: 'Shh. The cat in chapter nine is about to jump.', tr: 'Şşt. Dokuzuncu bölümdeki kedi zıplamak üzere.' },
    bio: { en: 'Reads every book twice: once for the story, once for a warm place to sit.', tr: 'Her kitabı iki kez okur: biri hikâye için, biri üstüne oturmak için.' },
  },
  poppy: {
    name: 'Poppy', dir: 'r27',
    line: { en: 'A small light is still a light.', tr: 'Küçük ışık da ışıktır.' },
    bio: { en: 'Paints paper lanterns and walks sleepy neighbours home after dark.', tr: 'Kâğıt fener boyar, karanlıkta uykulu komşularını evine bırakır.' },
  },
  peaches: {
    name: 'Peaches', dir: 'r27',
    line: { en: 'Sit down, there\'s always one more slice.', tr: 'Otur hele, bir dilim daha her zaman bulunur.' },
    bio: { en: 'Bakes for picnics nobody planned. Keeps spare napkins in that scarf.', tr: 'Kimsenin planlamadığı pikniklere pasta yapar. Atkısında yedek peçete saklar.' },
  },
  skipper: {
    name: 'Skipper', dir: 'r27',
    line: { en: 'Wind from the west. Excellent for tails.', tr: 'Rüzgâr batıdan. Kuyruklar için harika.' },
    bio: { en: 'Test pilot of kites, paper planes and one very surprised laundry basket.', tr: 'Uçurtmaların, kâğıt uçakların ve çok şaşırmış bir çamaşır sepetinin deneme pilotu.' },
  },
  nutmeg: {
    name: 'Nutmeg', dir: 'r27',
    line: { en: 'Tea first. The leaves can wait to be jumped in.', tr: 'Önce çay. Yaprak yığınları bekleyebilir.' },
    bio: { en: 'Grows enormous vegetables by talking to them politely every morning.', tr: 'Her sabah kibarca konuşarak dev sebzeler yetiştirir.' },
  },
  viola: {
    name: 'Viola', dir: 'r27',
    line: { en: 'That wasn\'t a wrong note. It was a surprise.', tr: 'O yanlış nota değildi. Sürprizdi.' },
    bio: { en: 'Plays lullabies on the stairs. The whole building has learned to hum along.', tr: 'Merdivende ninni çalar. Bütün apartman mırıldanarak eşlik etmeyi öğrendi.' },
  },
};

// the packs a save is past whose host has not moved in yet (indices into PACKS): c = save.data.content
export const owedHosts = (level, c) => PACKS.map((_, i) => i).filter((i) => !c.hosts[PACKS[i].host] && (c.done[i] || level > PACK_FROM + (i + 1) * PACK_LEN - 1));

export const PACK_REWARD = { coins: 150, hint: 1 }; // a cleared pack (its last level, first clear)
export const PACK_REWARD_LAP = { coins: 100 }; // packs past the first four

// the pack rooms: wash = colour over the pack's painted room (stronger, `bare`, over the sunny room when the art is
// missing), fx = the ambient effect along the wall strip
export const THEMES = {
  rainy: { wash: 'rgba(70,110,150,0.10)', bare: 'rgba(70,110,150,0.18)', fx: 'rain' },
  bakery: { wash: '', bare: 'rgba(255,170,90,0.12)', fx: 'flour' },
  garden: { wash: '', bare: 'rgba(120,190,110,0.12)', fx: 'petals' },
  starry: { wash: 'rgba(30,40,90,0.16)', bare: 'rgba(30,40,90,0.26)', fx: 'stars' },
  // R27: painted for their pack, so no wash; `bare` only until the room has loaded. tint = the petals' two colours
  snow: { dir: 'r27', wash: '', bare: 'rgba(150,180,230,0.22)', fx: 'flour' },
  seaside: { dir: 'r27', wash: '', bare: 'rgba(80,180,190,0.2)', fx: 'flour' },
  library: { dir: 'r27', wash: '', bare: 'rgba(70,40,20,0.26)', fx: 'flour' },
  lantern: { dir: 'r27', wash: '', bare: 'rgba(120,30,60,0.24)', fx: 'stars' },
  blossom: { dir: 'r27', wash: '', bare: 'rgba(240,150,180,0.18)', fx: 'petals' },
  kite: { dir: 'r27', wash: '', bare: 'rgba(120,190,110,0.2)', fx: 'petals', tint: ['rgba(255,220,90,0.85)', 'rgba(255,255,255,0.9)'] },
  harvest: { dir: 'r27', wash: '', bare: 'rgba(200,100,30,0.2)', fx: 'petals', tint: ['rgba(230,110,30,0.9)', 'rgba(245,190,60,0.9)'] },
  music: { dir: 'r27', wash: '', bare: 'rgba(60,40,120,0.26)', fx: 'stars' },
};
