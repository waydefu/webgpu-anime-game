// The first stop, from the train to the photograph. `T` is what main.js offers: say (one's own thoughts), message (from the phone), ask, until, objective and so on.
const playStory = async T => {
  const { say, ask } = T, gran = text => T.message('外婆', text), buzz = async text => { T.buzz(); await gran(text); };
  await T.title();
  await T.ride();
  await say('今天要去汐音。聽說是蓋在海邊的小車站，沒有站務員，我也是第一次去。');
  await say('對面椅子上的皮箱是外婆的。她二十幾歲的時候，提著它跟外公去過那裡。');
  await buzz('上車了沒？');
  if (await ask(['上車了，窗外整片都是海。', '上車了，應該快到了。']) === 0) await gran('你外公以前也都要挑看得到海的位子坐。');
  else await gran('那東西先收一收，不要忘在車上。');
  await gran('照片有沒有帶？');
  T.card(true);
  await say('她說的是這一張，外公在汐音拍的。候車亭的長椅上，放著同一個皮箱。');
  await say('前幾天外婆翻相簿翻到它，說想再看看那個地方。她膝蓋上個月才開刀，還不能走遠，所以我替她來，在同一個位置再拍一張。');
  const asked = await ask(['帶了。可是照片裡怎麼沒有妳？', '帶了。我照這張再拍一次給妳看。']) === 0;
  if (asked) await gran('那個說來話長。你先去拍，拍好我再跟你講。');
  else await gran('好啊。記得把皮箱放在長椅上，我特地叫你帶去的。');
  T.card(false);
  await T.announce('車內廣播', '下一站，汐音，汐音。下車的旅客，請由右側車門下車。');
  await say('皮箱拿了，照片也收好了，下車吧。');
  await T.arrive();

  T.objective('下車，走到候車亭');
  await T.until('off'); T.depart(); T.objective('把皮箱放到候車亭的長椅上');
  await T.until('bench'); T.stand(); T.put();
  await say('候車亭還在，長椅也跟照片裡一樣。');
  T.card(true);
  await say('照片左邊有一根柱子，上面露出一點屋頂，背景是海。');
  await say('外公應該是背對著山、朝海邊拍的。月臺靠山那邊有條小路，走下去退到花盆後面，屋頂應該就拍得進去了。');
  T.card(false); T.walk();
  T.objective('走小路到花盆後面，準備拍照');
  await T.until('yard');

  let tries = 0, like = false;
  for (;;) {
    const r = await T.shoot(); tries++;
    const bad = {
      none: '照片裡沒有皮箱。它放在候車亭的長椅上。', small: '皮箱太小了，外婆會看不清楚。再走近一點，或是把鏡頭拉近。', big: '太近了，看不出來是在車站。再退後一點，把屋頂也拍進去。',
      post: '柱子沒有拍到。外公那張，皮箱的左邊有一根柱子。', roof: '屋頂沒有拍到。再退後一點，鏡頭往上抬。', side: '角度太斜了。要站在花盆後面，正對著長椅拍。',
    }[r];
    await say(bad || (tries === 1 ? '第一張就拍得很像，連屋頂露出來多少都差不多。' : '這張很像，連屋頂露出來多少都差不多。'));
    if (r === 'none') continue;
    like = !bad; if (await ask(bad ? ['再拍一張。', '就用這張吧。'] : ['就用這張。', '再拍一張。']) === (bad ? 1 : 0)) break;
  }
  T.keep(); await say('傳給外婆了。');
  if (like) { await buzz('亭子還在耶，柱子也重新漆過了。'); await gran('皮箱倒是舊了好多。'); }
  else { await buzz('有看到皮箱。跟你外公拍的不太一樣，不過這張也好看。'); }
  if (await ask([asked ? '那可以講了吧，外公那張為什麼沒有妳？' : '外公那張照片裡，怎麼沒有妳？', '外公那天是特地去拍候車亭的嗎？']) === 1) await gran('哪有人特地去拍那個。');
  await gran('你外公本來要拍我，叫我坐在皮箱旁邊等他對焦。');
  await gran('我坐不住，跑到月臺另一頭看海。他叫了好幾次我都沒回去，他就只拍了皮箱。');
  await gran('後來人家問他怎麼去拍一個皮箱，他都說他是在拍我。');
  if (await ask(['原來皮箱是代替妳入鏡的。', '那我也去看看妳那天看的海。']) === 0) await gran('對啊，它比我聽話，會乖乖坐好。你也去月臺邊看看，那裡看得最清楚。');
  else await gran('去啊。慢慢看，不用急著回我。');
  T.walk(); T.objective('走到月臺邊看海');
  await T.until('sea'); T.objective(''); await T.watch();
  await buzz('手機螢幕太小，我看不清楚。海現在是什麼顏色？');
  if (await ask(['近的地方偏綠，遠的地方很藍。', '很藍。等妳膝蓋好了，我帶妳來看。']) === 0) await gran('那跟那天一樣。照片放太久，顏色都掉光了，我還以為是我記錯顏色。');
  else await gran('好啊。到時候換我拍你，你不要亂跑。');
  await T.ending();
};
