(function () {
    'use strict';

    // The App Store account's storefront is private to Apple. Use browser settings as a local estimate.
    function browserIsInFrance() {
        if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Paris') return true;
        try {
            return new Intl.Locale(navigator.language).region === 'FR';
        } catch {
            return false;
        }
    }

    if (!browserIsInFrance()) return;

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
    style.textContent = `[${hiddenAttribute}] { display: none !important; }`;
    document.head.append(style);

    function updateBadges() {
        const groups = new Set();
        for (const link of excludedLinks()) {
            link.setAttribute(hiddenAttribute, '');
            if (link.parentElement.matches('div')) groups.add(link.parentElement);
        }
        for (const group of groups) {
            const hasText = [...group.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim());
            const empty = !hasText && [...group.children].every(child => child.hasAttribute(hiddenAttribute));
            group.toggleAttribute(hiddenAttribute, empty);
        }
    }

    updateBadges();

    const dynamicCatalog = document.getElementById('dynamic-app-container');
    if (dynamicCatalog) {
        new MutationObserver(updateBadges).observe(dynamicCatalog, { childList: true, subtree: true });
    }
})();
