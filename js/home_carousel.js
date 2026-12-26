'use strict';

// Shared display order for the carousel and cards. Each language skips unavailable apps.
const featureOrder = [
    'FutariKotae', 'NumberPlaceHint', 'FunTopics', 'GoodLuckMaker',
    'SharedDice', 'NemuCue', 'FlagMemoryAwaAwaPon',
    'Meiro25MojiQuiz', 'VersaMemo', 'KanjiAwaAwaPon',
    'MyDreams100', 'LoanManagement', 'TimesTablesMemoryAwaAwaPon',
    'PostDrafts', 'AmidaMaker', 'MemoWinkAlbum',
    'AwaAwaPon', 'Tificat', 'LearningStatistics'
];
const params = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let playing = !reduce.matches && params.get('motion') !== 'off';
for (const oldKey of ['cards', 'trials']) {
    if (params.has(oldKey)) setParam(oldKey, null);
}
let deckAbort, timer, lastTime = 0, elapsed = 0, onScreen = true, mouseReading = false, current = -1;
const slideDuration = () => current === 0 ? (special?.duration ?? 5500) : 7000;
const pauseIcon = '<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.3"/><rect x="14" y="4" width="5" height="16" rx="1.3"/></svg>';

function setParam(key, value) {
    try {
        const url = new URL(location.href);
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
        history.replaceState(history.state, '', url);
    } catch { /* The controls also work without navigation history. */ }
}

function appName(app) {
    if (!app) return 'TakeKApp';
    if (!ja) return app.title;
    return app.title.split(' - ')[0].split('：')[0];
}

function panelContents(app) {
    if (!app) {
        if (special) return special.hero();
        return `<div class="sky-art"></div>
          <div class="wrap lead">
            <h1>${esc(ui.lead)}${ja || lang.startsWith('zh') ? '' : ' '}<em>${esc(ui.emphasis)}</em></h1>
            <p>${esc(ui.maker).replace('|','<wbr>')}</p>
          </div>`;
    }
    const action = app.trial
        ? ext(app.trial, ic('play') + (ja ? '<span><span class="web-label">ブラウザで</span>' + app.action + '</span>' : ui.trial), 'solid')
        : preview(app, ic('phone') + (app.shots.length ? ui.preview : ui.download), 'solid');
    const quickLink = ext(app.lp, (ja ? '<span><span class="web-label">アプリ</span>紹介</span>' : ui.aboutApp) + ic('out'), 'intro-link');
    const screenshot = (src, cls) => `<img data-src="${esc(src)}" alt="" class="${cls}" draggable="false">`;
    let art = screenshot(app.icon, 'big-icon');
    if (app.shots.length) {
        art = app.shots[1] ? screenshot(app.shots[1], 'behind') : '';
        art += screenshot(app.shots[0], 'front');
        if (app.id === 'TimesTablesMemoryAwaAwaPon') art += screenshot(mediaRoot + 'mascot.png', 'mascot');
    }
    const decor = '<i></i><i></i><i></i><i></i>' + ic('star') + ic('star');
    return `<div class="wrap focus-wrap">
        <div class="pitch">
            <div class="pitch-title">${img(app.icon)}<h2>${esc(appName(app))}</h2></div>
            <p>${esc(app.pitch).replace('|','<br>')}</p>
            <div class="ft-actions">${action}${quickLink}</div>
        </div>
        ${preview(app, decor + art, 'art')}
    </div>`;
}

function intro() {
    const panels = slides.map((app, i) => `
        <div class="panel ${app ? 'spot' : special ? 'film-hero' : 'sky'}" data-app="${app?.id || 'TakeKApp'}" role="group"
             aria-label="${esc(app?.title || 'TakeKApp')} · ${i+1} / ${slides.length}" inert aria-hidden="true">
          ${panelContents(app)}
        </div>`);
    return `<section class="deck" aria-label="TakeKApp · ${esc(txt.apps)}">
        <div class="panels">${panels.join('')}</div>
        <div class="remote">
            <button class="turn" data-turn="-1" aria-label="${esc(ui.prev)}">${ic('left')}</button>
            <span class="slide-status" aria-hidden="true">
                <span class="page-num" dir="ltr"></span><span class="track"><i></i></span>
            </span>
            <button class="turn" data-turn="1" aria-label="${esc(ui.next)}">${ic('right')}</button>
            <button class="autoplay"></button>
        </div>
        <div class="announce" aria-live="polite"></div>
    </section>`;
}

function suspend() {
    clearTimeout(timer);
    if (lastTime) {
        elapsed += performance.now() - lastTime;
        lastTime = 0;
    }
    $('.track i').style.animationPlayState = 'paused';
}

function schedule() {
    suspend();
    const play = $('.autoplay');
    play.title = playing ? ui.pause : ui.play;
    play.setAttribute('aria-label', play.title);
    play.innerHTML = playing ? pauseIcon : ic('play');
    $('.deck').classList.toggle('paused', !playing);
    if (!playing || !onScreen || mouseReading || document.hidden || $('dialog[open]')) return;
    lastTime = performance.now();
    $('.track i').style.animationPlayState = 'running';
    const duration = slideDuration();
    timer = setTimeout(() => turnTo(current + 1, false, 1), Math.max(0, duration - elapsed));
}

function turnTo(n, manual = false, direction = 0) {
    const next = (n + slides.length) % slides.length;
    const nodes = document.querySelectorAll('.panel');
    if (manual) {
        playing = false;
        setParam('motion', 'off');
        setParam('slide', slides[next]?.id || '0');
    }
    suspend();
    if (next !== current) {
        const deck = $('.deck');
        deck.style.setProperty('--side', direction || Math.sign(next - current));
        deck.classList.toggle('welcome', next === 0);
        if (nodes[current]?.contains(document.activeElement)) $('.turn[data-turn="1"]').focus({preventScroll:true});
        // Only fetch images for the current and the next panel.
        for (const pos of [next, (next + 1) % slides.length]) {
            for (const image of nodes[pos].querySelectorAll('img[data-src]')) {
                image.src = image.dataset.src;
                image.removeAttribute('data-src');
            }
        }
        nodes.forEach((node, k) => {
            node.inert = k !== next;
            node.setAttribute('aria-hidden', String(k !== next));
            node.classList.toggle('leaving', k === current);
            node.classList.toggle('visible', k === next);
        });
        current = next;
        elapsed = 0;
        deck.style.setProperty('--run', slideDuration() + 'ms');
        const position = (next + 1) + ' / ' + slides.length;
        $('.page-num').textContent = position;
        $('.track').replaceChildren(document.createElement('i'));
        if (manual) $('.announce').textContent = nodes[next].getAttribute('aria-label');
    }
    schedule();
}

function slideEvents() {
    deckAbort?.abort();
    deckAbort = new AbortController();
    const signal = deckAbort.signal;
    const node = $('.deck');
    const listen = (el, type, fn, options = {}) => el.addEventListener(type, fn, {...options, signal});
    mouseReading = false;
    current = -1;
    elapsed = lastTime = 0;
    onScreen = true;
    const query = new URL(location.href).searchParams.get('slide');
    const selected = slides.findIndex(app => app && app.id === query);
    const number = Number(query);
    turnTo(selected >= 0 ? selected : Number.isInteger(number) && number >= 0 && number < slides.length ? number : 0);
    listen(node, 'click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.matches('.turn')) {
            const step = Number(button.dataset.turn);
            turnTo(current + step, true, step);
        }
        if (button.matches('.autoplay')) {
            playing = !playing;
            setParam('slide', playing ? null : slides[current]?.id || '0');
            setParam('motion', playing ? null : 'off');
            schedule();
        }
    });
    listen(node, 'keydown', event => {
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        event.preventDefault();
        const step = event.key === 'ArrowLeft' ? -1 : 1;
        if (event.key === 'Home' || event.key === 'End') turnTo(event.key === 'Home' ? 0 : slides.length - 1, true);
        else turnTo(current + step, true, step);
    });
    listen(node, 'focusin', e => {
        if (e.target.matches(':focus-visible') && !e.target.closest('.autoplay')) {
            playing = false;
            schedule();
        }
    });
    listen(node, 'pointerover', e => {
        if (e.pointerType === 'mouse' && e.target.closest('.panel a,.panel button')) {
            mouseReading = true;
            schedule();
        }
    });
    listen(node, 'pointerout', e => {
        if (e.pointerType === 'mouse' && mouseReading && !e.relatedTarget?.closest?.('.panel a,.panel button')) {
            mouseReading = false;
            schedule();
        }
    });
    let start = null, blockClickUntil = 0;
    listen(node, 'pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || e.target.closest('.remote')) return;
        start = [e.clientX,e.clientY];
        suspend();
    });
    listen(window, 'pointerup', e => {
        if (!start || !e.isPrimary) return;
        const dx = start[0] - e.clientX, dy = start[1] - e.clientY;
        start = null;
        if (Math.abs(dx) > 42 && Math.abs(dx) > 1.3 * Math.abs(dy)) {
            blockClickUntil = performance.now() + 400;
            turnTo(current + Math.sign(dx), true, Math.sign(dx));
        } else schedule();
    });
    listen(node, 'click', e => {
        if (e.detail && performance.now() < blockClickUntil && !e.target.closest('.remote')) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, {capture:true});
    listen(window, 'pointercancel', () => { if (start) { start = null; schedule(); } });
    listen(node, 'dragstart', e => e.preventDefault());
    listen(document, 'visibilitychange', schedule);
    listen(reduce, 'change', () => { if (reduce.matches) { playing = false; schedule(); } });
    const observer = new IntersectionObserver(entries => {
        onScreen = entries[0].intersectionRatio >= .4;
        schedule();
    }, {threshold:[0,.4]});
    observer.observe(node);
    signal.addEventListener('abort', () => observer.disconnect());
}
