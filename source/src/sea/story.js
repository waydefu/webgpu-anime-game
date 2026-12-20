// The first stop, from the train to the photograph. `T` is what main.js offers: say (one's own thoughts), message (from the phone), ask, until, objective and so on.
const playStory = async T => {
  const { say, ask } = T, gran = text => T.message('外婆的訊息', text), buzz = async text => { T.buzz(); await gran(text); };
  await T.title();
  await T.ride();
  await say('對面座位上放的是外婆的皮箱。我怕它滑下來，已經過去扶了兩次。');
  await say('外婆說，這個皮箱五十年前就去過汐音車站了。我今天是第一次去。');
  await buzz('到哪裡了？');
  if (await ask(['快到了，已經看得到海了。', '快到了，皮箱也有位子坐。']) === 0) await gran('你外公以前也是一上車就要搶看得到海的位子。');
  else await gran('不要讓它占到別人的位子。');
  await gran('照片有沒有帶？');
  T.card(true);
  await say('她說的是這張，外公拍的汐音車站。長椅上只放了一個皮箱。');
  await say('外婆上個月膝蓋開刀，還不能走遠。她前幾天翻到這張，看了很久，我就說我去幫她再拍一張。');
  const asked = await ask(['帶了。可是這張怎麼只有皮箱，沒有妳？', '帶了，我會拍到一模一樣為止。']) === 0;
  if (asked) await gran('那個要講很久。你先去拍，拍好再跟你講。');
  else await gran('不用一模一樣啦。皮箱有放上去，海有拍到就好。');
  T.card(false);
  await T.announce('車內廣播', '下一站，汐音，汐音。下車的旅客，請由右側車門下車。');
  await say('皮箱、照片、手機，都拿了。');
  await T.arrive();

  T.objective('下車，走到候車亭');
  await T.until('off'); T.depart(); T.objective('把皮箱放到候車亭的長椅上');
  await T.until('bench'); T.stand(); T.put();
  await say('長椅還在，位置也跟照片裡一樣。');
  T.card(true);
  await say('照片左邊有柱子，上面還拍到一點屋頂。外公應該退得很遠。');
  await say('月臺後面有一條小路，從那裡走下去，退到花盆後面拍拍看。');
  T.card(false); T.walk();
  T.objective('走小路到花盆後面，準備拍照');
  await T.until('yard');

  let tries = 0, like = false;
  for (;;) {
    const r = await T.shoot(); tries++;
    const bad = {
      none: '皮箱沒有拍到。鏡頭要對著候車亭的長椅，讓皮箱在畫面中間。', small: '皮箱好小，外婆會看不清楚。再走近一點，或是把鏡頭拉近。', big: '靠太近了，看起來像在賣皮箱。往後退，讓屋頂也進來。',
      post: '少了柱子。外公那張，柱子在皮箱的左邊。', roof: '屋頂沒有拍到。往後退一點，鏡頭再抬高。', side: '角度太斜了。要站在花盆後面，正對著長椅拍。',
    }[r];
    await say(bad || (tries === 1 ? '第一張就拍到了，連屋頂露出來的那一點都很像。' : '這張很像了，柱子、屋頂和海都對得上。'));
    if (r === 'none') continue;
    like = !bad; if (await ask(bad ? ['再拍一張。', '就用這張吧。'] : ['就用這張。', '再拍一張。']) === (bad ? 1 : 0)) break;
  }
  T.keep(); await say(like ? '傳給外婆了。她馬上就已讀，可是過了好一陣子都沒有回。' : '傳給外婆了。她很快就回了。');
  if (like) { await buzz('亭子還在耶。'); await gran('左邊那根柱子以前是綠色的。你外公靠上去，沾了一袖子的油漆。'); }
  else { await buzz('你跟你外公一樣，都不太會拍照。'); await gran('不過皮箱有拍到，這樣就好了。'); }
  if (await ask([asked ? '妳還沒跟我講，外公那張為什麼沒有妳。' : '外公那張照片裡，怎麼沒有妳？', '外公那天是特地去拍皮箱的嗎？']) === 1) await gran('誰會特地去拍皮箱。');
  await gran('他本來是要拍我。他叫我坐在皮箱旁邊，等他對焦。');
  await gran('他對焦很慢，我等不下去，就跑到月臺另一頭看海了。他叫我，我也沒有回去，他就照樣按下去了。');
  await gran('洗出來只有皮箱。人家問他拍一個皮箱幹嘛，他都說他拍的是我。');
  if (await ask(['難怪外公會把這張留著。', '那我也去看看妳那天看的海。']) === 0) { await gran('他皮夾裡還放了一張小的，邊邊都磨毛了。'); await gran('好了，你也去月臺邊看看，站那裡看得最清楚。'); }
  else await gran('去啊，站在月臺邊看得最清楚。');
  T.walk(); T.objective('走到月臺邊看海');
  await T.until('sea'); T.objective(''); await T.watch();
  await buzz('海還是那個顏色嗎？');
  if (await ask(['近的地方偏綠，遠的地方很藍。', '還是很藍。等妳膝蓋好了，我帶妳來看。']) === 0) { await gran('對，就是這樣。那張照片早就褪色了，我還怕是我記錯。'); await gran('等我膝蓋好了，你帶我去。換我拍你，你不要亂跑。'); }
  else await gran('好啊。到時候換我拍你，你不要亂跑。');
  await T.ending();
};
