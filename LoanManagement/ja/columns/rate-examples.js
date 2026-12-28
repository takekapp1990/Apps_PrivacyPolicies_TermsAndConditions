// These examples all start with 25 years left on a 30 million yen mortgage.
// Rates below are annual percentages. Keep fractional yen until display.
(() => {
  'use strict';
  const section = document.querySelector('[data-example]');
  if (!section) return;

  const principal = 30000000;
  const months = 300;
  const cash = 600000;
  const integer = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const yen = value => integer.format(value) + '円';
  const wan = value => decimal.format(value / 10000) + '万円';

  function payment(balance, percent, term = months) {
    const r = percent / 1200;
    return balance * r / -Math.expm1(-term * Math.log1p(r));
  }

  // Only the first 120 months are counted for the ten-year fixed comparison.
  function simulate(initial, changeMonth, next, end) {
    let balance = principal;
    let interest = 0;
    let percent = initial;
    let monthly = payment(balance, percent);
    for (let month = 0; month < end; month++) {
      if (month === changeMonth) {
        percent = next;
        monthly = payment(balance, percent, months - month);
      }
      const charge = balance * percent / 1200;
      interest += charge;
      balance -= monthly - charge;
    }
    return { interest, monthly };
  }

  const original = payment(principal, 1);
  const current = payment(principal, 1.5);

  function prepayment(index) {
    const amount = index + 1;
    const pay = payment(principal - amount * 10000, 1.5);
    const diff = pay - original;
    const sign = diff > 0 ? '＋' : '−';
    return [
      amount + '万円', '月々 ' + yen(pay),
      '今の引落額から' + sign + yen(Math.abs(diff)) + '。同じ金利で繰上返済なしの残高を再計算した場合に比べると、月' + yen(current - pay) + '少なくなります。'
    ];
  }

  function refinance(index) {
    const years = index + 1;
    const loan = simulate(1.3, years * 12, 1.5, months);
    const saved = current * months - principal - loan.interest;
    return [
      years + '年',
      '借り換える方が約' + wan(Math.abs(saved - cash)) + (saved > cash ? '少ない' : '多い'),
      '完済までに減る利息は約' + wan(saved) + '。ここから最初に払う60万円を差し引いて比べます。'
    ];
  }

  function fixed(index) {
    const years = index + 1;
    const variable = simulate(1.5, years * 12, 2.5, 120);
    const locked = simulate(2, 120, 2, 120);
    const diff = variable.interest - locked.interest;
    return [
      years === 10 ? '上昇なし' : years + '年後',
      (diff > 0 ? '固定' : '変動') + 'の利息が約' + wan(Math.abs(diff)) + '少ない',
      '10年分の利息は変動で約' + wan(variable.interest) + '、固定で約' + wan(locked.interest) + '。この間の最大月額は変動' + yen(variable.monthly) + '、固定' + yen(locked.monthly) + 'です。'
    ];
  }

  function fees(index) {
    const percent = (100 + index) / 100;
    const pay = payment(principal, percent);
    const refinanced = cash + pay * months;
    const reduced = cash + payment(principal - cash, 1.5) * months;
    // Keep the original monthly payment, except for a smaller final payment.
    let shortened = cash;
    let balance = principal - cash;
    for (let month = 0; balance > 0 && month < months; month++) {
      const due = balance * (1 + 1.5 / 1200);
      const paid = Math.min(current, due);
      shortened += paid;
      balance = due - paid;
    }
    const diff = refinanced - shortened;
    return [
      '年' + percent.toFixed(2) + '％',
      (diff > 0 ? '期間短縮型' : '借り換え') + 'の方が' + yen(Math.abs(diff)) + '少ない',
      '借り換えると月々' + yen(pay) + '、費用込みで計' + wan(refinanced) + '。期間短縮型は計' + wan(shortened) + '、返済額軽減型は計' + wan(reduced) + 'です。'
    ];
  }

  function rules(index) {
    const percent = 1.25 + index * 0.25;
    const updated = payment(principal, percent);
    const lowerPayments = (updated - original) * 60;
    let held = principal;
    let revised = principal;
    for (let month = 0; month < 60; month++) {
      held -= original - held * percent / 1200;
      revised -= updated - revised * percent / 1200;
    }
    const diff = held - revised;
    return [
      '年' + percent.toFixed(2) + '％',
      '据え置くと5年後の残高が約' + wan(diff) + '多い',
      'すぐに見直すと月々' + yen(updated) + '。据え置くと月々' + yen(original) + 'で、5年間の支払いは約' + wan(lowerPayments) + '少なく、利息は約' + wan(diff - lowerPayments) + '多くなります。'
    ];
  }

  const calculate = { prepayment, refinance, fixed, fees, rules }[section.dataset.example];
  const slider = section.querySelector('#x');
  const less = section.querySelector('#less');
  const more = section.querySelector('#more');
  function render() {
    const index = slider.valueAsNumber;
    const [label, verdict, detail] = calculate(index);
    slider.setAttribute('aria-valuetext', label);
    section.querySelector('#value').textContent = label;
    section.querySelector('#verdict').textContent = verdict;
    section.querySelector('#context').textContent = detail;
    less.disabled = index === Number(slider.min);
    more.disabled = index === Number(slider.max);
  }
  slider.addEventListener('input', render);
  less.addEventListener('click', () => { slider.stepDown(); render(); });
  more.addEventListener('click', () => { slider.stepUp(); render(); });
  render();
  section.querySelectorAll('[hidden]').forEach(el => { el.hidden = false; });
})();
