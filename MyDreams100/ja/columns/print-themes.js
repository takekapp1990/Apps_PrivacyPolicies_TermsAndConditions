(() => {
  'use strict';

  // Both articles use the same PDF catalog. Send only public template metadata.
  const layouts = {'one-page': '1枚に100個', cards: '切り取りカード', 'by-category': 'ジャンル別'};
  const designs = {
    flowers: '花便り', forest: '森の採集ノート', cafe: '喫茶店の手帖', dawn: '透明水彩',
    mono: '白黒', mix: '花・森・喫茶店', plain: '無地'
  };
  const links = Array.from(document.querySelectorAll('a[download][data-format][data-style]'));
  function track(event) {
    const link = event.currentTarget;
    const pdf = links.find(a => a.href === link.href);
    if (!pdf || event.defaultPrevented || typeof window.gtag !== 'function') return;
    // GA4 enhanced measurement also counts preview links as file_download.
    const action = event.type === 'wish-pdf-created' ? 'wish_template_filled'
      : link.hasAttribute('download') ? 'wish_template_download' : 'wish_template_preview';
    window.gtag('event', action, {
      content_type: layouts[pdf.dataset.format],
      content_id: designs[pdf.dataset.style],
      file_name: pdf.pathname
    });
  }
  links.forEach(a => {
    a.addEventListener('click', track);
    a.addEventListener('wish-pdf-created', track);
  });

  const root = document.querySelector('.print-desk');
  if (!root) return;
  const get = sel => root.querySelector(sel);
  const formats = Array.from(root.querySelectorAll('[data-layout]'));
  const themes = Array.from(root.querySelectorAll('[data-theme]'));
  root.querySelectorAll('.print-view, .open-paper, .save-pdf').forEach(a => a.addEventListener('click', track));
  let layout = 'one-page', selected = 'flowers';
  function show() {
    const genre = layout === 'by-category';
    const current = links.find(a => a.dataset.format === layout && (genre || a.dataset.style === selected));
    if (!current) return;
    formats.forEach(b => b.setAttribute('aria-pressed', b.dataset.layout === layout));
    themes.forEach(b => {
      b.hidden = genre || (b.dataset.only && b.dataset.only !== layout);
      b.setAttribute('aria-pressed', !b.hidden && b.dataset.theme === selected);
    });
    get('.pick-theme').hidden = genre;
    get('.print-label').textContent = genre ? '10の質問から考える' : '絵柄を選ぶ';
    const target = current.getAttribute('href');
    get('.print-view').classList.toggle('is-pair', genre);
    get('.print-view').href = target;
    get('.print-view').setAttribute('aria-label', current.textContent + 'のPDFを別のタブで見る');
    get('.first-paper').src = current.dataset.thumb;
    get('.second-paper').hidden = !genre;
    get('.save-pdf').href = target;
    get('.save-pdf small').textContent = current.dataset.size;
    get('.save-pdf').setAttribute('aria-label', current.textContent + 'のPDFを保存');
    get('.print-help').textContent = current.dataset.copy;
    get('.print-caption span').textContent = current.textContent;
    get('.open-paper').href = target;
  }
  formats.forEach(b => b.addEventListener('click', () => {
    layout = b.dataset.layout;
    if ((layout === 'cards' && selected === 'mono') || (layout === 'one-page' && selected === 'mix')) selected = 'flowers';
    show();
  }));
  themes.forEach(b => b.addEventListener('click', () => { selected = b.dataset.theme; show(); }));
  show();
  get('.print-enhanced').hidden = false;
  get('.plain-links').hidden = true;
})();
