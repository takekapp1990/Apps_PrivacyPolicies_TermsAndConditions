// Only the public template files are fetched. Draft text stays in this document.
(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const article = get('#article');
  const review = get('#review');
  if (!article || !review) return;

  const track = name => window.gtag?.('event', name);
  const number = n => String(n).padStart(3, '0');
  function el(tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  }
  function button(text, action, className) {
    const node = el('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  const groups = [...document.querySelectorAll('.chapter')];
  const selected = new Set();
  const check = get('#check');
  const save = get('#save');
  const status = get('#status');
  const issue = get('#issue');
  const zoomBox = get('.paperbox');
  const links = [...document.querySelectorAll('#template .plain-links a[download]')];
  const themeName = key => get('#template [data-theme="' + key + '"]')?.textContent.trim() || 'ジャンル別';
  let previousY = 0;
  let job = 0;
  let loading = false;
  let lastTheme = 'flowers';
  let nextId = 0;
  let paper, papers, composer, currentPage, lastBlank, downloadUrl;

  function reflect() {
    get('.floating').hidden = !selected.size;
    get('#count').textContent = selected.size + '件を選択中';
    document.body.classList.toggle('has-selection', !!selected.size);
  }
  function remove(item) {
    selected.delete(item);
    item.toggle?.setAttribute('aria-pressed', 'false');
    reflect();
  }
  function pick(item) {
    if (selected.has(item)) {
      remove(item);
      return;
    }
    if (selected.size >= 100) {
      get('#count').textContent = '100件まで選べます';
      return;
    }
    selected.add(item);
    item.toggle.setAttribute('aria-pressed', 'true');
    reflect();
    track('wish_card_add');
  }
  groups.forEach((group, genre) => {
    for (const li of group.querySelectorAll('.examples li')) {
      const original = li.querySelector('.example').textContent;
      const item = {id: nextId++, genre, text: original};
      const toggle = button('', () => pick(item), 'pick-idea');
      item.toggle = toggle;
      toggle.setAttribute('aria-pressed', 'false');
      const mark = el('i');
      mark.setAttribute('aria-hidden', 'true');
      toggle.append(...li.childNodes, mark);
      li.classList.add('interactive');
      li.append(toggle);
    }
  });
  get('.index').hidden = false;
  get('#genre').onchange = event => {
    const group = document.getElementById(event.target.value);
    if (group) {
      group.focus({preventScroll: true});
      group.scrollIntoView();
    }
    event.target.value = '';
  };

  async function loadEditor() {
    if (composer) return;
    const [module, layout] = await Promise.all([
      import('./print/composer.js'),
      fetch('print/layouts.json').then(response => {
        if (!response.ok) throw Error('layouts');
        return response.json();
      })
    ]);
    papers = links.map(link => {
      const {format: kind, style: theme} = link.dataset;
      const stem = kind + '-' + theme;
      const pages = layout[stem];
      if (pages?.flat().length !== 100) throw Error('template');
      return {link, kind, theme, stem, pages};
    });
    composer = module;
  }

  function clearDownload() {
    const retry = get('#retry-save');
    retry.hidden = true;
    retry.removeAttribute('href');
    if (downloadUrl) {
      const url = downloadUrl;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      downloadUrl = null;
    }
    status.textContent = '';
  }
  function browse() {
    job++;
    get('.editor').inert = false;
    save.textContent = '記入済みPDFを保存 ↓';
    for (const item of selected) {
      if (!item.toggle && !item.text.trim()) selected.delete(item);
    }
    clearDownload();
    review.hidden = true;
    article.hidden = false;
    document.body.classList.remove('reviewing');
    reflect();
    (selected.size ? check : get('#genre')).focus({preventScroll:true});
    window.scrollTo(0, previousY);
  }
  function openEditor() {
    previousY = window.scrollY;
    article.hidden = true;
    review.hidden = false;
    document.body.classList.add('reviewing');
    const blank = get('.save-pdf').href;
    if (blank !== lastBlank) {
      lastBlank = blank;
      paper = papers.find(p => p.link.href === blank) || papers[0];
    }
    choose(paper);
    window.scrollTo(0, 0);
    get('#review-heading').focus({preventScroll:true});
    track('wish_sheet_review');
  }
  check.onclick = async () => {
    if (loading || !selected.size) return;
    loading = true;
    check.textContent = '用紙を準備中…';
    try {
      await loadEditor();
      if (!selected.size) return;
      history.pushState({wishReview:true}, '', '#review');
      openEditor();
    } catch {
      if (!review.hidden) browse();
      get('#count').textContent = '用紙を読み込めません。再試行してください。';
    } finally {
      loading = false;
      check.textContent = '用紙で確認する →';
    }
  };
  function back() {
    if (history.state?.wishReview) history.back();
    else browse();
  }
  get('#back').onclick = get('#more').onclick = back;
  window.addEventListener('popstate', () => {
    if (location.hash === '#review' && selected.size && composer) {
      if (review.hidden) openEditor();
    } else if (!review.hidden) {
      browse();
    }
  });
  get('#review a[href="#template"]').onclick = event => {
    event.preventDefault();
    history.replaceState(null, '', '#template');
    browse();
    get('#template').scrollIntoView();
  };
  for (const link of document.querySelectorAll('a[href="#app"]')) {
    link.addEventListener('click', event => {
      if (review.hidden) return;
      event.preventDefault();
      get('#app').scrollIntoView();
    });
  }

  function clearCopy() {
    get('#copied').textContent = '';
    get('#manual').hidden = true;
    get('#manual').value = '';
  }
  async function copy(item) {
    clearCopy();
    const text = item ? item.text.trim() : rows().map(row => row.text).filter(Boolean).join('\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      get('#copied').textContent = item ? '1件コピーしました。' : 'まとめてコピーしました。';
      track(item ? 'wish_card_copy' : 'wish_list_copy');
    } catch {
      get('#copied').textContent = '選択した文章をコピーしてください。';
      const manual = get('#manual');
      manual.hidden = false;
      manual.value = text;
      manual.focus();
      manual.select();
    }
  }
  get('#copy-all').onclick = () => copy();

  // Grouped sheets reserve ten spaces per topic. Other sheets follow selection order.
  function rows() {
    const grouped = paper.kind === 'by-category';
    const items = [...selected];
    if (grouped) items.sort((a,b) => a.genre - b.genre);
    const ranks = groups.map(() => 0);
    const length = paper.pages[0].length;
    return items.map((item, index) => {
      const rank = ranks[item.genre]++;
      const slot = grouped ? item.genre * 10 + rank : index;
      const overflow = grouped && rank >= 10;
      const page = Math.floor(slot / length);
      const lines = overflow ? null : paper.pages[page][slot % length];
      return {item, slot, page, lines, text:item.text.trim()};
    });
  }
  function prepare() {
    return rows().map(row => {
      const {item,lines,text} = row;
      if (!lines) return {...row,parts:null};
      if (item.cached?.lines !== lines || item.cached.text !== text) {
        item.cached = {lines, text, parts:composer.lettering(row)};
      }
      return {...row,parts:item.cached.parts};
    });
  }
  function zoom(on) {
    zoomBox.classList.toggle('zoomed', on);
    get('#zoom').textContent = on ? '全体' : '拡大';
    get('#zoom').setAttribute('aria-pressed', on);
    if (!on) return;
    const row = rows().find(r => r.page === currentPage && r.lines);
    const [x,y] = row?.lines[0] || [0,0];
    const [w,h] = paper.kind === 'by-category' ? [210,297] : [297,210];
    zoomBox.scrollTo(Math.max(0,(x-21)*zoomBox.scrollWidth/w), Math.max(0,(y-20)*zoomBox.scrollHeight/h));
  }
  get('#zoom').onclick = () => zoom(!zoomBox.classList.contains('zoomed'));

  function redraw() {
    const draft = prepare();
    const invalid = draft.filter(row => !row.parts);
    for (const {item,parts,lines,text} of draft) {
      const field = item.field;
      field.setAttribute('aria-invalid', !parts);
      field.parentElement.querySelector('p').textContent = parts ? ''
        : !lines ? 'このジャンルは10件までです。別のジャンルか用紙を選んでください。'
        : !text ? '言葉を入れるか、この行を外してください。'
        : 'この欄には収まりません。短くするか、別の用紙を選んでください。';
    }
    save.disabled = invalid.length > 0;
    issue.hidden = !invalid.length;
    if (invalid.length) {
      issue.textContent = invalid.length + '件の入力を確認する ↑';
      issue.onclick = () => invalid[0].item.field.focus();
    }
    for (const [i,control] of [...get('#pagebuttons').children].entries()) {
      control.setAttribute('aria-pressed', i === currentPage);
    }
    composer.draw(get('#page'), paper, draft, currentPage).catch(() => {
      get('#page').width = 0;
      status.textContent = '見本を表示できません。用紙を選び直してください。';
    });
  }
  function editRow({item, slot, page, lines}) {
    const row = el('div','','edit-row');
    const label = el('label', lines ? number(slot + 1) : '—');
    const field = el('textarea');
    field.rows = 2;
    item.field = field;
    label.htmlFor = field.id = 'edit' + item.id;
    field.value = item.text;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.placeholder = 'やりたいことを書く';
    field.setAttribute('aria-label', label.textContent + 'のやりたいこと');
    const error = el('p');
    error.id = 'error' + item.id;
    field.setAttribute('aria-describedby',error.id);
    field.onfocus = () => {
      if (lines && currentPage !== page) {
        currentPage = page;
        zoom(false);
        redraw();
      }
    };
    field.oninput = () => {
      clearDownload();
      clearCopy();
      item.text = field.value.replace(/\r?\n/g, ' ');
      if (lines) currentPage = page;
      redraw();
    };
    field.onchange = () => track('wish_card_edit');
    const omit = button('×', () => {
      remove(item);
      if (!selected.size) return back();
      choose(paper);
      const next = [...selected][Math.min(slot, selected.size-1)];
      next.field.focus({preventScroll:true});
    },'omit');
    omit.setAttribute('aria-label', label.textContent + 'を外す');
    const single = button('コピー', async () => {
      if (!item.text.trim()) return field.focus();
      await copy(item);
      if (get('#manual').hidden) single.textContent = '済み';
    });
    field.addEventListener('input', () => single.textContent = 'コピー');
    single.setAttribute('aria-label', label.textContent + 'をコピー');
    row.append(label,field,single,omit,error);
    if (!item.toggle && paper.kind === 'by-category') {
      const select = el('select');
      select.setAttribute('aria-label',label.textContent + 'のジャンル');
      groups.forEach((g,i) => select.add(new Option(get('#genre').options[i+1].text,i)));
      select.value = item.genre;
      select.onchange = () => {
        item.genre = Number(select.value);
        choose(paper);
        item.field.focus();
      };
      row.append(select);
    }
    get('#fields').append(row);
  }
  get('#write').onclick = () => {
    if (selected.size >= 100) return;
    const counts = groups.map(() => 0);
    for (const item of selected) counts[item.genre]++;
    let genre = [...selected].at(-1)?.genre || 0;
    if (counts[genre] >= 10) genre = counts.findIndex(n => n < 10);
    const item = {id:nextId++, genre, text:''};
    selected.add(item);
    reflect();
    choose(paper);
    item.field.focus();
    track('wish_card_add');
  };
  function choose(next) {
    clearDownload();
    clearCopy();
    zoom(false);
    paper = next;
    const grouped = paper.kind === 'by-category';
    if (!grouped) lastTheme = paper.theme;
    const entries = rows();
    currentPage = entries[0].page;
    get('#amount').textContent = entries.length;
    get('#write').disabled = entries.length >= 100;
    get('#rule').textContent = grouped ? 'ジャンルごとに、最初の欄から入ります。' : '選んだ順に、001から入ります。';
    get('#label').textContent = themeName(paper.theme)+' ・ '+paper.link.dataset.size;
    get('#fields').replaceChildren();
    entries.forEach(editRow);
    for (const b of document.querySelectorAll('[data-kind]')) {
      b.setAttribute('aria-pressed', b.dataset.kind === paper.kind);
    }
    const designs = get('#designs');
    designs.replaceChildren();
    designs.hidden = grouped;
    if (!grouped) for (const p of papers.filter(p => p.kind === paper.kind)) {
      const b = button(themeName(p.theme), () => choose(p));
      b.setAttribute('aria-pressed', p === paper);
      const swatch = get('#template [data-theme="' + p.theme + '"] img');
      if (swatch) b.prepend(swatch.cloneNode());
      designs.append(b);
    }
    const controls = get('#pagebuttons');
    controls.replaceChildren();
    if (paper.pages.length > 1) paper.pages.forEach((_,i) => {
      const b = button(i+1, () => {currentPage = i; zoom(false); redraw();});
      b.setAttribute('aria-label', (i+1)+'枚目を見る');
      controls.append(b);
    });
    redraw();
  }
  for (const b of document.querySelectorAll('[data-kind]')) {
    b.onclick = () => {
      const options = papers.filter(p => p.kind === b.dataset.kind);
      choose(options.find(p => p.theme === lastTheme) || options[0]);
    };
  }

  save.onclick = async () => {
    const draft = prepare();
    if (save.disabled || !draft.length || draft.some(row => !row.parts)) return;
    const task = ++job;
    clearDownload();
    save.disabled = true;
    get('.editor').inert = true;
    save.textContent = 'PDFを作成中…';
    try {
      const bytes = await composer.writePDF(paper, draft);
      if (task !== job || review.hidden) return;
      downloadUrl = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      const retry = get('#retry-save');
      retry.href = downloadUrl;
      retry.download = '記入済み-' + paper.link.getAttribute('href');
      retry.hidden = false;
      retry.click();
      status.textContent = '記入済みのPDFを作成しました。';
      paper.link.dispatchEvent(new Event('wish-pdf-created'));
    } catch {
      if (task === job) status.textContent = 'PDFを作成できませんでした。入力内容は残っています。通信状況を確認して再度お試しください。';
    } finally {
      if (task === job) {
        get('.editor').inert = false;
        save.disabled = false;
        save.textContent = '記入済みPDFを保存 ↓';
      }
    }
  };
})();
