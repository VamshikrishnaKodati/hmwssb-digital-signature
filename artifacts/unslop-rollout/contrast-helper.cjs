async function contrast(page) {
  return page.evaluate(() => {
    const rgba = value => { const a = value.match(/[\d.]+/g)?.map(Number); return a?.length >= 3 ? [...a.slice(0, 3), a[3] ?? 1] : [0, 0, 0, 0]; };
    const lum = a => { const t = a.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return t[0] * .2126 + t[1] * .7152 + t[2] * .0722; };
    const failures = []; let measured = 0;
    for (const el of document.querySelectorAll(':is(.pilot-shell,.enterprise-login) p, :is(.pilot-shell,.enterprise-login) span, :is(.pilot-shell,.enterprise-login) a, :is(.pilot-shell,.enterprise-login) button, :is(.pilot-shell,.enterprise-login) h1, :is(.pilot-shell,.enterprise-login) h2, :is(.pilot-shell,.enterprise-login) h3, :is(.pilot-shell,.enterprise-login) strong, :is(.pilot-shell,.enterprise-login) small, :is(.pilot-shell,.enterprise-login) td, :is(.pilot-shell,.enterprise-login) th')) {
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !el.getClientRects().length || el.closest('[disabled]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || +style.opacity < .6) continue;
      const stack = []; let gradient = false;
      for (let a = el; a; a = a.parentElement) { const s = getComputedStyle(a); stack.push(rgba(s.backgroundColor)); if (s.backgroundImage !== 'none') gradient = true; }
      if (gradient) continue;
      let bg = [255, 255, 255];
      for (const colour of stack.reverse()) bg = bg.map((v, i) => colour[i] * colour[3] + v * (1 - colour[3]));
      const foreground = rgba(style.color);
      const fg = bg.map((v, i) => foreground[i] * foreground[3] + v * (1 - foreground[3]));
      const ratio = (Math.max(lum(fg), lum(bg)) + .05) / (Math.min(lum(fg), lum(bg)) + .05);
      const threshold = parseFloat(style.fontSize) >= 24 ? 3 : 4.5;
      measured++;
      if (ratio + .01 < threshold) failures.push({ text: el.textContent.trim().slice(0, 80), ratio: +ratio.toFixed(2), size: style.fontSize });
    }
    return { measured, failures };
  });
}

module.exports = contrast;
