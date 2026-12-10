(function () {
    'use strict';

    if (window.__takekAppStoreAnalyticsInitialized) return;
    window.__takekAppStoreAnalyticsInitialized = true;

    const STORE_HOSTS = {
        'apps.apple.com': 'app_store',
        'apple.co': 'app_store',
        'toolbox.marketingtools.apple.com': 'app_store',
        'play.google.com': 'google_play'
    };

    function getSourcePage() {
        const canonical = document.querySelector('link[rel="canonical"]');
        try {
            return new URL(canonical ? canonical.href : window.location.href, window.location.href);
        } catch (error) {
            return new URL(window.location.href);
        }
    }

    function getLinkPosition(link, card) {
        if (card) return 'app_list';
        if (link.dataset.analyticsPosition) return link.dataset.analyticsPosition;

        const section = link.closest('section[id]');
        if (section) return section.id;
        if (link.closest('.hero')) return 'hero';
        if (link.closest('header')) return 'header';
        if (link.closest('footer')) return 'footer';
        return 'content';
    }

    function getAppName(link, pathParts, card) {
        if (link.dataset.analyticsApp) return link.dataset.analyticsApp;
        const appPage = card?.querySelector('.card-title a[href]');
        if (appPage) {
            return new URL(appPage.href).pathname.split('/').filter(Boolean)[0] || 'takekapp';
        }
        return pathParts[0] || 'takekapp';
    }

    function trackYahooStoreClick(storeName) {
        const conversions = window.takekYahooStoreConversions;
        const conversion = conversions && conversions[storeName];
        if (!conversion || typeof window.ytag !== 'function') return;

        window.ytag({
            type: 'yjad_conversion',
            config: {
                yahoo_ydn_conv_io: conversion.yahoo_ydn_conv_io,
                yahoo_ydn_conv_label: conversion.yahoo_ydn_conv_label,
                yahoo_ydn_conv_transaction_id: '',
                yahoo_ydn_conv_value: '0'
            }
        });
    }

    document.addEventListener('click', function (event) {
        if (!(event.target instanceof Element)) return;

        const link = event.target.closest('a[href]');
        if (!link) return;

        let destination;
        try {
            destination = new URL(link.href, window.location.href);
        } catch (error) {
            return;
        }

        const storeName = STORE_HOSTS[destination.hostname];
        if (!storeName) return;

        const sourcePage = getSourcePage();
        const pathParts = sourcePage.pathname.split('/').filter(Boolean);

        if (typeof window.gtag === 'function') {
            const card = link.closest('#apps .app-card');
            const payload = {
                store_name: storeName,
                app_name: getAppName(link, pathParts, card),
                lp_language: document.documentElement.lang,
                lp_path: sourcePage.pathname,
                link_url: destination.href,
                link_position: getLinkPosition(link, card)
            };
            const cardRow = card?.closest('.row');
            if (cardRow) {
                payload.card_position = [...cardRow.querySelectorAll('.app-card')].indexOf(card) + 1;
            }
            window.gtag('event', 'app_store_click', payload);
        }

        trackYahooStoreClick(storeName);
    }, { capture: true });
})();
