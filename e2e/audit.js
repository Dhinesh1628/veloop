// Runs inside the page. Returns plain descriptions of accessibility problems:
// low contrast text (WCAG AA), controls without a name and images without alt.
export function audit() {
  const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const luminance = ([r, g, b]) => {
    const f = (v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const background = (el) => {
    const layers = [];
    for (let node = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const c = parse(style.backgroundColor);
      if (c.length && (c[3] ?? 1) > 0) layers.push(c);
      if (c.length && (c[3] ?? 1) === 1) break;
      if (style.backgroundImage !== 'none') return null; // gradients can't be measured
    }
    return layers.reverse().reduce((under, [r, g, b, a = 1]) => [r, g, b].map((v, i) => v * a + under[i] * (1 - a)), [255, 255, 255]);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !el.closest('[aria-hidden="true"], [disabled], .visually-hidden');
  };
  const label = (el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('name') || el.className || '').toString().trim().slice(0, 30)}"`;
  const issues = new Set();

  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (ownText && el.tagName !== 'OPTION') {
      const style = getComputedStyle(el);
      const back = background(el);
      if (back) {
        const [a, b] = [luminance(parse(style.color)), luminance(back)].sort((x, y) => y - x);
        const ratio = (a + 0.05) / (b + 0.05);
        const size = parseFloat(style.fontSize);
        const large = size >= 24 || (size >= 18.6 && Number(style.fontWeight) >= 700);
        if (ratio < (large ? 3 : 4.5)) issues.add(`contrast ${ratio.toFixed(1)} on ${label(el)}`);
      }
    }
    if (el.matches('input:not([type=hidden]), select, textarea') && !el.labels?.length && !el.getAttribute('aria-label')) issues.add(`no label on ${label(el)}`);
    if (el.matches('button, a[href]') && !el.textContent.trim() && !el.getAttribute('aria-label') && !el.querySelector('img[alt]:not([alt=""])')) issues.add(`no name on ${label(el)}`);
    if (el.tagName === 'IMG' && !el.hasAttribute('alt')) issues.add(`no alt on ${label(el)}`);
  }
  return [...issues];
}
