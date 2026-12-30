// 8–40 keeps day two at or above the other days, so the middle pair stays 7 and 8.
(() => {
  const slider = document.getElementById('sales');
  if (!slider) return;
  const peak = document.querySelector('.trial .peak');
  function update() {
    const amount = slider.valueAsNumber;
    document.getElementById('chosen').textContent = amount;
    peak.textContent = amount;
    peak.style.setProperty('--value', amount);
    document.getElementById('trial-mean').textContent = (5 + amount + 7 + 8) / 4;
  }
  slider.addEventListener('input', update);
  document.getElementById('reset').addEventListener('click', () => {
    slider.value = slider.defaultValue;
    update();
  });
  update();
  document.querySelector('.how').hidden = false;
  document.querySelector('.trial').hidden = false;
})();

// Keep both ends of the scale explicit as the baseline moves.
(() => {
  const chart=document.getElementById('axis');
  if (!chart) return;
  const status=chart.querySelector('[role=status]');
  const controls=chart.querySelector('.axis-switch');
  controls.hidden=false;
  for (const button of controls.children) button.addEventListener('click',()=>{
    const start=Number(button.dataset.start);
    const end=110;
    chart.querySelector('.base-tick').textContent=start;
    chart.querySelector('.middle-tick').textContent=(start+end)/2;
    chart.querySelectorAll('.columns-pair div').forEach(bar=>{
      const value=Number(bar.querySelector('b').textContent);
      bar.style.height=((value-start)/(end-start)*100)+'%';
    });
    for (const b of controls.children) b.setAttribute('aria-pressed',String(b===button));
    status.textContent=start===0?status.dataset.zero:status.dataset.crop;
  });
})();

(() => {
  const lab=document.querySelector('.weather-lab');
  if (!lab) return;
  const results={all:[40,30],hot:[50,50],cool:[20,20]};
  function compare(key) {
    lab.querySelectorAll('button').forEach(button=>
      button.setAttribute('aria-pressed',String(button.dataset.scope===key)));
    lab.querySelectorAll('.comparison b').forEach((value,i)=>{
      value.textContent=results[key][i];
      value.style.setProperty('--size',results[key][i]*2+'%');
    });
  }
  lab.querySelectorAll('button').forEach(button=>
    button.addEventListener('click',()=>compare(button.dataset.scope)));
  compare('all');
  lab.hidden=false;
})();

// Number of sequences with k heads, in order from 0 through 10.
(() => {
  const lab = document.querySelector('.coin-lab');
  if (!lab) return;
  const ways = [1,10,45,120,210,252,210,120,45,10,1];
  const columns = lab.querySelector('.coin-columns');
  const totals = lab.querySelectorAll('.coin-results div');
  const steps = lab.querySelectorAll('[data-delta]');
  // Spanish writes four-digit numbers without a separator.
  const number = n => document.documentElement.lang === 'es' ? String(n) : n.toLocaleString('en-US');
  const radios = ways.map((count, k) => {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'coin-heads';
    radio.value = k;
    radio.addEventListener('change', () => selectCount(k));
    const bar = document.createElement('i');
    bar.style.setProperty('--ways', count);
    const text = document.createElement('span');
    text.textContent = k;
    label.append(radio,bar,text);
    columns.append(label);
    return radio;
  });
  let selected = 5;
  function selectCount(k) {
    selected = k;
    radios[k].checked = true;
    steps[0].disabled = k === 0;
    steps[1].disabled = k === 10;
    const counts = [ways[k], ways.slice(k).reduce((sum,n) => sum + n)];
    totals.forEach((el,i) => {
      el.querySelector('span').textContent = el.dataset.label.replace('{n}',k);
      el.querySelector('strong').textContent = Number((100 * counts[i] / 1024).toFixed(1)) + '%';
      el.querySelector('small').textContent = number(counts[i]) + ' / ' + number(1024);
    });
  }
  steps.forEach(button => button.addEventListener('click', () => {
    selectCount(selected + Number(button.dataset.delta));
  }));
  selectCount(5);
  lab.hidden = false;
})();

(() => {
  const lab = document.querySelector('#spread .spread-lab');
  if (!lab) return;
  const slider = lab.querySelector('#spread-gap');
  const days = lab.querySelectorAll('.spread-day > div');
  function update() {
    const gap = slider.valueAsNumber;
    // Each day is exactly this far from the mean, so sqrt(mean(gap²)) = gap.
    lab.querySelector('#spread-chosen').textContent = gap;
    lab.querySelector('#spread-sd').textContent = gap;
    slider.setAttribute('aria-valuetext', gap + slider.dataset.unit);
    lab.style.setProperty('--distance', (gap * 5) + '%');
    days.forEach((day, i) => {
      const minutes = i < 2 ? 20 - gap : 20 + gap;
      day.firstElementChild.textContent = minutes;
      day.style.setProperty('--point', ((minutes - 10) * 5) + '%');
    });
  }
  slider.addEventListener('input', update);
  lab.querySelector('#spread-reset').addEventListener('click', () => {
    slider.value = slider.defaultValue;
    update();
  });
  update();
  document.querySelector('#spread .spread-how').hidden = false;
  lab.hidden = false;
})();

// Both scales use the same unrounded z-score. Only format the displayed values.
(() => {
  const lab = document.getElementById('score');
  if (!lab) return;
  const fields = [...lab.querySelectorAll('input')];
  const examples = lab.querySelectorAll('[data-sd]');
  const warning = lab.querySelector('.score-warning');
  const ruler = lab.querySelector('.score-ruler');
  // The app and the Spanish guides use a decimal point, as in Mexico.
  const {lang} = document.documentElement;
  const format = new Intl.NumberFormat(lang === 'es' ? 'es-MX' : lang, {
    maximumFractionDigits: 2, signDisplay: 'exceptZero'
  });
  function update() {
    const [score, mean, sd] = fields.map(field => field.valueAsNumber);
    const z = (score - mean) / sd;
    const t = 50 + 10 * z;
    const valid = sd > 0 && Number.isFinite(t);
    for (const button of examples) {
      button.setAttribute('aria-pressed', score === 75 && mean === 60 && sd === Number(button.dataset.sd));
    }
    warning.hidden = valid;
    warning.textContent = valid ? '' : sd <= 0 ? warning.dataset.sdError : warning.dataset.input;
    lab.querySelector('.values').hidden = !valid;
    ruler.hidden = !valid || Math.abs(z) > 2;
    if (!valid) return;
    lab.querySelector('#score-z').textContent = format.format(z);
    lab.querySelector('#score-t').textContent = format.format(t).replace(/^\+/, '');
    if (!ruler.hidden) ruler.style.setProperty('--position', (50 + 20 * z) + '%');
  }
  for (const button of examples) {
    button.addEventListener('click', () => {
      fields.forEach(field => { field.value = field.defaultValue; });
      fields[2].value = button.dataset.sd;
      update();
    });
  }
  lab.addEventListener('input', update);
  document.getElementById('score-jump').hidden = false;
  update();
  lab.hidden = false;
})();

(() => {
  const lab = document.getElementById('box-lab');
  if (!lab) return;
  const buttons = lab.querySelectorAll('button[data-max]');
  const tip = lab.querySelector('#box-tip');
  const outlier = lab.querySelector('#box-outlier');
  // Both quartiles stay fixed. The next largest observation is 22 minutes.
  const upperLimit = 20 + 1.5 * (20 - 12);
  const position = minutes => (minutes - 8) * 11;
  function choose(selected) {
    const max = Number(selected.dataset.max);
    const end = max > upperLimit ? 22 : max;
    const x = position(end);
    lab.querySelector('#box-right').setAttribute('d', 'M132 62H' + x + 'M' + x + ' 46v32');
    tip.setAttribute('x',x);
    tip.textContent = end;
    outlier.style.display = max > upperLimit ? '' : 'none';
    outlier.setAttribute('transform','translate(' + position(max) + ' 0)');
    outlier.querySelector('text').textContent = max;
    buttons.forEach(button => button.setAttribute('aria-pressed',String(button === selected)));
    lab.querySelector('#box-status').textContent = selected.dataset.result;
  }
  buttons.forEach(button => button.addEventListener('click',() => choose(button)));
  lab.querySelector('fieldset').hidden = false;
})();

// One observation belongs to the interval that includes its lower endpoint.
(() => {
  const lab = document.querySelector('.hist-lab');
  if (!lab) return;

  const points = [...lab.querySelectorAll('.hist-data li')];
  const times = points.map(point => Number(point.textContent));
  const bins = lab.querySelector('.hist-bins');
  const switches = lab.querySelectorAll('.hist-switch button');
  const ticks = lab.querySelector('.hist-ticks');
  const result = lab.querySelector('.hist-result');
  bins.setAttribute('role', 'group');
  bins.setAttribute('aria-label', bins.dataset.label);

  function draw(width) {
    switches.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.width) === width)));
    bins.replaceChildren();
    ticks.replaceChildren();
    for (let lo = 0; lo <= 30; lo += width) {
      const tick = document.createElement('span');
      tick.textContent = lo;
      ticks.append(tick);
      if (lo === 30) break;
      const hi = lo + width;
      const contains = value => lo <= value && value < hi;
      const count = times.filter(contains).length;
      const range = lab.dataset.range.replace('{lo}', lo).replace('{hi}', hi);
      const people = count === 1 ? lab.dataset.one : lab.dataset.many.replace('{n}', count);
      const bar = document.createElement('button');
      bar.type = 'button';
      bar.textContent = count;
      bar.style.setProperty('--count', count);
      bar.setAttribute('aria-label', range + ', ' + people);
      bar.setAttribute('aria-pressed', 'false');
      function select() {
        for (const other of bins.children) other.setAttribute('aria-pressed', String(bar === other));
        points.forEach((point,i) => point.classList.toggle('hist-match', contains(times[i])));
        const label = document.createElement('strong');
        label.textContent = people;
        result.replaceChildren(range + ' · ', label);
      }
      bar.addEventListener('click', select);
      bins.append(bar);
      if (contains(5)) select();
    }
  }
  switches.forEach(button => button.addEventListener('click', () => draw(Number(button.dataset.width))));
  draw(5);
  lab.querySelector('.hist-switch').hidden = false;
  lab.querySelector('.hist-hint').hidden = false;
})();
