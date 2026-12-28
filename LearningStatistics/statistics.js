// The three activities are local to this page. No answers or scores are sent or saved.
(() => {
  const ja = document.documentElement.lang === 'ja';
  const byId = id => document.getElementById(id);
  const activity = document.querySelector('.workbook');
  function showActivity(id) {
    const tab = byId(id);
    tab.checked = true;
    tab.focus({ preventScroll: true });
    activity.scrollIntoView({ block: 'start' });
  }
  for (const next of activity.querySelectorAll('[data-next]')) {
    next.addEventListener('click', () => showActivity(next.dataset.next));
  }
  function message(box, title, body) {
    const strong = document.createElement('strong');
    strong.textContent = title;
    box.replaceChildren(strong, body);
  }

  function revealResponse(panel) {
    requestAnimationFrame(() => {
      const bottom = panel.getBoundingClientRect().bottom;
      const available = innerHeight - (document.querySelector('.store-dock')?.offsetHeight || 0);
      if (bottom > available) window.scrollBy(0, bottom - available + 10);
    });
  }
  function quiz(id, correct, explain) {
    const panel = byId(id);
    const choices = panel.querySelector('.choices');
    const buttons = [...choices.children];
    choices.hidden = false;
    for (const button of buttons) {
      button.addEventListener('click', () => {
        const answer = Number(button.value);
        const right = answer === correct;
        buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
        const title = ja ? (right ? '正解！' : 'もう一度、考えてみよう。')
          : (right ? 'That’s right!' : 'Try again.');
        message(panel.querySelector('.feedback'), title, explain(answer, right));
        panel.querySelector('.next').hidden = !right;
        revealResponse(panel);
      });
    }
  }

  const points = [...document.querySelectorAll('.iced circle')];
  quiz('coffee', 7, (month, right) => {
    const point = points[month - 1];
    points.forEach(p => p.classList.toggle('chosen', p === point));
    const cups = point.dataset.value;
    if (right) return ja ? '7月は93杯。青い線の山の頂点が、売上が一番多い月です。'
      : 'The café sold 93 cups in July. The peak of the blue line marks the month with the most sales.';
    const east = month < 7;
    return ja ? month+'月は'+cups+'杯。すぐ'+(east?'右':'左')+'に、もっと高い点があります。'
      : cups+' cups sold in '+(east?'June':'August')+'. Look one point to the '+(east?'right.':'left.');
  });
  const blocks = document.querySelector('.blocks');
  const initial = blocks.getAttribute('aria-label');
  quiz('mean', 4, (answer, right) => {
    blocks.classList.toggle('equal', right);
    blocks.setAttribute('aria-label', right ? (ja?'4個ずつの山が3つ':'Three stacks of four') : initial);
    blocks.querySelectorAll('span').forEach((el,i) => el.textContent = right ? 4 : [2,3,7][i]);
    if (right) return ja ? '2＋3＋7＝12。3人で同じ数ずつ分けると、12÷3＝4個です。'
      : '2 + 3 + 7 = 12. Divide 12 by 3 and each person gets 4 blocks.';
    if (answer === 3) return ja ? '真ん中の3は中央値。平均は合計を個数で割って求めます。'
      : 'The middle number, 3, is the median. For the mean, divide the total by three.';
    return ja ? '2と7だけでなく、3も足した合計を3で割ってみよう。'
      : 'Include the middle number too. Add all three numbers and divide by three.';
  });

  const tray = byId('coins');
  const flip = byId('flip');
  const coins = Array.from({length: 10}, () => {
    const coin = document.createElement('span');
    coin.textContent = '?';
    tray.append(coin);
    return coin;
  });
  let rounds = 0, matches = 0;
  document.querySelector('.predict').hidden = flip.hidden = false;
  flip.addEventListener('click', () => {
    const guessFive = document.querySelector('[name=prediction]:checked').value === 'yes';
    tray.classList.add('played');
    let heads = 0;
    for (const coin of coins) {
      const head = Math.random() < 0.5;
      if (head) heads++;
      coin.classList.toggle('tails', !head);
      coin.textContent = ja ? (head?'表':'裏') : (head?'H':'T');
    }
    rounds++;
    if (heads === 5) matches++;
    const predicted = guessFive === (heads === 5);
    const result = byId('result');
    const score = ja ? '10回のうち、表は'+heads+'回。'+(predicted?'予想どおり！':'予想と違ったね。')
      : heads+(heads===1?' head':' heads')+' out of 10. '+(predicted?'You called it!':'A different result!');
    message(result, score, ja ? '表がちょうど5回になる確率は約25%です。'
      : 'Exactly five heads happens in about 1 in 4 sets of ten flips.');
    if (rounds > 1) result.append(ja ? rounds+'セット中、表が5回出たのは'+matches+'セットです。'
      : ' You got five heads in '+matches+' of '+rounds+' sets.');
    flip.textContent = ja ? 'もう一度投げる' : 'Flip again';
    byId('experiment').querySelector('.next').hidden = false;
    revealResponse(byId('experiment'));
  });

  // Support links from the terms page and the earlier English landing page.
  function followHash() {
    if (location.hash === '#purchases') byId('purchases').open = true;
    if (location.hash === '#coffee') showActivity('graph');
    if (location.hash === '#mean') showActivity('average');
    if (location.hash === '#experiment') showActivity('toss');
  }
  followHash();
  addEventListener('hashchange', followHash);
})();
