(() => {
    'use strict';

    const roller = document.querySelector('[data-dice-roller]');
    if (!roller) return;

    const count = roller.querySelector('[data-count]');
    const sides = roller.querySelector('[data-sides]');
    const dice = roller.querySelector('[data-dice]');
    const total = roller.querySelector('[data-total]');
    const status = roller.querySelector('[role="status"]');
    const rollButton = roller.querySelector('[data-roll]');
    const language = document.documentElement.lang;
    const numbers = new Intl.NumberFormat(language, language === 'ar' ? { numberingSystem: 'arab' } : {});
    const list = new Intl.ListFormat(language);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canonical = document.querySelector('link[rel="canonical"]');
    const path = canonical ? new URL(canonical.href).pathname : window.location.pathname;
    const pips = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
    let rolls = 0;

    function showFaces(values, sideCount) {
        dice.style.setProperty('--dice-columns', values.length === 4 ? 2 : Math.min(values.length, 3));
        dice.replaceChildren(...values.map((value) => {
            const face = document.createElement('span');
            face.className = 'dice-roller__die';

            if (value === null || sideCount !== 6) {
                face.textContent = value === null ? '?' : numbers.format(value);
            } else {
                face.classList.add('dice-roller__die--pips');
                for (const cell of pips[value]) {
                    const pip = document.createElement('span');
                    pip.style.gridArea = `${Math.ceil(cell / 3)} / ${(cell - 1) % 3 + 1}`;
                    face.append(pip);
                }
            }
            return face;
        }));
    }

    function resetFaces() {
        showFaces(Array(Number(count.value)).fill(null), Number(sides.value));
        total.textContent = '—';
        status.textContent = '';
    }

    function roll() {
        if (rollButton.hasAttribute('aria-disabled')) return;
        const diceCount = Number(count.value);
        const sideCount = Number(sides.value);
        const values = Array.from({ length: diceCount }, () => 1 + Math.floor(Math.random() * sideCount));

        const finish = () => {
            showFaces(values, sideCount);
            const sum = numbers.format(values.reduce((a, b) => a + b, 0));
            total.textContent = sum;
            const result = {
                roll: numbers.format(++rolls),
                faces: list.format(values.map((value) => numbers.format(value))),
                total: sum
            };
            status.textContent = roller.dataset.announcement.replace(/\{(roll|faces|total)\}/g, (_, key) => result[key]);

            roller.classList.remove('is-rolling');
            rollButton.removeAttribute('aria-disabled');
            count.disabled = false;
            sides.disabled = false;

            if (typeof window.gtag === 'function') {
                window.gtag('event', 'shared_dice_roll', {
                    app_name: 'SharedDice', lp_path: path, lp_language: language,
                    dice_count: diceCount, dice_sides: sideCount
                });
            }
        };

        if (reduceMotion.matches) {
            finish();
            return;
        }

        rollButton.setAttribute('aria-disabled', 'true');
        count.disabled = true;
        sides.disabled = true;
        roller.classList.add('is-rolling');
        window.setTimeout(finish, 240);
    }

    count.addEventListener('change', resetFaces);
    sides.addEventListener('change', resetFaces);
    rollButton.addEventListener('click', roll);
    rollButton.addEventListener('keydown', (event) => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    resetFaces();
    roller.hidden = false;
})();
