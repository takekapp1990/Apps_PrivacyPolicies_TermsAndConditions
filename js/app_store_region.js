(function () {
    'use strict';

    const storageKey = 'takekapp.app-store-region';
    const regionParam = 'app-store-region';
    const hiddenAttribute = 'data-takekapp-store-region-hidden';

    // App Store Connect: France (FRA), checked 2026-12-10.
    const unavailableInFrance = new Set([
        '6813485758', // VersaMemo
        '6776966794', // Meiro25MojiQuiz
        '6758781267', // MemoWinkAlbum
        '6758233715', // NumberPlaceHint
        '6746962336', // AwaAwaPon
        '6444006469', // FunTopics
        '6698863339', // GoodLuckMaker
        '1583535228', // SharedDice
        '6751042472', // MyDreams100
        '6762003829', // Tificat
        '6752572268', // PostDrafts
        '6757838084', // KanjiAwaAwaPon
        '6757128485', // FlagMemoryAwaAwaPon
        '6757520572', // TimesTablesMemoryAwaAwaPon
    ]);
    const memoWinkShortLinks = new Set([
        '/47jIi2R', '/4aPIR5q', '/4chXYal', '/4cjDAFT', '/4l1Qb2R', '/4u3vDuT',
    ]);
    const labels = {
        en: ['App Store country or region', 'Other countries or regions', 'France'],
        fr: ['Pays ou région de l’App Store', 'Autres pays et régions', 'France'],
        ja: ['App Storeの国・地域', 'その他の国・地域', 'フランス'],
    };

    const catalog = document.querySelector('#apps');
    const scope = catalog || document.body;
    const appleLinks = 'a[href*="apps.apple.com/"], a[href*="itunes.apple.com/"], a[href*="apple.co/"]';

    function appStoreId(link) {
        const url = new URL(link.href);
        if (url.hostname === 'apple.co' && memoWinkShortLinks.has(url.pathname)) return '6758781267';
        if (url.hostname !== 'apps.apple.com' && url.hostname !== 'itunes.apple.com') return null;
        return url.pathname.match(/\/id(\d+)(?:\/|$)/)?.[1];
    }

    const excludedLinks = () => [...scope.querySelectorAll(appleLinks)].filter(
        link => (link.hasAttribute('data-app-store-link') || link.querySelector('img, svg')) &&
            unavailableInFrance.has(appStoreId(link))
    );
    if (!catalog && !excludedLinks().length) return;

    const style = document.createElement('style');
    style.textContent = `
        [${hiddenAttribute}] { display: none !important; }
        .takekapp-store-region {
            display: flex; flex-wrap: wrap; gap: .35rem .65rem; align-items: center;
            width: fit-content; max-width: calc(100% - 2rem); margin: .75rem auto;
            font: 500 .875rem/1.4 system-ui, sans-serif;
        }
        .takekapp-store-region select {
            max-width: 100%; min-height: 2.5rem; padding: .25rem .5rem;
            font: inherit; color: CanvasText; background: Canvas;
            border: 1px solid currentColor; border-radius: .4rem;
        }
    `;
    document.head.append(style);

    const control = document.createElement('label');
    control.className = 'takekapp-store-region';
    const label = document.createElement('span');
    const select = document.createElement('select');
    select.name = regionParam;
    const other = new Option('', 'other');
    const france = new Option('', 'FR');
    select.add(other);
    select.add(france);
    control.append(label, select);
    if (catalog) {
        catalog.prepend(control);
    } else {
        const footer = document.querySelector('footer');
        if (footer) footer.before(control);
        else document.body.append(control);
    }

    function localizeControl() {
        const pageLanguage = document.documentElement.lang.toLowerCase().split(/[-_]/)[0];
        const language = Object.hasOwn(labels, pageLanguage) ? pageLanguage : 'en';
        control.lang = language;
        const [name, defaultRegion, franceRegion] = labels[language];
        label.textContent = name;
        other.textContent = defaultRegion;
        france.textContent = franceRegion;
    }

    function remember(value) {
        try {
            localStorage.setItem(storageKey, value);
        } catch {
            // The choice still applies to the current page.
        }
    }

    function initialRegion() {
        const requested = new URL(location.href).searchParams.get(regionParam);
        if (requested === 'FR' || requested === 'other') {
            remember(requested);
            return requested;
        }
        try {
            return localStorage.getItem(storageKey) === 'FR' ? 'FR' : 'other';
        } catch {
            return 'other';
        }
    }

    function updateBadges() {
        const hide = select.value === 'FR';
        const groups = new Set();
        for (const link of excludedLinks()) {
            link.toggleAttribute(hiddenAttribute, hide);
            if (link.parentElement.matches('div')) groups.add(link.parentElement);
        }
        for (const group of groups) {
            const hasText = [...group.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
            const empty = !hasText && [...group.children].every(child => child.hasAttribute(hiddenAttribute));
            group.toggleAttribute(hiddenAttribute, hide && empty);
        }
    }

    localizeControl();
    select.value = initialRegion();
    updateBadges();

    select.addEventListener('change', () => {
        remember(select.value);
        const url = new URL(location.href);
        url.searchParams.set(regionParam, select.value);
        try {
            history.replaceState(history.state, '', url);
        } catch {
            // Links can be hidden in the current page even when the URL cannot be updated.
        }
        updateBadges();
    });

    if (catalog) {
        const dynamicCatalog = document.getElementById('dynamic-app-container');
        if (dynamicCatalog) {
            new MutationObserver(updateBadges).observe(dynamicCatalog, { childList: true, subtree: true });
        }
        new MutationObserver(localizeControl).observe(document.documentElement, {
            attributes: true, attributeFilter: ['lang'],
        });
    }
})();
