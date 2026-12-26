'use strict';

// The Japanese feature is optional. Removing its script and stylesheet restores
// the standard welcome panel and catalog, including normal carousel timing.
window.yearEnd2026 = (() => {
    const times = new Map([
        ['FlagMemoryAwaAwaPon', 4], ['TimesTablesMemoryAwaAwaPon', 8],
        ['KanjiAwaAwaPon', 11], ['NumberPlaceHint', 14], ['Meiro25MojiQuiz', 17],
        ['LoanManagement', 20], ['Tificat', 24], ['VersaMemo', 28], ['NemuCue', 32],
        ['MemoWinkAlbum', 36], ['GoodLuckMaker', 40], ['AmidaMaker', 44], ['FutariKotae', 48]
    ]);
    const stamp = seconds => '0:' + String(seconds).padStart(2, '0');

    function hero() {
        return `<div class="wrap film-feature">
            <img class="film-cover" fetchpriority="high" alt="" src="/media/year-end-2026/cover.jpg">
            <div class="film-tag">2026<span>年末特集</span></div>
            <h1>ひとりで、<strong>13本。</strong></h1>
            <p>2026年、日本のApp Storeに<span>送り出したアプリを一挙紹介。</span></p>
            <div class="film-actions">
                <button class="film-play" data-film-time="0" aria-haspopup="dialog" aria-describedby="film-note">
                    ${ic('play')}60秒の映像を見る
                </button>
                <button class="film-jump" data-film-browse>登場する13作へ ${ic('arrow')}</button>
            </div>
            <small id="film-note">${appFilms.audioIcon(false)}消音で再生します</small>
        </div>`;
    }

    function filters() {
        return `<div class="film-controls">
            <button class="film-shortcut" aria-label="年末特集のスライドへ戻る">${ic('arrow')}年末特集</button>
            <div class="film-filter" role="group" aria-label="表示するアプリ">
                <button data-film-filter="all" aria-pressed="true">すべて</button>
                <button data-film-filter="cast" aria-pressed="false">特集の13作</button>
            </div>
        </div>`;
    }

    function player(cast) {
        const chapters = cast.map(app => {
            const title = esc(appName(app));
            const start = times.get(app.id);
            return `<li>
                <button data-film-time="${start}" aria-label="${title}の場面を再生">
                    ${img(app.icon)}<span>${title}<small>${stamp(start)}</small></span>
                </button>
                ${ext(app.lp, '詳細' + ic('out'), '', `aria-label="${title}の詳細（新しいタブ）"`)}
            </li>`;
        });
        return `<dialog id="film-dialog" aria-labelledby="film-title">
            <div class="film-head">
                <h2 id="film-title" tabindex="-1" autofocus><span>TakeKApp 2026</span>ひとりで、13本。</h2>
                ${appFilms.soundButton('film-sound')}
                <button class="movie-close film-close" data-movie-close aria-label="映像を閉じる">${ic('close')}</button>
            </div>
            <div class="film-layout">
                <div class="film-screen">
                    <video controls muted playsinline preload="none" aria-label="2026年に日本のApp Storeでリリースした13作の紹介映像"></video>
                    <div class="movie-finish film-finish" hidden>
                        <p role="status"></p>
                        <button data-film-time="0">${ic('play')}もう一度見る</button>
                        <button data-film-browse data-movie-close>紹介した13作を見る ${ic('arrow')}</button>
                    </div>
                </div>
                <section class="film-chapters" aria-label="登場するアプリ">
                    <h3>登場するアプリ</h3>
                    <ol>${chapters.join('')}</ol>
                </section>
            </div>
        </dialog>`;
    }

    function mount(signal) {
        const root = $('#dynamic-app-container');
        const cast = Array.from(times.keys(), id => byId[id]).filter(Boolean);
        root.insertAdjacentHTML('beforeend', player(cast));
        const dialog = $('#film-dialog');
        const chapters = $('.film-chapters');
        const cues = Array.from(chapters.querySelectorAll('button'));
        let currentCue;

        function showCards(filter, jump) {
            const apps = filter === 'cast' ? cast : items;
            for (const button of root.querySelectorAll('[data-film-filter]')) {
                button.setAttribute('aria-pressed', button.dataset.filmFilter === filter);
            }
            $('#collection .count').textContent = apps.length;
            $('#collection .cards').innerHTML = apps.map(card).join('');
            if (jump) {
                $('[data-film-filter="cast"]').focus({preventScroll: true});
                $('#collection').scrollIntoView({block: 'start'});
            }
        }

        function highlight(time) {
            const cue = cues.findLast(button => Number(button.dataset.filmTime) <= time);
            if (cue === currentCue) return;
            currentCue?.removeAttribute('aria-current');
            currentCue = cue;
            if (!cue) {
                chapters.scrollTop = 0;
                return;
            }
            cue.setAttribute('aria-current', 'true');
            // Only move the list, never the document or the keyboard focus.
            if (!chapters.matches(':focus-within, :hover')) {
                const y = cue.offsetTop - (chapters.clientHeight - cue.offsetHeight) / 2;
                chapters.scrollTop = y;
            }
        }
        const play = appFilms.player(dialog, signal, {
            source() {
                const portrait = matchMedia('(max-width: 680px) and (orientation: portrait)').matches;
                dialog.classList.toggle('film-portrait', portrait);
                return '/media/year-end-2026/' + (portrait ? 'portrait' : 'landscape') + '.mp4';
            },
            onTime: highlight,
            endTitle: () => 'TakeKApp 2026'
        });
        root.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button) return;
            if (button.hasAttribute('data-film-time')) play(Number(button.dataset.filmTime));
            if (button.matches('.film-shortcut')) {
                turnTo(0, true);
                $('.film-play').focus({preventScroll: true});
                $('.deck').scrollIntoView({block: 'start'});
            }
            if (button.dataset.filmFilter) showCards(button.dataset.filmFilter, false);
            if (button.hasAttribute('data-film-browse')) showCards('cast', true);
        }, {signal});
    }

    return {duration: 14000, hero, filters, mount};
})();
