(() => {
    'use strict';

    const roller = document.querySelector('[data-dice-roller]');
    if (!roller) return;
    const count = roller.querySelector('[data-count]');
    const sides = roller.querySelector('[data-sides]');
    const dice = roller.querySelector('[data-dice]');
    const total = roller.querySelector('[data-total]');
    const status = roller.querySelector('[role="status"]');
    const steps = roller.querySelectorAll('[data-step]');
    const rollButtons = roller.querySelectorAll('[data-roll], #stage');
    const sharing = document.querySelector('dialog.sharing');
    const shareButtons = document.querySelectorAll('[data-share]');
    const screen = document.getElementById('screen-view');
    const language = document.documentElement.lang;
    const numbers = new Intl.NumberFormat(language, language === 'ar' ? { numberingSystem: 'arab' } : {});
    const list = new Intl.ListFormat(language);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const canonical = document.querySelector('link[rel="canonical"]');
    const path = canonical ? new URL(canonical.href).pathname : window.location.pathname;
    const pips = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
    let rolls = 0;
    let rolling = false;
    let visibleTotal;

    function makeFace(value) {
        const face = document.createElement('span');
        face.className = 'die';
        if (sides.value !== '6') {
            face.classList.add('numeric');
            face.textContent = numbers.format(value);
        } else {
            for (const cell of pips[value]) {
                const pip = document.createElement('i');
                pip.style.gridArea = Math.ceil(cell / 3) + '/' + ((cell - 1) % 3 + 1);
                face.append(pip);
            }
        }
        return face;
    }

    function updateControls() {
        count.disabled = sides.disabled = rolling;
        for (const button of steps) {
            const next = Number(count.value) + Number(button.dataset.step);
            button.disabled = rolling || next < 1 || next > count.options.length;
        }
        for (const button of rollButtons) button.setAttribute('aria-disabled', String(rolling));
        for (const button of shareButtons) button.disabled = rolling;
        roller.classList.toggle('rolling', rolling);
    }

    function showFaces(values, sample) {
        dice.dataset.n = values.length;
        dice.replaceChildren(...values.map(makeFace));
        visibleTotal = numbers.format(values.reduce((a, b) => a + b, 0));
        roller.querySelector('[data-sample]').hidden = !sample;
        roller.querySelector('[data-sum]').hidden = total.hidden = sample;
        total.textContent = sample ? '' : visibleTotal;
        sharing.querySelector('[data-example]').hidden = !sample;
        sharing.querySelector('[data-after]').hidden = sample;
        updateControls();
    }

    function resetFaces() {
        // The initial 2 and 4 match the app screenshot. Never count an example as a roll.
        const sample = [2, 4, 1, 3, 5, 6].slice(0, Number(count.value));
        showFaces(sample.map(value => (value - 1) % Number(sides.value) + 1), true);
        status.textContent = '';
    }

    function roll() {
        if (rolling) return;
        const diceCount = Number(count.value);
        const sideCount = Number(sides.value);
        const values = Array.from({ length: diceCount }, () => 1 + Math.floor(Math.random() * sideCount));

        const finish = () => {
            rolling = false;
            showFaces(values, false);
            const result = {
                roll: numbers.format(++rolls),
                faces: list.format(values.map(value => numbers.format(value))),
                total: visibleTotal
            };
            status.textContent = roller.dataset.announcement.replace(/\{(roll|faces|total)\}/g, (_, key) => result[key]);
            if (typeof window.gtag === 'function') {
                window.gtag('event', 'shared_dice_roll', {
                    app_name: 'SharedDice', lp_path: path, lp_language: language,
                    dice_count: diceCount, dice_sides: sideCount
                });
            }
        };

        if (reduceMotion.matches) {
            finish();
        } else {
            rolling = true;
            updateControls();
            // Switch to the new faces at the top of the bounce without restarting it.
            window.setTimeout(() => {
                for (const [i, face] of Array.from(dice.children).entries()) {
                    face.replaceChildren(...makeFace(values[i]).childNodes);
                }
            }, 170);
            window.setTimeout(finish, 420);
        }
    }

    function showSharing() {
        // This is a local illustration. Never transmit any faces or room information.
        for (const preview of sharing.querySelectorAll('.mini')) {
            preview.dataset.count = dice.dataset.n;
            preview.replaceChildren(...Array.from(dice.children, face => face.cloneNode(true)));
            preview.nextElementSibling.querySelector('strong').textContent = visibleTotal;
        }
        sharing.showModal();
    }

    count.addEventListener('change', resetFaces);
    sides.addEventListener('change', resetFaces);
    for (const step of steps) {
        step.addEventListener('click', () => {
            count.selectedIndex += Number(step.dataset.step);
            resetFaces();
        });
    }
    for (const button of rollButtons) {
        button.addEventListener('click', roll);
        button.addEventListener('keydown', event => {
            if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        });
    }
    resetFaces();
    roller.hidden = false;

    if (!sharing.showModal) {
        roller.querySelector('.recap').hidden = true;
        return;
    }
    // Use the same controls in both sizes so the roll, settings and announcements survive resizing.
    const table = document.querySelector('dialog.table-view');
    const expand = roller.querySelector('.expand');
    const collapse = roller.querySelector('.collapse');
    expand.hidden = false;
    expand.addEventListener('click', () => {
        table.parentElement.style.minHeight = roller.offsetHeight + 'px';
        expand.hidden = true;
        collapse.hidden = false;
        table.append(roller);
        table.showModal();
        collapse.focus({ preventScroll: true });
    });
    table.addEventListener('close', () => {
        table.before(roller);
        table.parentElement.style.minHeight = '';
        collapse.hidden = true;
        expand.hidden = false;
        expand.focus({ preventScroll: true });
    });
    collapse.addEventListener('click', () => table.close());
    for (const button of shareButtons) {
        button.hidden = false;
        button.addEventListener('click', showSharing);
    }
    for (const trigger of document.querySelectorAll('[data-shot]')) {
        trigger.hidden = false;
        trigger.addEventListener('click', event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            const image = document.querySelector('.gallery [data-shot="' + trigger.dataset.shot + '"] img');
            screen.querySelector('[data-zoom]').src = image.src;
            screen.querySelector('h2').textContent = image.alt;
            screen.showModal();
        });
    }
    for (const dialog of [sharing, screen, table]) {
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
    }
})();
