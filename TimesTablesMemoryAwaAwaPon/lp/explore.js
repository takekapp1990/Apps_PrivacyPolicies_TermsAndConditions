'use strict';

(() => {
  const trick = document.querySelector('#trick');
  const toggle = document.querySelector('#make-ten');
  const makeTen = toggle.textContent;
  const equation = trick.querySelector('.equation');
  const original = equation.cloneNode(true);
  trick.classList.add('interactive');
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const solved = trick.classList.toggle('solved');
    toggle.textContent = solved ? toggle.dataset.reset : makeTen;
    if (solved) {
      const answer = document.createElement('strong');
      answer.textContent = '15';
      equation.replaceChildren('10 + 5 = ', answer);
    } else {
      equation.replaceChildren(...original.cloneNode(true).childNodes);
    }
  });

  const viewer = document.querySelector('.lightbox');
  if (!viewer.showModal) return;
  const image = viewer.querySelector('img');
  for (const link of document.querySelectorAll('.screen-card a')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
      viewer.querySelector('h2').textContent = link.nextElementSibling.textContent;
      viewer.showModal();
    });
  }
  viewer.querySelector('button').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
})();
