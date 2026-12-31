(() => {
  'use strict';
  // Only public template metadata belongs in reports. Never attach a draft or prompt.
  const layouts = {
    'one-page': '1枚に100個', cards: '切り取りカード', 'by-category': 'ジャンル別',
    'list-10': '1枚に10個', 'list-30': '1枚に30個', 'list-50': '1枚に50個'
  };
  const designs = {
    flowers: '花便り', forest: '森の採集ノート', cafe: '喫茶店の手帖', dawn: '透明水彩',
    mono: '白黒', mix: '花・森・喫茶店', plain: '無地'
  };
  const links = Array.from(document.querySelectorAll('a[download][data-format][data-style]'));
  function report(action, pdf) {
    if (!pdf || typeof window.gtag !== 'function') return;
    window.gtag('event', action, {
      content_type: layouts[pdf.dataset.format],
      content_id: designs[pdf.dataset.style],
      file_name: pdf.pathname
    });
  }
  function track(event) {
    if (event.defaultPrevented) return;
    const link = event.currentTarget;
    const pdf = links.find(a => a.href === link.href);
    report(link.hasAttribute('download') ? 'wish_template_download' : 'wish_template_preview',pdf);
  }
  links.forEach(a => {
    a.addEventListener('click', track);
    a.addEventListener('wish-pdf-created', () => report('wish_template_filled',a));
    a.addEventListener('wish-image-created', () => report('wish_image_filled',a));
  });

  const root = document.querySelector('.print-desk');
  if (!root) return;
  const locale = document.querySelector('#wish-locale');
  const t = locale && JSON.parse(locale.textContent);
  const get = sel => root.querySelector(sel);
  const formats = [...root.querySelectorAll('[data-layout]')];
  const themes = [...root.querySelectorAll('[data-theme]')];
  const counts = [...root.querySelectorAll('[data-limit]')];
  const pages = get('#blank-page');
  const picture = get('#blank-image');
  root.querySelectorAll('.print-view, .open-paper, .save-pdf').forEach(a => a.addEventListener('click', track));
  let layout = 'one-page', selected = root.dataset.initialTheme || 'flowers';
  let limit = Number(root.dataset.initial || 100), current;
  function imageLink() {
    const {format,style} = current.dataset;
    picture.href = 'print/' + format + '-' + style + '-' + (pages.value || 1) + '.jpg';
    picture.setAttribute('aria-label',t ? t.image+' · '+current.textContent+' · '+(pages.value || 1) : current.textContent + 'の' + (pages.value || 1) + '枚目を画像で保存');
  }
  picture?.addEventListener('click', () => report('wish_image_download', current));
  pages?.addEventListener('change', imageLink);
  function show() {
    const genre = layout === 'by-category';
    const list = layout === 'one-page';
    const format = list && limit < 100 ? 'list-' + limit : layout;
    current = links.find(a => a.dataset.format === format && (genre || a.dataset.style === selected));
    if (!current) return;
    formats.forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
    themes.forEach(b => {
      b.hidden = genre || (b.dataset.only && b.dataset.only !== layout);
      b.setAttribute('aria-pressed', !b.hidden && b.dataset.theme === selected);
    });
    if (counts.length) {
      get('#blank-count').hidden = !list;
      counts.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.limit) === limit));
    }
    get('.pick-theme').hidden = genre;
    get('.print-label').textContent = t ? (genre ? t.genre : t.design) : genre ? '10の質問から考える' : '絵柄を選ぶ';
    const target = current.getAttribute('href');
    get('.print-view').classList.toggle('is-pair', genre);
    get('.print-view').classList.toggle('is-portrait', list && limit < 100);
    get('.print-view').href = target;
    get('.print-view').setAttribute('aria-label', t ? t.view+' · '+current.textContent : current.textContent + 'のPDFを別のタブで見る');
    get('.first-paper').src = current.dataset.thumb;
    get('.second-paper').hidden = !genre;
    get('.save-pdf').href = target;
    get('.save-pdf small').textContent = current.dataset.size;
    get('.save-pdf').setAttribute('aria-label', t ? t.blank+' · '+current.textContent : current.textContent + 'のPDFを保存');
    get('.print-help').textContent = current.dataset.copy;
    get('.print-caption span').textContent = current.textContent;
    get('.open-paper').href = target;
    if (pages && picture) {
      const total = genre ? 2 : list ? 1 : 4;
      pages.hidden = total === 1;
      pages.replaceChildren();
      for (let i=1; i<=total; i++) pages.add(new Option(t ? t.page+' '+i : i+'枚目',i));
      imageLink();
    }
  }
  formats.forEach(b => b.addEventListener('click', () => {
    root.dataset.chosen = 'true';
    layout = b.dataset.layout;
    if ((layout === 'cards' && selected === 'mono') || (layout === 'one-page' && selected === 'mix')) selected = 'flowers';
    show();
  }));
  counts.forEach(b => b.addEventListener('click', () => {root.dataset.chosen = 'true'; limit = Number(b.dataset.limit); show();}));
  themes.forEach(b => b.addEventListener('click', () => { selected = b.dataset.theme; root.dataset.chosen = 'true'; show(); }));
  show();
  get('.print-enhanced').hidden = false;
  get('.plain-links').hidden = true;
})();
