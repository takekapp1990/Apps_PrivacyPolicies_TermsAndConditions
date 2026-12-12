function matchHomeLanguage(tag) {
    const [language, ...variants] = (tag || '').toLowerCase().split(/[-_]/);
    if (language === 'zh') {
        return variants.some(variant => ['hant', 'tw', 'hk', 'mo'].includes(variant)) ? 'zh_TW' : 'zh_CN';
    }
    if (language === 'pt' && variants.includes('pt')) return 'pt_PT';
    if (language === 'nb' || language === 'nn') return 'no';
    return Object.hasOwn(homeLocales, language) ? language : null;
}

function getPreferredLanguage() {
    const requested = matchHomeLanguage(new URLSearchParams(window.location.search).get('lang'));
    if (requested) return requested;
    try {
        const saved = matchHomeLanguage(localStorage.getItem('preferred-language'));
        if (saved) return saved;
    } catch (error) {
        // Language selection works with browser storage disabled.
    }

    const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language];
    return browserLanguages.map(matchHomeLanguage).find(Boolean) || 'en';
}

function switchLanguage(language) {
    if (!Object.hasOwn(homeLocales, language) || lang === language) return;
    const selected = slides[current]?.id;
    lang = language;
    setParam('lang', language);
    setParam('slide', selected && homePitches[selected][lang] ? selected : null);
    try {
        localStorage.setItem('preferred-language', lang);
    } catch {
        // The URL still reflects the selected language.
    }
    render();
    $('.language select').focus({ preventScroll: true });
}
