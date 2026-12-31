// Only the public template files are fetched. Draft text stays in this document.
(() => {
  'use strict';
  const get = selector => document.querySelector(selector);
  const article = get('#article');
  const review = get('#review');
  if (!article || !review) return;

  const locale = get('#wish-locale');
  const t = locale && JSON.parse(locale.textContent);
  const track = name => window.gtag?.('event', name);
  const number = n => String(n).padStart(paper.limit < 100 ? 2 : 3, '0');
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

  // The same example can be picked either in a chapter or in a set of suggestions.
  const originals = [];
  function markItem(item, on) {
    for (const b of item.buttons || []) b.setAttribute('aria-pressed', on);
  }
  const chapters = [...document.querySelectorAll('.chapter')];
  const groups = t?.groups || ['休日の過ごし方','旅・おでかけ','食べたいもの','趣味・ものづくり','友達・家族',
    '家・暮らし','学び・仕事','体を動かす','季節の楽しみ','これからの自分'];
  const selected = new Set();
  const check = get('#check');
  const save = get('#save');
  const saveImage = get('#save-image');
  const status = get('#status');
  const issue = get('#issue');
  const zoomBox = get('.paperbox');
  const links = [...document.querySelectorAll('#template .plain-links a[download]')];
  const themeName = key => get('#template [data-theme="' + key + '"]')?.textContent.trim() || t?.genre || 'ジャンル別';
  let previousY = 0;
  let job = 0;
  let loading = false;
  let lastTheme = 'flowers';
  let nextId = 0;
  let paper, papers, composer, currentPage, lastBlank, downloadUrl;

  function reflect() {
    if (!writing.hidden) countLines();
    else protectDraft();
    get('.floating').hidden = !selected.size;
    get('#count').textContent = t ? t.mine + ' · ' + selected.size : selected.size + '件のリスト';
    document.body.classList.toggle('has-selection', !!selected.size);
  }
  function remove(item) {
    selected.delete(item);
    markItem(item, false);
    reflect();
  }
  function pick(item) {
    if (selected.has(item)) {
      remove(item);
      return;
    }
    if (selected.size >= 100) {
      get('#count').textContent = t ? '100 / 100' : '100件まで選べます';
      return;
    }
    selected.add(item);
    markItem(item, true);
    reflect();
    track('wish_card_add');
  }
  chapters.forEach((group, genre) => {
    for (const li of group.querySelectorAll('.examples li')) {
      const original = li.querySelector('.example').textContent;
      const item = {id: nextId++, genre: Number(li.dataset.bucket ?? genre), text: original};
      const toggle = button('', () => pick(item), 'pick-idea');
      item.toggle = toggle;
      item.buttons = [toggle];
      originals.push(item);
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

  const memo = get('#memo');
  const writing = get('#write-list');
  const prompts = get('#prompts');
  let launcher;
  // Keep the current document open when browsing another collection with a draft in progress.
  function protectDraft() {
    const draft = selected.size > 0 || !!memo.value.trim();
    get('.wish-topics .draft-note').hidden = !draft;
    for (const a of document.querySelectorAll('.wish-topics a')) {
      if (draft) a.target = '_blank';
      else a.removeAttribute('target');
    }
  }
  function showPanel(panel, button) {
    launcher = button;
    writing.hidden = panel !== writing;
    if (prompts) prompts.hidden = panel !== prompts;
    if (panel === writing) countLines();
    panel.scrollIntoView({block:'start'});
    if (panel === writing) memo.focus({preventScroll:true});
    else panel.querySelector('button:not(.return)')?.focus({preventScroll:true});
  }
  function closePanel() {
    writing.hidden = true;
    if (prompts) prompts.hidden = true;
    if (location.hash === '#write-list' || location.hash === '#prompts') history.replaceState(null,'',location.pathname + location.search);
    if (launcher) {
      launcher.scrollIntoView({block:'center'});
      launcher.focus({preventScroll:true});
    } else get('#categories').scrollIntoView();
  }
  function addLaunchers(selector, panel) {
    for (const trigger of document.querySelectorAll(selector)) {
      trigger.hidden = false;
      trigger.setAttribute('aria-controls',panel.id);
      trigger.onclick = () => showPanel(panel, trigger);
    }
  }
  addLaunchers('[data-compose]',writing);
  get('#cancel-write').onclick = closePanel;
  function parseMemo() {
    const clean = get('#clean-list').checked;
    return memo.value.split(/\r\n?|\n/).map(line => {
      let text = line.trim();
      if (clean) {
        // Preserve years, decimals, routes and dates such as 2027年, 3.5km or 7/10.
        text = text.replace(/^(?:[・●○◆□■✓✔☐☑]|[-*+]\s+|[0-9０-９]{1,3}(?:[、)）]|[.．](?![0-9０-９]))|[（(][0-9０-９]{1,3}[）)]|[①-⑳])\s*/u,'');
      }
      return text.trim();
    }).filter(Boolean);
  }
  function countLines() {
    const amount = parseMemo().length;
    const remaining = 100 - selected.size;
    const tooMany = amount > remaining;
    get('#line-count').textContent = t ? (tooMany ? '⚠ ' : '') + (amount + selected.size) + ' / 100' : tooMany
      ? 'あと' + remaining + '件まで。' + (amount-remaining) + '件減らしてください。'
      : amount+'件' + (selected.size ? '（選んだ分と合わせて'+(amount+selected.size)+'件）' : '');
    protectDraft();
    memo.setAttribute('aria-invalid', tooMany);
    get('#use-lines').disabled = get('#add-lines').disabled = !amount || tooMany;
  }
  memo.oninput = countLines;
  get('#clean-list').onchange = countLines;
  function addMemo(open) {
    const lines = parseMemo();
    if (!lines.length || lines.length + selected.size > 100) return countLines();
    const counts = groups.map(() => 0);
    for (const item of selected) counts[item.genre]++;
    for (const text of lines) {
      const genre = counts.findIndex(n => n < 10);
      selected.add({id:nextId++, genre, text});
      counts[genre]++;
    }
    track('wish_memo_add');
    memo.value = '';
    reflect();
    writing.hidden = true;
    if (location.hash === '#write-list') history.replaceState(null,'','#categories');
    get('#categories').scrollIntoView();
    if (open) check.click();
    else get('#genre').focus({preventScroll:true});
  }
  get('#use-lines').onclick = () => addMemo(true);
  get('#add-lines').onclick = () => addMemo(false);

  if (prompts) {
    // The numbers point to the original 100 public examples. No answers are logged.
    const paths = t?.paths || [
      ['家で過ごしたい','家で何をしたい？',[
        ['時計を見ないで過ごす',[2,10,9,8]],['台所に立つ',[21,23,24,26]],['部屋の一角を変える',[51,52,53,55]]]],
      ['どこかへ出かけたい','玄関を出て、どこまで行こう？',[
        ['歩いて行けるところ',[71,5,6,4]],['電車に乗って少し先へ',[3,11,7,14]],['思い切って遠くへ',[12,13,18,20]]]],
      ['誰かに会いたい','その人と何をして過ごしたい？',[
        ['一緒にごはんを作る',[46,27,30,28]],['久しぶりに話す',[41,42,45,48]],['外で思いきり遊ぶ',[49,73,74,84]]]],
      ['やったことのないことを試したい','どんなことを試してみたい？',[
        ['手を動かして何か作る',[31,34,36,39]],['好きな曲を弾いたり踊ったりする',[33,99,61,72]],['近所の風景を記録する',[32,35,65,90]]]]
    ];
    const title = get('#prompt-title'), answers = get('#choices'), examples = get('#prompt-samples');
    const first = title.textContent;
    const reset = get('#reset-prompt');
    function start() {
      title.textContent = first;
      reset.hidden = true;
      examples.replaceChildren();
      answers.replaceChildren();
      for (const [text,question,options] of paths) {
        const option = button(text, () => {
          title.textContent = question;
          reset.hidden = false;
          answers.replaceChildren();
          for (const [label,ids] of options) {
            const choice = button(label, () => {
              for (const b of answers.children) b.setAttribute('aria-pressed', b === choice);
              for (const item of originals) item.buttons.length = 1;
              const intro = el('p',(t?.plus || '＋でリストに追加できます。'));
              const list = el('div','','examples');
              for (const id of ids) {
                const item = originals[id-1];
                const b = item.toggle.cloneNode(true);
                b.onclick = () => pick(item);
                item.buttons.push(b);
                list.append(b);
              }
              examples.replaceChildren(intro,list);
              track('wish_prompt_results');
            });
            answers.append(choice);
          }
          answers.firstElementChild.focus({preventScroll:true});
        });
        answers.append(option);
      }
    }
    start();
    reset.onclick = () => { start(); answers.firstElementChild.focus(); };
    get('#cancel-prompts').onclick = closePanel;
    addLaunchers('[data-ask]',prompts);
  }
  function linkedPanel() {
    if (location.hash === '#write-list') showPanel(writing);
    if (prompts && location.hash === '#prompts') showPanel(prompts);
  }
  window.addEventListener('hashchange', linkedPanel);
  linkedPanel();

  let listLimit;
  const bestLimit = () => [10, 30, 50, 100].find(n => n >= selected.size);
  const findList = (limit, theme) => papers.find(p => p.kind === 'one-page' && p.limit === limit && p.theme === theme);

  async function loadEditor() {
    if (composer) return;
    const [module, layout] = await Promise.all([
      import('./print/composer.js?v=4'),
      fetch(t ? '../../wish/layouts.json' : 'print/layouts.json?v=3').then(response => {
        if (!response.ok) throw Error('layouts');
        return response.json();
      })
    ]);
    papers = links.map(link => {
      const {format: kind, style: theme} = link.dataset;
      const stem = kind + '-' + theme;
      const pages = layout[stem];
      const short = kind.startsWith('list-');
      const limit = short ? Number(kind.slice(5)) : 100;
      if (pages?.flat().length !== limit) throw Error('template');
      return {link, kind:short ? 'one-page' : kind, theme, stem, pages, limit};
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
    save.textContent = (t?.save || '記入済みPDFを保存 ↓');
    saveImage.textContent = (t?.image || '画像で保存');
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
    if (blank !== lastBlank || get('#template').dataset.chosen) {
      lastBlank = blank;
      paper = papers.find(p => p.link.href === blank) || papers[0];
      if (paper.kind === 'one-page' && !get('#template').dataset.chosen) {
        paper = findList(bestLimit(), paper.theme);
      }
      delete get('#template').dataset.chosen;
    }
    choose(paper);
    window.scrollTo(0, 0);
    get('#review-heading').focus({preventScroll:true});
    track('wish_sheet_review');
  }
  check.onclick = async () => {
    if (loading || !selected.size) return;
    loading = true;
    check.textContent = (t?.preview || '用紙を準備中…');
    try {
      await loadEditor();
      if (!selected.size) return;
      history.pushState({wishReview:true}, '', '#review');
      openEditor();
    } catch {
      if (!review.hidden) browse();
      get('#count').textContent = (t?.error || '用紙を読み込めません。再試行してください。');
    } finally {
      loading = false;
      check.textContent = (t?.preview || '用紙で確認する →');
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
      get('#copied').textContent = t ? t.copied : item ? '1件コピーしました。' : 'まとめてコピーしました。';
      track(item ? 'wish_card_copy' : 'wish_list_copy');
    } catch {
      get('#copied').textContent = (t?.copy || '選択した文章をコピーしてください。');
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
    get('#zoom').textContent = on ? (t?.fit || '全体') : (t?.zoom || '拡大');
    get('#zoom').setAttribute('aria-pressed', on);
    if (!on) return;
    const row = rows().find(r => r.page === currentPage && r.lines);
    const [x,y] = row?.lines[0] || [0,0];
    const [w,h] = paper.kind === 'by-category' || paper.limit < 100 ? [210,297] : [297,210];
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
        : !lines ? (t?.max || 'このジャンルは10件までです。別のジャンルか用紙を選んでください。')
        : !text ? (t?.empty || '言葉を入れるか、この行を外してください。')
        : (t?.long || 'この欄には収まりません。短くするか、別の用紙を選んでください。');
    }
    save.disabled = saveImage.disabled = invalid.length > 0;
    saveImage.textContent = paper.pages.length > 1 ? (t ? t.image+' · '+(currentPage+1) : (currentPage+1)+'枚目を画像で保存') : (t?.image || '画像で保存');
    issue.hidden = !invalid.length;
    if (invalid.length) {
      issue.textContent = t ? t.check+' ('+invalid.length+') ↑' : invalid.length + '件の入力を確認する ↑';
      issue.onclick = () => invalid[0].item.field.focus();
    }
    for (const [i,control] of [...get('#pagebuttons').children].entries()) {
      control.setAttribute('aria-pressed', i === currentPage);
    }
    composer.draw(get('#page'), paper, draft, currentPage).catch(() => {
      get('#page').width = 0;
      status.textContent = (t?.error || '見本を表示できません。用紙を選び直してください。');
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
    field.placeholder = (t?.write || 'やりたいことを書く');
    field.setAttribute('aria-label', t ? t.mine+' '+label.textContent : label.textContent + 'のやりたいこと');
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
    omit.setAttribute('aria-label', t ? t.remove+' '+label.textContent : label.textContent + 'を外す');
    const single = button((t?.copy || 'コピー'), async () => {
      if (!item.text.trim()) return field.focus();
      await copy(item);
      if (get('#manual').hidden) single.textContent = (t?.copied || '済み');
    });
    field.addEventListener('input', () => single.textContent = (t?.copy || 'コピー'));
    single.setAttribute('aria-label', t ? t.copy+' '+label.textContent : label.textContent + 'をコピー');
    row.append(label,field,single,omit,error);
    if (!item.toggle && paper.kind === 'by-category') {
      const select = el('select');
      select.setAttribute('aria-label',t ? t.genre+' '+label.textContent : label.textContent + 'のジャンル');
      groups.forEach((g,i) => select.add(new Option(g,i)));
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
    paper = next.limit < selected.size ? findList(bestLimit(), next.theme) : next;
    get('#edit-count').hidden = paper.kind !== 'one-page';
    if (paper.kind === 'one-page') {
      listLimit = paper.limit;
      for (const b of get('#edit-count').querySelectorAll('[data-limit]')) {
        const n = Number(b.dataset.limit);
        b.disabled = n < selected.size;
        b.setAttribute('aria-pressed', n === listLimit);
        b.onclick = () => choose(findList(n, paper.theme));
      }
    }
    const grouped = paper.kind === 'by-category';
    if (!grouped) lastTheme = paper.theme;
    const entries = rows();
    currentPage = entries.find(r => r.lines)?.page || 0;
    get('#amount').textContent = entries.length;
    get('#write').disabled = entries.length >= 100;
    get('#rule').textContent = grouped
      ? (t?.topics || '各ジャンルに10件まで入ります。自分で書いた行は下のメニューでジャンルを変更できます。')
      : (t ? '' : '追加した順に、上から入ります。');
    get('#label').textContent = themeName(paper.theme)+' ・ '+paper.link.dataset.size;
    get('#fields').replaceChildren();
    entries.forEach(editRow);
    for (const b of document.querySelectorAll('[data-kind]')) {
      b.setAttribute('aria-pressed', b.dataset.kind === paper.kind);
    }
    const designs = get('#designs');
    designs.replaceChildren();
    designs.hidden = grouped;
    if (!grouped) for (const p of papers.filter(p => p.kind === paper.kind && p.limit === paper.limit)) {
      const b = button(themeName(p.theme), () => choose(p));
      b.setAttribute('aria-pressed', p === paper);
      const swatch = get('#template [data-theme="' + p.theme + '"] img');
      if (swatch) b.prepend(swatch.cloneNode());
      designs.append(b);
    }
    const controls = get('#pagebuttons');
    controls.replaceChildren();
    if (paper.pages.length > 1) paper.pages.forEach((_,i) => {
      const b = button(i+1, () => {clearDownload(); currentPage = i; zoom(false); redraw();});
      b.setAttribute('aria-label', t ? t.page+' '+(i+1) : (i+1)+'枚目を見る');
      controls.append(b);
    });
    redraw();
  }
  for (const b of document.querySelectorAll('[data-kind]')) {
    b.onclick = () => {
      const options = papers.filter(p => p.kind === b.dataset.kind &&
        (p.kind !== 'one-page' || p.limit === (listLimit || bestLimit())));
      choose(options.find(p => p.theme === lastTheme) || options[0]);
    };
  }

  save.onclick = () => exportPaper(false);
  saveImage.onclick = () => exportPaper(true);
  async function exportPaper(asImage) {
    const draft = prepare();
    if (save.disabled || !draft.length || draft.some(row => !row.parts)) return;
    const task = ++job;
    clearDownload();
    save.disabled = saveImage.disabled = true;
    const format = asImage ? (t?.image || '画像') : 'PDF';
    const control = asImage ? saveImage : save;
    const original = control.textContent;
    const page = currentPage;
    get('.editor').inert = true;
    control.textContent = t ? '…' : format+'を作成中…';
    try {
      const blob = asImage ? await composer.image(paper, draft, page)
        : new Blob([await composer.writePDF(paper, draft)], {type:'application/pdf'});
      if (task !== job || review.hidden) return;
      downloadUrl = URL.createObjectURL(blob);
      const retry = get('#retry-save');
      retry.href = downloadUrl;
      retry.download = (t ? 'my-' : '記入済み-') + paper.link.getAttribute('href').replace(/\.pdf$/, asImage ? '-'+(page+1)+'.png' : '.pdf');
      retry.textContent = t ? t.retry+' ↓' : format+'をもう一度保存 ↓';
      retry.hidden = false;
      retry.click();
      status.textContent = t ? t.ready : '記入済みの'+format+'を作成しました。';
      paper.link.dispatchEvent(new Event(asImage ? 'wish-image-created' : 'wish-pdf-created'));
    } catch {
      if (task === job) status.textContent = t ? t.error : format+'を作成できませんでした。入力内容は残っています。通信状況を確認して再度お試しください。';
    } finally {
      if (task === job) {
        get('.editor').inert = false;
        save.disabled = saveImage.disabled = false;
        control.textContent = original;
      }
    }
  }
})();
