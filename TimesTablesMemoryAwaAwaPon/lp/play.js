'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const copy = JSON.parse(byId('game-copy').textContent);
  const startScreen = byId('start-screen');
  const roundScreen = byId('round');
  const endScreen = byId('end-screen');
  const start = byId('start-round');
  const progress = byId('progress');
  const progressLabel = byId('progress-label');
  const prompt = byId('prompt');
  const openingChoices = [...byId('opening-choices').querySelectorAll('button')];
  const choices = [...byId('choices').querySelectorAll('button')];
  const equations = [...byId('equations').querySelectorAll('li')];
  const feedback = byId('feedback');
  const verdict = byId('verdict');
  const tip = byId('tip');
  const next = byId('next-question');
  let roundIndex = Math.floor(Math.random() * compareRounds.length);
  let questions;
  let index;
  let solved;

  function showQuestion() {
    const question = questions[index];
    feedback.hidden = true;
    progress.value = index + 1;
    progressLabel.textContent = `${index + 1} / ${questions.length}`;
    choices.forEach((button, choice) => {
      button.textContent = question.choices[choice].expression;
      button.disabled = false;
      delete button.dataset.state;
    });
    prompt.focus({preventScroll: true});
  }

  function beginRound() {
    questions = compareRounds[roundIndex];
    index = 0;
    solved = 0;
    startScreen.hidden = true;
    endScreen.hidden = true;
    roundScreen.hidden = false;
    showQuestion();
  }

  function playAgain() {
    roundIndex = (roundIndex + 1) % compareRounds.length;
    beginRound();
  }

  function answer(choice) {
    const question = questions[index];
    const correct = choice === question.answer;
    if (correct) solved++;
    choices.forEach((button, option) => {
      button.disabled = true;
      if (option === question.answer) button.dataset.state = 'correct';
      else if (option === choice) button.dataset.state = 'wrong';
      equations[option].textContent = question.choices[option].equation;
    });
    verdict.textContent = correct ? copy.correct : copy.incorrect;
    feedback.dataset.state = correct ? 'correct' : 'wrong';
    tip.textContent = copy[question.tip] ?? '';
    tip.hidden = !tip.textContent;
    next.textContent = index === questions.length - 1 ? copy.finish : copy.next;
    feedback.hidden = false;
    verdict.focus();
  }

  for (const [choice, button] of choices.entries()) {
    button.addEventListener('click', () => answer(choice));
  }
  for (const [choice, button] of openingChoices.entries()) {
    button.textContent = compareRounds[roundIndex][0].choices[choice].expression;
    button.disabled = false;
    button.addEventListener('click', () => {
      beginRound();
      answer(choice);
    });
  }
  next.addEventListener('click', () => {
    index++;
    if (index < questions.length) {
      showQuestion();
      return;
    }
    roundScreen.hidden = true;
    byId('score').textContent = copy.score.replace('{solved}', solved);
    endScreen.hidden = false;
    byId('round-done').focus();
  });
  byId('restart').addEventListener('click', playAgain);
  start.addEventListener('click', beginRound);
  function playFromLink() {
    if (!startScreen.hidden) beginRound();
    else if (!endScreen.hidden) playAgain();
  }
  byId('hero-play').addEventListener('click', playFromLink);
  document.querySelector('.faq a[href="#play"]')?.addEventListener('click', playAgain);
  start.hidden = false;
})();
