(() => {
  const demo = document.querySelector('[data-maze-demo]');
  if (!demo) return;

  // First pattern in the app's assets/mazes/maze_patterns_5x5.json.
  const route = [0, 5, 10, 15, 20, 21, 16, 11, 12, 17, 22, 23, 24, 19, 18, 13, 14, 9, 4, 3, 8, 7, 6, 1, 2];
  const size = 5;
  const { question, answer, start, goal, follow, ready, correct, retry } = demo.dataset;
  const letters = Array.from(question);
  const board = demo.querySelector('[data-maze-board]');
  const phrase = demo.querySelector('[data-maze-phrase]');
  const progress = demo.querySelector('[data-maze-progress]');
  const status = demo.querySelector('[data-maze-status]');
  const initial = status.textContent;
  const reset = demo.querySelector('[data-maze-reset]');
  const choices = demo.querySelector('[data-maze-choices]');
  const answers = Array.from(choices.querySelectorAll('button'));
  const cells = route.map((_, index) => {
    const order = route.indexOf(index);
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'maze-demo-cell';
    cell.dataset.cell = index;
    cell.textContent = letters[order];
    const endpoint = order === 0 ? start : order === route.length - 1 ? goal : '';
    if (endpoint) {
      const label = document.createElement('small');
      label.textContent = endpoint;
      cell.append(label);
      cell.classList.add('maze-demo-endpoint');
    }
    return cell;
  });
  board.append(...cells);

  let length = 0;
  let pointer = null;
  let solved = false;

  function render() {
    const active = route[Math.max(0, length - 1)];
    cells.forEach((cell, index) => {
      const order = route.indexOf(index);
      cell.tabIndex = index === active ? 0 : -1;
      cell.toggleAttribute('data-visited', order < length);
      cell.toggleAttribute('data-next', order === length);
    });
    progress.textContent = `${length} / ${route.length}`;
    phrase.textContent = letters.slice(0, length).join('');
    choices.hidden = length < route.length;
  }

  function setStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  function select(index, { focus = false, hint = true } = {}) {
    if (length === route.length || (length > 0 && index === route[length - 1])) return;
    if (index === route[length]) {
      length++;
    } else if (length > 1 && index === route[length - 2]) {
      length--;
    } else {
      if (hint) setStatus(follow);
      return;
    }

    render();
    const complete = length === route.length;
    setStatus(complete ? ready : initial);
    if (focus) (complete ? answers[0] : cells[index]).focus({ preventScroll: !complete });
  }

  board.addEventListener('click', event => {
    const button = event.target.closest('[data-cell]');
    if (button) select(Number(button.dataset.cell), { focus: true });
  });

  board.addEventListener('keydown', event => {
    const moves = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 };
    const move = moves[event.key];
    if (move === undefined || length === route.length) return;
    event.preventDefault();
    if (length === 0) select(route[0]);
    const current = route[length - 1];
    if ((move === -1 && current % size === 0) || (move === 1 && current % size === size - 1)) {
      setStatus(follow);
      return;
    }
    select(current + move, { focus: true });
  });

  board.addEventListener('pointerdown', event => {
    const cell = event.target.closest('[data-cell]');
    if (!cell || !event.isPrimary || event.button !== 0 || length === route.length) return;
    const index = Number(cell.dataset.cell);
    // Handle the initial tap here. Capture on the board keeps dragging active
    // when the pointer leaves a cell or returns from outside the grid.
    event.preventDefault();
    pointer = event.pointerId;
    board.setPointerCapture(pointer);
    select(index);
    cells[route[Math.max(0, length - 1)]].focus({ preventScroll: true });
  });

  board.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer) return;
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-cell]');
    if (cell && board.contains(cell)) select(Number(cell.dataset.cell), { hint: false });
  });

  board.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointer) pointer = null;
  });

  choices.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || solved) return;
    const matches = button.textContent === answer;
    button.dataset.result = matches ? 'correct' : 'wrong';
    setStatus(matches ? correct.replace('{answer}', answer) : retry);
    if (!matches) return;
    solved = true;
    answers.forEach(item => {
      item.setAttribute('aria-disabled', 'true');
      item.tabIndex = -1;
    });
  });

  reset.addEventListener('click', () => {
    length = 0;
    solved = false;
    setStatus(initial);
    answers.forEach(button => {
      delete button.dataset.result;
      button.removeAttribute('aria-disabled');
      button.removeAttribute('tabindex');
    });
    render();
    cells[route[0]].focus();
  });

  render();
  demo.hidden = false;
})();
