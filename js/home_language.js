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

function switchLanguage(lang, manual = true) {
    if (!Object.hasOwn(homeLocales, lang)) return;
    const text = getHomeText(lang);
    const tag = homeLanguageTag(lang);
    const staticLanguage = lang === 'ja' || lang === 'en';
    const contentLanguage = lang === 'ja' ? 'ja' : 'en';

    for (const element of document.querySelectorAll('.content-ja, .content-en')) {
        element.classList.toggle('active', element.classList.contains('content-' + contentLanguage) &&
            (staticLanguage || element.id !== 'apps-en'));
    }

    const dynamicContainer = document.getElementById('dynamic-app-container');
    dynamicContainer.style.display = staticLanguage ? 'none' : 'block';
    if (!staticLanguage) renderApps(lang, text);

    document.documentElement.lang = tag;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = 'TakeKApp · ' + text.apps;
    document.getElementById('hero-title-en').textContent = document.title;
    document.getElementById('languageDropdown').textContent = text.language;

    for (const element of document.querySelectorAll('[data-home-text]')) {
        element.textContent = text[element.dataset.homeText];
        element.lang = tag;
    }
    for (const element of document.querySelectorAll('[data-home-label]')) {
        element.setAttribute('aria-label', text[element.dataset.homeLabel]);
    }
    for (const button of document.querySelectorAll('[data-home-language]')) {
        if (button.dataset.homeLanguage === lang) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
    }

    if (!manual) return;
    try {
        localStorage.setItem('preferred-language', lang);
    } catch (error) {
        // The URL can still remember the selection.
    }
    try {
        const url = new URL(window.location.href);
        url.searchParams.set('lang', lang);
        window.history.replaceState(window.history.state, '', url);
    } catch (error) {
        // The selected language is already visible.
    }
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelector('.language-switcher').addEventListener('click', event => {
        const button = event.target.closest('[data-home-language]');
        if (button) switchLanguage(button.dataset.homeLanguage);
    });
    switchLanguage(getPreferredLanguage(), false);
});
