// The draft exists only in this tab. Never send wishes or selections to analytics.
(() => {
  'use strict';
  const get = s => document.querySelector(s);
  const dialog = get('dialog');
  if (!dialog?.showModal) return;
  const deck = get('.deck');
  const home = get('.home');
  const tray = get('.tray');
  const grid = get('.mine-grid');
  const strip = get('.strip');
  const suggestions = get('#suggestions');
  const genre = get('#suggestions select');
  const row = get('.suggestion-list');
  const more = get('.more');
  let editing;
  const draft = new Set();
  const groups = Array.from(document.querySelectorAll('.group'));
  const menu = get('.navigator select');
  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('ja', {granularity: 'grapheme'}) : null;
  const length = text => Array.from(segmenter ? segmenter.segment(text) : text).length;
  const manual = get('.manual');
  const feedback = get('.feedback');
  const prompt = get('.how').textContent;
  const step = 'カードをタップして一枚コピー。アプリの「やりたいことを追加」に貼り付けて、写真やメモを残せます。';
  const track = event => window.gtag?.('event', event);
  const button = (cls, text, action) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = cls;
    node.textContent = text;
    node.addEventListener('click', action);
    return node;
  };

  // Keep all 100 examples in the source, including links to individual categories.
  let current = 0;
  function show(index, scroll = false) {
    current = (index + groups.length) % groups.length;
    groups.forEach((s, i) => s.hidden = i !== current);
    menu.selectedIndex = current;
    const next = (current + 1) % groups.length;
    get('.advance').textContent = menu.options[next].text.trim().slice(2).trim() + 'へ →';
    if (scroll) {
      menu.focus({preventScroll: true});
      get('#categories').scrollIntoView({block: 'start'});
    }
  }
  function fromHash() {
    const index = groups.findIndex(s => '#' + s.id === location.hash);
    if (index >= 0) show(index, true);
  }
  menu.addEventListener('change', () => show(menu.selectedIndex));
  get('.prev').addEventListener('click', () => show(current - 1));
  get('.next').addEventListener('click', () => show(current + 1));
  get('.advance').addEventListener('click', () => show(current + 1, true));
  window.addEventListener('hashchange', fromHash);

  function resetFeedback() {
    feedback.textContent = '';
    manual.hidden = true;
    manual.querySelector('textarea').value = '';
  }
  function reveal(destination) {
    if (dialog.open) {
      dialog.scrollTop = destination.offsetTop - get('.deck-head').offsetHeight - 12;
    } else {
      destination.scrollIntoView({block:'nearest'});
    }
  }
  function openDeck() {
    if (dialog.open) return;
    genre.selectedIndex = current;
    dialog.append(deck);
    dialog.showModal();
    dialog.scrollTop = 0;
    track('wish_cards_open');
  }
  function finishEdit(focus = false) {
    if (!editing) return;
    const {tile, cover, field, counter, controls} = editing;
    editing = null;
    tile.classList.remove('editing');
    field.hidden = counter.hidden = controls.hidden = get('.all').hidden = true;
    cover.hidden = false;
    if (focus) cover.focus({preventScroll:true});
  }
  function edit(entry) {
    openDeck();
    finishEdit();
    setMore(false);
    resetFeedback();
    editing = entry;
    entry.tile.classList.add('editing');
    entry.cover.hidden = true;
    entry.field.hidden = entry.counter.hidden = entry.controls.hidden = false;
    get('.all').hidden = draft.size < 2;
    entry.field.focus({preventScroll:true});
    entry.tile.scrollIntoView({block:'nearest'});
  }
  function refreshSuggestions() {
    if (suggestions.hidden) return;
    const group = groups[genre.selectedIndex];
    const before = row.scrollLeft;
    row.replaceChildren();
    for (const source of group.querySelectorAll('.toggle')) {
      const choice = button('suggestion ' + source.parentNode.className, '', () => {
        if (source.getAttribute('aria-pressed') === 'true') return;
        source.click();
      });
      const text = document.createElement('span');
      text.textContent = source.querySelector('.idea').textContent;
      choice.append(text);
      choice.disabled = source.getAttribute('aria-pressed') === 'true';
      choice.setAttribute('aria-label', text.textContent + (choice.disabled ? '（追加済み）' : 'を追加'));
      row.append(choice);
    }
    row.scrollLeft = before;
  }
  function setMore(visible) {
    suggestions.hidden = !visible;
    more.setAttribute('aria-expanded', String(visible));
    more.textContent = visible ? '例を閉じる ↑' : '＋ 例から選ぶ';
    if (visible) {
      refreshSuggestions();
      suggestions.scrollIntoView({block:'nearest'});
    }
  }
  more.addEventListener('click', () => {
    openDeck();
    finishEdit();
    setMore(suggestions.hidden);
  });
  genre.addEventListener('change', () => {
    row.scrollLeft = 0;
    refreshSuggestions();
  });
  function update() {
    const count = draft.size;
    get('.empty').hidden = !!count;
    get('.filled').hidden = !count;
    tray.hidden = !count;
    grid.classList.toggle('single', count === 1);
    for (const el of document.querySelectorAll('.count')) el.textContent = count + '枚';
    get('.how').textContent = count ? step : prompt;
    get('.live').textContent = 'わたしのカードは' + count + '枚です';
    let n = 0;
    for (const e of draft) e.number.textContent = 'No. ' + String(++n).padStart(2, '0');
    refreshSuggestions();
    resetFeedback();
  }

  async function copy(entry) {
    resetFeedback();
    const text = entry ? entry.field.value.trim()
      : Array.from(draft, d => d.field.value.trim()).filter(Boolean).join('\n');
    if (!text) {
      feedback.textContent = 'カードにやりたいことを書いてください。';
      edit(entry || draft.values().next().value);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      feedback.textContent = entry || draft.size === 1
        ? '一枚コピーしました。アプリの「やりたいことを追加」に貼り付けられます。'
        : 'まとめてコピーしました。メモなどに貼り付けて、手元に残せます。';
      track(entry ? 'wish_card_copy' : 'wish_list_copy');
    } catch {
      manual.hidden = false;
      const area = manual.querySelector('textarea');
      area.value = text;
      area.focus({preventScroll:true});
      area.select();
    }
    reveal(get('.handoff'));
  }
  function remove(entry) {
    const {tile, mini, source} = entry;
    const next = tile.nextElementSibling || tile.previousElementSibling;
    finishEdit();
    draft.delete(entry);
    if (source) source.setAttribute('aria-pressed','false');
    tile.remove();
    mini.remove();
    update();
    if (!draft.size && dialog.open) dialog.close();
    else (next?.querySelector('.view-card') || source || get('.empty .new-card')).focus({preventScroll:true});
  }

  function add(value, style, source) {
    const tile = document.createElement('div');
    tile.className = 'entry';
    const face = document.createElement('div');
    face.className = 'face ' + style;
    const field = document.createElement('textarea');
    field.rows = 3;
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.value = value;
    field.placeholder = 'やりたいことを書く';
    const counter = document.createElement('span');
    counter.className = 'limit';
    const mini = button('mini ' + style, value, () => edit(entry));
    const miniText = document.createElement('span');
    mini.replaceChildren(miniText);
    const cover = button('view-card','',() => edit(entry));
    const number = document.createElement('span');
    number.className = 'num';
    const label = document.createElement('span');
    label.className = 'card-title';
    cover.append(number,label);
    const controls = document.createElement('div');
    const entry = {field, tile, mini, source, cover, number, counter, controls};
    const removeBtn = button('remove', '外す', () => remove(entry));
    const copyBtn = button('copy', '一枚コピー', () => copy(entry));
    const done = button('done','完了',() => finishEdit(true));
    controls.className = 'card-controls';
    controls.append(removeBtn, copyBtn, done);
    field.hidden = controls.hidden = counter.hidden = true;
    function reflect() {
      const text = field.value.trim() || 'やりたいことを書く';
      const size = length(field.value);
      counter.textContent = size + ' / 40';
      face.classList.toggle('long', size > 28);
      face.classList.toggle('over', size > 40);
      field.setAttribute('aria-invalid', String(size > 40));
      field.setAttribute('aria-label', 'カードを編集　' + (value || '自分で書く'));
      copyBtn.disabled = size > 40 || !field.value.trim();
      removeBtn.setAttribute('aria-label', text + 'を外す');
      if (source && text === value) {
        label.replaceChildren(...source.querySelector('.idea').cloneNode(true).childNodes);
      } else label.textContent = text;
      cover.setAttribute('aria-label', text + 'を編集');
      miniText.textContent = text;
      mini.setAttribute('aria-label', text + 'を編集');
      resetFeedback();
      if (size > 40) feedback.textContent = 'アプリのカードに貼るには40文字以内にしてください。';
    }
    field.addEventListener('input', reflect);
    field.addEventListener('focus', () => {
      requestAnimationFrame(() => field.scrollIntoView({block:'nearest'}));
    });
    field.addEventListener('blur', () => {
      field.scrollTop = 0;
      if (field.value.trim() !== value) track('wish_card_edit');
    });
    field.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        finishEdit(true);
      }
    });
    reflect();
    face.append(cover,field,counter);
    tile.append(face,controls);
    draft.add(entry);
    grid.append(tile);
    strip.insertBefore(mini, get('.strip .new-card'));
    if (source) source.setAttribute('aria-pressed','true');
    update();
    grid.scrollTop = grid.scrollHeight;
    strip.scrollLeft = strip.scrollWidth;
    if (!source) edit(entry);
    else {
      finishEdit();
      openDeck();
      if (suggestions.hidden) tile.scrollIntoView({block:'nearest'});
      else {
        const index = [...groups[genre.selectedIndex].querySelectorAll('.toggle')].indexOf(source);
        const next = [...row.children].slice(index+1).find(b=>!b.disabled) || row.querySelector(':enabled') || genre;
        next.focus({preventScroll:true});
        next.scrollIntoView({block:'nearest',inline:'nearest'});
      }
    }
    track('wish_card_add');
  }
  document.querySelectorAll('.group li').forEach(item => {
    const value = item.querySelector('.idea').textContent;
    const toggle = button('toggle','',() => {
      const existing = Array.from(draft).find(d => d.source === toggle);
      if (existing) edit(existing);
      else add(value,item.className,toggle);
    });
    toggle.setAttribute('aria-pressed','false');
    toggle.setAttribute('aria-haspopup','dialog');
    toggle.append(...item.childNodes);
    item.append(toggle);
  });
  document.querySelectorAll('.new-card').forEach(b => b.addEventListener('click', () => {
    add('', ['paper-flowers','paper-forest','paper-cafe'][draft.size % 3], null);
  }));
  get('.all').addEventListener('click', () => copy(null));
  get('.grow').addEventListener('click', openDeck);
  get('.expand').addEventListener('click', openDeck);
  get('.save-info').addEventListener('click', () => {
    openDeck();
    reveal(get('.handoff'));
  });
  get('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    finishEdit();
    setMore(false);
    home.append(deck);
    for (const e of draft) {
      if (!e.source && !e.field.value.trim()) {
        draft.delete(e);
        e.mini.remove();
        e.tile.remove();
      }
    }
    update();
    strip.scrollLeft = strip.scrollWidth;
  });
  home.hidden = get('.navigator').hidden = get('.turn').hidden = false;
  get('.picker').classList.add('active');
  show(0);
  fromHash();
})();
