// Simulate one set at a time in the browser. No persistence or network requests.
(() => {
  const ja = document.documentElement.lang === 'ja';
  const faces = ja ? ['表', '裏'] : ['H', 'T'];
  const button = document.getElementById('flip');
  const result = document.getElementById('result');
  const coins = Array.from({length: 10}, () => {
    const coin = document.createElement('span');
    coin.textContent = '?';
    document.getElementById('coins').append(coin);
    return coin;
  });
  let rounds = 0, matches = 0;
  button.hidden = false;
  button.addEventListener('click', () => {
    let heads = 0;
    for (const coin of coins) {
      const head = Math.random() < 0.5;
      coin.textContent = head ? faces[0] : faces[1];
      coin.classList.toggle('tails', !head);
      if (head) heads++;
    }
    rounds++;
    if (heads === 5) matches++;
    const score = document.createElement('strong');
    score.textContent = ja ? '10回のうち、表は' + heads + '回'
      : heads + (heads === 1 ? ' head' : ' heads') + ' out of 10';
    result.replaceChildren(score, ja ? '表がちょうど5回出る確率は約25%です。'
      : 'With a fair coin, you get exactly five heads in about 1 out of 4 sets of ten. ');
    if (rounds > 1) result.append(ja ? rounds + 'セット中、表が5回出たのは' + matches + 'セットです。'
      : 'You got five in ' + matches + ' of ' + rounds + ' sets.');
    button.textContent = ja ? 'もう一度投げる' : 'Flip again';
  });
})();
