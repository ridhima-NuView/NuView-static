// Sobriety calculator: reads the start date, monthly spend and weekly drinks,
// then fills the [data-out] fields and the progress ring in the results panel.
(function () {
  const form = document.querySelector('[data-sobriety-form]');
  if (!form) return;

  const out = name => document.querySelector(`[data-out="${name}"]`);
  const ring = document.querySelector('[data-ring]');
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const DAY = 24 * 60 * 60 * 1000;

  // Dates are compared at local midnight so the day count doesn't drift with the time of day.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  form.elements.start.max = iso(today);

  const addYears = (d, n) => new Date(d.getFullYear() + n, d.getMonth(), d.getDate());

  // Calendar difference: whole years, then whole months, then the remaining days.
  function diff(start, end) {
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    if (days < 0) {
      months -= 1;
      days += new Date(end.getFullYear(), end.getMonth(), 0).getDate(); // days in the previous month
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    return { years, months, days };
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const [y, m, d] = form.elements.start.value.split('-').map(Number);
    const start = new Date(y, m - 1, d);
    if (start > today) {
      form.elements.start.setCustomValidity('Please choose a date that is today or earlier.');
      form.reportValidity();
      return;
    }

    const totalDays = Math.round((today - start) / DAY);
    const { years, months, days } = diff(start, today);
    const monthly = parseFloat(form.elements.monthly.value) || 0;
    const weekly = parseFloat(form.elements.weekly.value) || 0;

    const show = (name, value) => {
      const el = out(name);
      el.textContent = value;
      // Long numbers step down a size so they stay inside their box
      el.style.fontSize = value.length > 7 ? '28px' : value.length > 4 ? '36px' : '';
    };
    show('years', String(years));
    show('months', String(months));
    show('days', String(days));
    show('total', fmt(totalDays));
    show('money', fmt(monthly * (totalDays / 30.4375))); // average days per month
    show('drinks', fmt(weekly * (totalDays / 7)));

    // Ring: how far through the current sober year (resets on each anniversary).
    const lastAnniversary = addYears(start, years);
    const yearLength = (addYears(start, years + 1) - lastAnniversary) / DAY;
    const progress = ((today - lastAnniversary) / DAY / yearLength) * 100;
    if (ring) ring.style.strokeDashoffset = 100 - progress; // pages with the compact results card have no ring
  });

  form.elements.start.addEventListener('input', () => form.elements.start.setCustomValidity(''));
})();
