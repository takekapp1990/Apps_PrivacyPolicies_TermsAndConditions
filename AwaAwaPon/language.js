(() => {
  const pages = {"ja": "ja/landing_page_ja.html", "en": "en/landing_page_en.html", "de": "de/landing_page_de.html", "ko": "ko/landing_page_ko.html", "es": "es/landing_page_es.html", "pt-BR": "pt-BR/landing_page_pt-BR.html", "zh-Hans": "zh-Hans/landing_page_zh-Hans.html", "zh-Hant": "zh-Hant/landing_page_zh-Hant.html"};
  const root = new URL('./', document.currentScript.src);
  const match = tag => {
    const [code, ...parts] = String(tag).toLowerCase().split(/[-_]/);
    if (code === 'zh') return !parts.includes('hans') && parts.some(s => ['tw','hk','mo','hant'].includes(s)) ? 'zh-Hant' : 'zh-Hans';
    if (code === 'pt') return 'pt-BR';
    return Object.hasOwn(pages, code) ? code : null;
  };
  function destination(lang) {
    const url = new URL(pages[lang], root);
    url.search = location.search;
    url.searchParams.delete('lang');
    url.hash = location.hash;
    return url;
  }
  const query = match(new URLSearchParams(location.search).get('lang'));
  if (document.body.hasAttribute('data-awa-index')) {
    let saved;
    try { saved = match(localStorage.getItem('awa-language') || localStorage.getItem('preferred-language')); } catch {}
    const preferred = (navigator.languages?.length ? navigator.languages : [navigator.language]).map(match).find(Boolean);
    location.replace(destination(query || saved || preferred || 'en'));
    return;
  }
  if (query && query !== document.documentElement.lang) {
    location.replace(destination(query));
    return;
  }
  const picker = document.querySelector('[data-awa-language]');
  picker.addEventListener('change', () => {
    try { localStorage.setItem('awa-language', picker.value); } catch {}
    location.assign(destination(picker.value));
  });
  addEventListener('pageshow', () => { picker.value = document.documentElement.lang; });
})();
