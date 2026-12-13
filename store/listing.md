# Long Cat Out! - web portal listing (CrazyGames / Poki / itch.io)

Assets: `store/shots/en-1..6.png`, `store/shots/tr-1..6.png` (1080x1920 portrait), `store/shots/cover.png` (1280x720), app icon `public/icons/icon-512.png`.
Regenerate shots: `PORT=5193 node scripts/store-shots.mjs`.

Fields in [BRACKETS] are placeholders the owner fills in.

## English

**Title:** Long Cat Out!

**Short description (under 80 chars):** Tap the long cats out of the room and fill the carriers.

**Long description:**
The orange carrier is about to leave. Do you send the last tabby now, or park three blue cats for a chain? Hold a cat to preview its path. Clear the board, then spend your stars on a little café for your rescues.

- Tap-away puzzles: free a cat only when its way out is clear.
- Carrier Jam twist: three cats of one color fill a carrier, then it drives away. Wrong colors wait on the bench, so plan your seats.
- Hundreds of puzzles with sleeping dogs, rolling yarn balls, mystery cats and frozen cats.
- Replay cleared levels from the map for a better paw score, even with no lives left.
- Open Café stories in Residents. Solve 12 shaped puzzles, collect photos and earn gold by planning your seats and chains.
- Boosters when you need them: Hint, Undo and Scoop.
- Build your Cat Cafe: earn stars, decorate, and meet residents who bring perks.
- Daily tasks, a login calendar and weekly cat shows.
- Cute art, short sessions, plays great on phone and desktop. Works offline once loaded. English and Turkish.

**Controls:** tap or click a cat to send it out. Tap the booster buttons to use them.

**Tags:** puzzle, cat, cats, casual, brain, tap, logic, relaxing, cute, hypercasual, mobile, jam, arrow, kitten, cafe

**Category:** Puzzle

**Orientation:** Portrait (mobile first)

## Türkçe

**Başlık:** Uzun Kedi Kaçış!

**Kısa açıklama:** Uzun kedileri odadan çıkar ve taşıyıcıları doldur.

**Uzun açıklama:**
Turuncu kutu yola çıkmak üzere. Son tekiri hemen mi gönderirsin, yoksa üç mavi kediyi minderlere alıp zincir mi yaparsın? Kedinin nereye gideceğini görmek için üstüne basılı tut. Tahtayı bitir, kazandığın yıldızlarla kedilerine bir kafe kur.

- Yolu açık bir kediye dokun. İlk kutuyla aynı renkteyse hemen biner, diğerleri minderde bekler.
- Yüzlerce bulmacada uyuyan köpekler, yuvarlanan yumaklar ve buz tutmuş kedilerle karşılaş.
- Pati puanını artırmak için haritada bitirdiğin bölümlere dön. Canın kalmasa da oynayabilirsin.
- Sakinler ekranından Kafe Anıları'nı aç. 12 özel şekilli bulmacayı çöz, fotoğrafları topla ve altın hedefleri tamamla.
- Takıldığında İpucu, Geri Al ve Kepçe kullanabilirsin.
- Günlük görevler, giriş takvimi ve haftalık kedi gösterileri.
- Sevimli çizimler, kısa oyunlar, telefonda ve bilgisayarda rahat oynanır. Bir kez yüklenince çevrimdışı çalışır. Türkçe ve İngilizce.

**Kontroller:** Kediyi dışarı göndermek için ona dokun veya tıkla. Destekleri kullanmak için düğmelere dokun.

**Etiketler:** bulmaca, kedi, kediler, rahat oyun, zeka, dokun, mantık, sevimli, hiper-casual, mobil, jam, ok, yavru kedi, kafe

**Kategori:** Bulmaca

## Notes per portal

- CrazyGames uses the separate `dist-crazygames.zip` build described in RELEASE.md.
- Poki: needs the Poki SDK for ads and gameplay events (not included). Submit via their developer portal; they will request SDK integration.
- itch.io: upload the `dist` zip as "HTML5", set viewport to 540x960 (portrait) or enable fullscreen button. No ad SDK needed.
