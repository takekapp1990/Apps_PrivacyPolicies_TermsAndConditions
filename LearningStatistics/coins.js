// Simulate one set at a time in the browser. No persistence or network requests.
(() => {
  const text = {
    ja: {
      faces: ['表', '裏'], again: 'もう一度投げる',
      score: heads => '10回のうち、表は' + heads + '回',
      chance: '表がちょうど5回出る確率は約25%です。',
      sets: (matches, rounds) => rounds + 'セット中、表が5回出たのは' + matches + 'セットです。',
    },
    en: {
      faces: ['H', 'T'], again: 'Flip again',
      score: heads => heads + (heads === 1 ? ' head' : ' heads') + ' out of 10',
      chance: 'With a fair coin, you get exactly five heads in about 1 out of 4 sets of ten. ',
      sets: (matches, rounds) => 'You got five in ' + matches + ' of ' + rounds + ' sets.',
    },
    es: {
      // "Cara" and "cruz" share their first letter.
      faces: ['C', 'X'], again: 'Lanzar otra vez',
      score: heads => heads + (heads === 1 ? ' cara' : ' caras') + ' en 10 lanzamientos',
      chance: 'Con una moneda equilibrada, salen justo 5 caras en aproximadamente 1 de cada 4 series de 10 lanzamientos. ',
      sets: (matches, rounds) => 'Te salieron 5 caras en ' + matches + ' de ' + rounds + ' series.',
    },
    ko: {
      faces: ['앞', '뒤'], again: '다시 던지기',
      score: heads => '10번 중 앞면은 ' + heads + '번',
      chance: '앞면이 딱 5번 나올 확률은 약 25%입니다. ',
      sets: (matches, rounds) => rounds + '세트 중 앞면이 5번 나온 것은 ' + matches + '세트입니다.',
    },
    pt: {
      // "Cara" and "coroa" share their first letter. Schools in Brazil write K for "coroa".
      faces: ['C', 'K'], again: 'Lançar de novo',
      score: heads => heads + (heads === 1 ? ' cara' : ' caras') + ' em 10 lançamentos',
      chance: 'Com uma moeda honesta, cerca de 1 em cada 4 séries de 10 lançamentos tem exatamente 5 caras. ',
      sets: (matches, rounds) => 'Saíram 5 caras em ' + matches + ' de ' + rounds + ' séries.',
    },
  }[document.documentElement.lang];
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
      coin.textContent = head ? text.faces[0] : text.faces[1];
      coin.classList.toggle('tails', !head);
      if (head) heads++;
    }
    rounds++;
    if (heads === 5) matches++;
    const score = document.createElement('strong');
    score.textContent = text.score(heads);
    result.replaceChildren(score, text.chance);
    if (rounds > 1) result.append(text.sets(matches, rounds));
    button.textContent = text.again;
  });
})();
