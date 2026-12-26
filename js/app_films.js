'use strict';

window.appFilms = (() => {
    // Only show a button when a Japanese film has been published for this app.
    const films = new Map([
        ['FutariKotae', {seconds: 9, prompt: 'ふたりの答え、何問そろう？'}],
        ['NumberPlaceHint', {seconds: 8, prompt: '次の一手、見つけられる？'}],
        ['FunTopics', {seconds: 8, prompt: '子どもの頃、何を勘違いしてた？'}],
        ['GoodLuckMaker', {seconds: 9, prompt: '今日の自分、どこをほめよう？'}],
        ['SharedDice', {seconds: 7, prompt: '最初のひと振り、やってみる？'}],
        ['NemuCue', {seconds: 8, prompt: '寝かしつけの前に、振動をセット。'}],
        ['FlagMemoryAwaAwaPon', {seconds: 8, prompt: '正解はA、アイルランド！'}],
        ['Meiro25MojiQuiz', {seconds: 9, prompt: '今度は自分でなぞってみよう。'}],
        ['VersaMemo', {seconds: 8, prompt: '次のアイデア、声でも残そう。'}],
        ['KanjiAwaAwaPon', {seconds: 8, prompt: '海月と海星、両方読めた？'}],
        ['MyDreams100', {seconds: 9, prompt: '次の休みに、行ってみたい場所は？'}],
        ['LoanManagement', {seconds: 8, prompt: 'わが家の返済額はどう変わる？'}],
        ['TimesTablesMemoryAwaAwaPon', {seconds: 8, prompt: '87 ＋ 36 は 123。次も解ける？'}],
        ['PostDrafts', {seconds: 7, prompt: 'いつものタグをワンタップで。'}],
        ['AmidaMaker', {seconds: 8, prompt: '次は、誰が幹事になる？'}],
        ['MemoWinkAlbum', {seconds: 8, prompt: 'どの写真に、星を降らせよう？'}],
        ['AwaAwaPon', {seconds: 8, prompt: '黄色い子のペアは左下！'}],
        ['Tificat', {seconds: 9, prompt: '次は、何を執事に頼もう？'}],
        ['LearningStatistics', {seconds: 9, prompt: '平均と中央値、どう使い分ける？'}]
    ]);

    function button(app) {
        const film = films.get(app.id);
        if (!film) return '';
        const label = esc(appName(app)) + 'の紹介動画を消音で再生（' + film.seconds + '秒）';
        return `<button type="button" class="app-film-play" data-app-film="${app.id}"
            aria-haspopup="dialog" aria-label="${label}" title="${label}">${ic('play')}${film.seconds}秒</button>`;
    }

    const audioIcon = on => `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
        <path d="M3 9h4l5-4v14l-5-4H3Z"/>
        <path d="${on ? 'M16 8c2 2 2 6 0 8m3-11c4 4 4 10 0 14' : 'm16 10 5 5m0-5-5 5'}"/></svg>`;

    function soundButton(className) {
        return `<button class="movie-sound ${className}" aria-label="音声" aria-pressed="false">
            ${audioIcon(false)}${audioIcon(true)}<span>音声 OFF</span>
        </button>`;
    }

    // Both the individual films and the seasonal program use the same audio
    // policy. Keep the audio choice when seeking, never across dialog sessions.
    function player(dialog, signal, {source, onTime, endTitle}) {
        const video = dialog.querySelector('video');
        const sound = dialog.querySelector('.movie-sound');
        const finish = dialog.querySelector('.movie-finish');
        let initialTime = 0;

        function syncAudio() {
            const on = !video.muted && video.volume > 0;
            sound.setAttribute('aria-pressed', on);
            sound.querySelector('span').textContent = on ? '音声 ON' : '音声 OFF';
            sound.title = on ? '消音にする' : '音声をオンにする';
        }
        function silence() {
            video.muted = true;
            video.pause();
            syncAudio();
        }
        function release() {
            silence();
            initialTime = 0;
            if (video.hasAttribute('src')) {
                video.removeAttribute('src');
                video.load();
            }
        }
        function showFinish(message) {
            finish.querySelector('p').textContent = message;
            finish.hidden = false;
            if (document.activeElement === video) finish.querySelector('a:not([hidden]), button').focus({preventScroll: true});
            video.inert = true;
        }
        function play(start = 0) {
            if (finish.contains(document.activeElement)) dialog.querySelector('h2').focus({preventScroll: true});
            finish.hidden = true;
            video.inert = false;
            if (!dialog.open) {
                video.muted = true;
                syncAudio();
                const url = source();
                dialog.showModal();
                schedule();
                video.src = url;
            } else if (video.error) {
                silence();
                video.load();
            }
            // Keep play() within the user gesture, even while waiting for metadata.
            if (video.readyState === 0) initialTime = start;
            else video.currentTime = start;
            onTime?.(start);
            video.play().catch(error => {
                if (!dialog.open || error.name === 'AbortError') return;
                if (!video.error) showFinish('再生ボタンを押してもう一度お試しください。');
            });
        }

        sound.addEventListener('click', () => {
            if (video.muted || !video.volume) {
                if (!video.volume) video.volume = 0.35;
                video.muted = false;
            } else video.muted = true;
            syncAudio();
        });
        video.addEventListener('loadedmetadata', () => {
            if (initialTime && dialog.open) video.currentTime = initialTime;
            initialTime = 0;
        });
        video.addEventListener('volumechange', syncAudio);
        if (onTime) video.addEventListener('timeupdate', () => onTime(initialTime || video.currentTime));
        video.addEventListener('play', () => {
            finish.hidden = true;
            video.inert = false;
        });
        video.addEventListener('ended', () => showFinish(endTitle()));
        video.addEventListener('error', () => {
            if (dialog.open && video.error) showFinish('映像を読み込めませんでした。');
        });
        dialog.addEventListener('click', event => {
            if (event.target === dialog || event.target.closest('a')) silence();
            if (event.target.closest('[data-movie-close]')) {
                silence();
                dialog.close();
            }
        });
        dialog.addEventListener('cancel', silence);
        dialog.addEventListener('close', () => { if (!dialog.open) release(); });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && dialog.open) silence();
        }, {signal});
        window.addEventListener('pagehide', silence, {signal});
        signal.addEventListener('abort', release, {once: true});
        return play;
    }

    function mount(signal) {
        const root = $('#dynamic-app-container');
        root.insertAdjacentHTML('beforeend', `<dialog id="app-film" aria-labelledby="app-film-title">
            <div class="app-film-head">
                <h2 id="app-film-title" tabindex="-1" autofocus></h2>
                ${soundButton('app-film-sound')}
                <button class="movie-close app-film-close" data-movie-close aria-label="紹介動画を閉じる">${ic('close')}</button>
            </div>
            <div class="app-film-screen">
                <video controls muted playsinline preload="none"></video>
                <div class="movie-finish app-film-finish" hidden>
                    <img class="app-film-icon" alt="">
                    <p role="status"></p>
                    <a class="app-film-try" hidden></a>
                    <button class="app-film-replay">${ic('play')}もう一度見る</button>
                </div>
            </div>
            <a class="app-film-more">アプリの詳細を見る ${ic('arrow')}</a>
        </dialog>`);
        const dialog = $('#app-film');
        const title = $('#app-film-title');
        const trial = dialog.querySelector('.app-film-try');
        let selected;
        const play = player(dialog, signal, {
            source: () => '/media/apps/' + selected.id + '.mp4?v=2',
            endTitle: () => films.get(selected.id).prompt
        });
        dialog.querySelector('.app-film-replay').addEventListener('click', () => play());
        $('#collection').addEventListener('click', event => {
            const id = event.target.closest('[data-app-film]')?.dataset.appFilm;
            if (!films.has(id) || !byId[id]) return;
            selected = byId[id];
            const name = appName(selected);
            dialog.querySelector('.app-film-icon').src = selected.icon;
            title.innerHTML = img(selected.icon) + '<span>' + esc(name) + '</span>';
            dialog.querySelector('video').setAttribute('aria-label', name + 'の紹介動画');
            dialog.querySelector('.app-film-more').href = selected.lp;
            trial.hidden = !selected.trial;
            if (selected.trial) {
                trial.href = selected.trial;
                trial.innerHTML = 'ブラウザで' + esc(selected.action) + ic('arrow');
            } else {
                trial.removeAttribute('href');
                trial.textContent = '';
            }
            play();
        }, {signal});
    }

    return {button, mount, player, audioIcon, soundButton};
})();
