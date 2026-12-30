// Only for /design-system/ (the demo page)
(() => {
  const root = document.documentElement;
  const $$ = (selector, from = document) => [...from.querySelectorAll(selector)];

  // ---------- Button states ----------
  // Copies the site's own :hover, :focus-visible and :active rules to classes,
  // so the "Hover", "Focused" and "Pressed" examples can never differ from the real thing.
  const states = { ':hover': '.is-hover', ':focus-visible': '.is-focus', ':active': '.is-pressed' };
  function copyStates(sheet) {
    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
      const rule = sheet.cssRules[i];
      if (rule.selectorText) {
        if (!/:hover|:focus-visible|:active/.test(rule.selectorText) || rule.selectorText.includes(':not(:focus-visible')) continue;
        const selector = rule.selectorText.replace(/:hover|:focus-visible|:active/g, (state) => states[state]);
        sheet.insertRule(selector + rule.cssText.slice(rule.cssText.indexOf('{')), i + 1);
      } else if (rule instanceof CSSMediaRule && !rule.conditionText.includes('prefers-reduced-motion')) copyStates(rule);
    }
  }
  [...document.styleSheets].forEach((sheet) => {
    if (sheet.href && sheet.href.startsWith(location.origin)) copyStates(sheet);
  });

  // ---------- Colour tester ----------
  const tester = document.getElementById('tester');
  const rows = $$('[data-colour]', tester);
  const resetAll = tester.querySelector('[data-reset]');
  const copy = tester.querySelector('[data-copy]');
  const status = tester.querySelector('[role="status"]');

  const toHex = (text) => {
    const hex = text.trim().replace(/^#?/, '#').toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(hex)) return '#' + [...hex.slice(1)].map((c) => c + c).join('');
    return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
  };
  const read = (name) => getComputedStyle(root).getPropertyValue('--' + name).trim();
  const colour = (name) => toHex(read(name));
  const original = Object.fromEntries(rows.map((row) => [row.dataset.colour, colour(row.dataset.colour)]));
  const changed = () => Object.keys(original).filter((name) => colour(name) !== original[name]);

  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + 0.05) / (dark + 0.05);
  };

  function show() {
    rows.forEach((row) => {
      const name = row.dataset.colour;
      const value = colour(name);
      const [picker, text] = row.querySelectorAll('input');
      picker.value = value;
      if (document.activeElement !== text) { text.value = value; text.removeAttribute('aria-invalid'); }
      row.querySelector('[data-undo]').hidden = value === original[name];
    });
    $$('[data-value]').forEach((el) => { el.textContent = colour(el.dataset.value) || read(el.dataset.value); });
    $$('[data-on]').forEach((el) => {
      const ratio = contrast(colour(el.dataset.text), colour(el.dataset.on));
      // Rounded down, so 4.49 never reads as a pass
      el.querySelector('[data-ratio]').textContent = `${(Math.floor(ratio * 10) / 10).toFixed(1)} ${ratio >= 4.5 ? 'Pass' : ratio >= 3 ? 'Large only' : 'Fail'}`;
    });
    resetAll.disabled = copy.disabled = changed().length === 0;
  }

  // Inline style on <html> only: gone on reload
  function set(name, value) {
    if (value === original[name]) root.style.removeProperty('--' + name);
    else root.style.setProperty('--' + name, value);
    status.textContent = '';
    show();
  }

  rows.forEach((row) => {
    const name = row.dataset.colour;
    const [picker, text] = row.querySelectorAll('input');
    picker.addEventListener('input', () => set(name, picker.value));
    text.addEventListener('input', () => {
      const value = toHex(text.value);
      text.setAttribute('aria-invalid', String(!value));
      if (value) set(name, value);
    });
    text.addEventListener('blur', show);
    row.querySelector('[data-undo]').addEventListener('click', () => { set(name, original[name]); picker.focus(); });
  });
  resetAll.addEventListener('click', () => {
    Object.keys(original).forEach((name) => root.style.removeProperty('--' + name));
    show();
    status.textContent = 'Back to the original theme.';
  });
  copy.addEventListener('click', async () => {
    const css = changed().map((name) => `--${name}: ${colour(name)};`).join('\n');
    try {
      await navigator.clipboard.writeText(css);
      status.textContent = 'Copied. Paste over the same lines in _variables.scss to keep them.';
    } catch {
      status.textContent = css; // clipboard blocked: show it instead
    }
  });
  $$('[data-swatch]').forEach((swatch) => swatch.addEventListener('click', () => {
    if (!tester.matches(':popover-open')) tester.showPopover();
    const picker = document.getElementById('colour-' + swatch.dataset.swatch);
    picker.closest('.ds-colour').scrollIntoView({ block: 'center' });
    picker.focus({ preventScroll: true });
  }));

  // ---------- Measurements ----------
  const sizes = [['xxl', 2000], ['xl', 1600], ['lg', 1400], ['md', 1024], ['sm', 640], ['base', 0]];
  function measure() {
    $$('[data-spec]').forEach((el) => {
      const s = getComputedStyle(el.closest('.ds-type').lastElementChild);
      const size = parseFloat(s.fontSize);
      el.textContent = `${Math.round(size * 10) / 10}px, weight ${s.fontWeight}, line ${Math.round(parseFloat(s.lineHeight) / size * 100) / 100 || 'normal'}`;
    });
    $$('[data-width]').forEach((el) => { el.title = `${Math.round(el.getBoundingClientRect().width)}px`; });
    $$('[data-screen]').forEach((el) => { el.textContent = `${innerWidth}px (${sizes.find(([, from]) => innerWidth >= from)[0]})`; });
  }
  show();
  measure();
  document.fonts.ready.then(measure);
  addEventListener('resize', measure);
})();
