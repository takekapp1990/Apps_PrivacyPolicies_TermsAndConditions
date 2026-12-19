// The default café scene is also readable when scripts are disabled.
(() => {
  const rounds = JSON.parse(document.querySelector('#rounds').textContent);
  const requested = new URLSearchParams(location.search).get('topic');
  const keys = Object.keys(rounds);
  const key = keys.includes(requested) ? requested : keys[Math.floor(Math.random() * keys.length)];
  document.body.dataset.topic = key;
  if (key === 'cafe') return;

  const {cover, question, title, answers, dialogue, score} = rounds[key];
  const elements = selector => document.querySelectorAll(selector);
  const fill = (selector, text) => document.querySelector(selector).textContent = text;
  for (const image of elements('.painting, .ticket-title img')) image.src = cover;
  fill('.question', question);
  fill('.ticket-title span', title);
  elements('.answer span').forEach((node, i) => node.textContent = answers[0][i]);
  elements('.dialogue p').forEach((node, i) => {
    node.textContent = dialogue[i];
    node.hidden = false;
  });

  const icons = [document.querySelector('tbody .different'), document.querySelector('tbody span:not(.different)')];
  let count = 0;
  elements('tbody tr').forEach((row, i) => {
    const [mine, yours] = answers[i];
    row.cells[1].textContent = mine;
    row.cells[2].textContent = yours;
    const matched = Number(mine === yours);
    row.cells[3].replaceChildren(icons[matched].cloneNode(true));
    count += matched;
  });
  const total = document.querySelector('.total b');
  total.replaceChildren(String(Math.round(count * 100 / answers.length)), total.querySelector('span'));
  fill('.total strong', score);
  document.querySelector('.payoff p').replaceChildren(dialogue[2], document.createElement('br'), dialogue[3]);
})();
