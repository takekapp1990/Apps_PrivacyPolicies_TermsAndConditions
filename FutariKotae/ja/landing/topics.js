// The HTML is a complete café round, including when scripts are disabled.
// Keep one round for this whole visit so the conversation and result match.
(() => {
  const topics = {
    cafe: null,
    karaoke: {
      name: 'カラオケ',
      cover: 'karaoke.webp',
      alt: 'マイクが2本並ぶカラオケルーム',
      title: 'カラオケ、最初の一曲',
      question: ['最初の一曲、', '誰が入れる？'],
      dialogue: ['え、そっちが選ぶんじゃないの？', 'だからいつも最初の5分は無音！'],
      rows: [
        ['1曲目', '相手に選んでもらう', '相手に選んでもらう'],
        ['耳に残る', 'サビのメロディー', '相手の歌い方'],
        ['待ち時間', '次の曲を探す', 'タンバリンを鳴らす'],
      ],
      teaser: '歌ってないときの過ごし方も同じかな？',
      payoff: ['「じゃあ、最初は一緒に歌う？」', '「あの曲でしょ？ もう入れたよ」'],
      takeaway: 'いつもの沈黙も、ふたりの笑い話に。',
      heading: ['いちばん笑ったのは、', '答えがそろった1問。'],
      story: ['お互いに、相手が選ぶのを待っていた。', '今度は最初から、ふたりで歌おう。'],
    },
    summer: {
      name: '夏休み',
      cover: 'summer-break.webp',
      alt: '夏の縁側に並ぶスイカとうちわ',
      title: '夏休みといえば',
      question: ['夏休みといえば、', 'まず思い浮かぶのは？'],
      dialogue: ['どこで食べたスイカ？', 'おばあちゃんちの縁側で！'],
      rows: [
        ['思い出', 'おばあちゃんの家', '冷えたスイカ'],
        ['自由研究', '工作', '工作'],
        ['おやつ', '棒のアイス', '棒のアイス'],
      ],
      teaser: '自由研究や、暑い日のおやつはどうかな？',
      payoff: ['「あのとき、種の飛ばしっこしたよね」', '「そうそう、ふたりで叱られた！」'],
      takeaway: '選んだ答えは違っても、思い出したのは同じ日。',
      heading: ['答えは違うのに、', '同じ日のことだった。'],
      story: ['おばあちゃんの家と、冷えたスイカ。', 'あの夏の縁側を、ふたりとも覚えてた。'],
    },
    winter: {
      name: '家での当たり前',
      cover: 'winter-at-home.jpg',
      alt: '毛布を掛けたソファと暖かそうなスリッパ',
      title: '家での当たり前、同じ？',
      question: ['寒い日、家では', '何で暖まる？'],
      dialogue: ['毛布派なんだ！', '実家ではいつもそうだったよ。'],
      rows: [
        ['暖まり方', 'こたつに入る', '厚着と毛布でしのぐ'],
        ['スリッパ', '寒い季節だけはく', '寒い季節だけはく'],
        ['お風呂', '夜だけ', '夜だけ'],
      ],
      teaser: 'スリッパをはく季節や、お風呂に入る時間は同じかな？',
      payoff: ['「うちはこたつでよくみかん食べてたな」', '「うちは毛布にくるまってテレビ見てた！」'],
      takeaway: '冬の過ごし方ひとつで、子どものころの話になった。',
      heading: ['暖まり方から、', '子どものころの話に。'],
      story: ['こたつのみかんと、毛布にくるまって見たテレビ。', '育った家の冬の過ごし方を、初めて話した。'],
    },
  };
  const param = new URLSearchParams(location.search).get('topic');
  const tokyoMonth = Number(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo',
    month: 'numeric',
  }).format(new Date()));
  const winter = tokyoMonth === 12 || tokyoMonth <= 2;
  const keys = ['cafe', 'karaoke', winter ? 'winter' : 'summer'];
  const key = Object.keys(topics).includes(param) ? param : keys[Math.floor(Math.random() * keys.length)];
  document.body.dataset.topic = key;
  const topic = topics[key];
  if (!topic) return;

  const first = document.querySelector('.storyboard');
  const game = document.querySelector('.scoreboard');
  const lines = (node, [one, two]) => node.replaceChildren(one, document.createElement('br'), two);
  for (const image of [first.querySelector('.painting'), game.querySelector('.ticket-title img')]) {
    image.src = 'landing/' + topic.cover;
  }
  first.querySelector('.painting').alt = topic.alt;
  first.closest('figure').setAttribute('aria-label', topic.name + 'の答え合わせと会話の例');
  lines(first.querySelector('.question'), topic.question);
  first.querySelector('.answer.mine span').textContent = topic.rows[0][1];
  first.querySelector('.answer.yours span').textContent = topic.rows[0][2];
  first.querySelector('.dialogue .mine').textContent = topic.dialogue[0];
  const reply = first.querySelector('.dialogue .yours');
  reply.textContent = topic.dialogue[1];
  reply.hidden = false;
  document.querySelector('[data-round]').textContent = topic.name;

  game.closest('figure').setAttribute('aria-label', topic.name + 'の結果の例');
  game.querySelector('.ticket-title span').textContent = topic.title;
  game.querySelector('table').setAttribute('aria-label', topic.name + 'の3問の回答例');
  const match = game.querySelector('[aria-label="一致"]');
  const different = game.querySelector('[aria-label="違う答え"]');
  // Keep longer choices legible in the narrow result columns.
  const breaks = new Map([
    ['相手に選んでもらう', ['相手に', '選んでもらう']],
    ['サビのメロディー', ['サビの', 'メロディー']],
    ['タンバリンを鳴らす', ['タンバリン', 'を鳴らす']],
    ['おばあちゃんの家', ['おばあちゃん', 'の家']],
    ['厚着と毛布でしのぐ', ['厚着と毛布で', 'しのぐ']],
    ['寒い季節だけはく', ['寒い季節だけ', 'はく']],
  ]);
  function fillCell(cell, answer) {
    if (breaks.has(answer)) lines(cell, breaks.get(answer));
    else cell.textContent = answer;
  }

  let count = 0;
  game.querySelectorAll('tbody tr').forEach((row, index) => {
    const [label, mine, yours] = topic.rows[index];
    row.cells[0].textContent = label;
    fillCell(row.cells[1], mine);
    fillCell(row.cells[2], yours);
    const same = mine === yours;
    if (same) count++;
    row.cells[3].replaceChildren((same ? match : different).cloneNode(true));
  });
  const score = game.querySelector('.total b');
  score.replaceChildren(String(Math.round(count / topic.rows.length * 100)), score.querySelector('span'));
  game.querySelector('.total strong').textContent = topic.rows.length + '問中 ' + count + '問一致';

  if (document.body.classList.contains('variant-a')) {
    document.querySelector('[data-teaser]').textContent = topic.teaser;
    lines(document.querySelector('.payoff p'), topic.payoff);
    document.querySelector('.payoff p+p').textContent = topic.takeaway;
  } else {
    const heading = document.querySelector('.follow h2');
    const accent = heading.querySelector('em');
    accent.textContent = topic.heading[1];
    lines(heading, [topic.heading[0], accent]);
    lines(document.querySelector('.follow h2+p'), topic.story);
  }
})();
