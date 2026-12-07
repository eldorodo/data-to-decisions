/* Data to Decisions — reading helpers (no dependencies).
   Adds: reading progress bar, on-page contents with scroll-spy, back-to-top,
   heading links, copy buttons for code, reading time, table scroll wrappers,
   and expands collapsed sections when printing. */
(function () {
  'use strict';
  var doc = document, body = doc.body;
  if (!body) return;
  var isChapter = body.classList.contains('chapter');

  function el(tag, attrs, text) {
    var n = doc.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text) n.textContent = text;
    return n;
  }

  /* Tables: make wide tables scroll inside their own box instead of the page. */
  Array.prototype.forEach.call(doc.querySelectorAll('table'), function (t) {
    var p = t.parentElement;
    if (!p || p.classList.contains('table-wrap') || t.closest('svg, .table-wrap')) return;
    var w = el('div', { 'class': 'table-wrap' });
    p.insertBefore(w, t); w.appendChild(t);
  });

  /* Copy buttons on code blocks. */
  Array.prototype.forEach.call(doc.querySelectorAll('pre'), function (pre) {
    if (pre.querySelector('.copy-btn') || !navigator.clipboard) return;
    var b = el('button', { 'class': 'copy-btn', type: 'button', 'aria-label': 'Copy code' }, 'Copy');
    b.addEventListener('click', function () {
      var code = pre.querySelector('code') || pre;
      navigator.clipboard.writeText(code.innerText.replace(/\n$/, '')).then(function () {
        b.textContent = 'Copied'; b.classList.add('copied');
        setTimeout(function () { b.textContent = 'Copy'; b.classList.remove('copied'); }, 1600);
      });
    });
    pre.appendChild(b);
  });

  /* Open collapsed sections before printing. */
  window.addEventListener('beforeprint', function () {
    Array.prototype.forEach.call(doc.querySelectorAll('details:not([open])'), function (d) { d.setAttribute('open', ''); d.setAttribute('data-print-opened', ''); });
  });
  window.addEventListener('afterprint', function () {
    Array.prototype.forEach.call(doc.querySelectorAll('details[data-print-opened]'), function (d) { d.removeAttribute('open'); d.removeAttribute('data-print-opened'); });
  });

  if (!isChapter) return;

  /* Reading time under the chapter title (skipped if the page already has one). */
  var h1 = doc.querySelector('h1');
  if (h1 && !doc.querySelector('.chapter-meta')) {
    var words = (body.innerText || '').split(/\s+/).length;
    var mins = Math.max(1, Math.round(words / 230));
    var meta = el('div', { 'class': 'chapter-meta' });
    meta.appendChild(el('span', null, '\u23F1 ' + mins + ' min read'));
    var secs = doc.querySelectorAll('h2[id]').length;
    if (secs) meta.appendChild(el('span', null, secs + ' sections'));
    h1.insertAdjacentElement('afterend', meta);
  }

  /* Heading links. */
  var heads = Array.prototype.filter.call(doc.querySelectorAll('h2[id], h3[id]'), function (h) {
    return !h.closest('details, .toc-sidebar, svg');
  });
  heads.forEach(function (h) {
    var a = el('a', { 'class': 'heading-anchor', href: '#' + h.id, 'aria-label': 'Link to this section' }, '#');
    h.appendChild(a);
  });

  /* Reading progress. */
  var bar = el('div', { 'class': 'reading-progress', role: 'presentation' });
  body.appendChild(bar);
  var topBtn = el('button', { 'class': 'back-to-top', type: 'button', 'aria-label': 'Back to top' }, '\u2191');
  topBtn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  body.appendChild(topBtn);
  function onScroll() {
    var h = doc.documentElement, max = h.scrollHeight - h.clientHeight;
    bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
    topBtn.classList.toggle('show', h.scrollTop > 900);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* On-page contents. */
  var h2s = heads.filter(function (h) { return h.tagName === 'H2'; });
  if (h2s.length < 2) return;
  var side = el('nav', { 'class': 'toc-sidebar', 'aria-label': 'On this page', id: 'toc-sidebar' });
  var close = el('button', { 'class': 'toc-close', type: 'button', 'aria-label': 'Close contents' }, '\u00D7');
  side.appendChild(close);
  side.appendChild(el('div', { 'class': 'toc-title' }, 'On this page'));
  if (h1) side.appendChild(el('div', { 'class': 'toc-chapter' }, h1.textContent.replace('#', '').trim()));
  var list = el('ol'), current = null, links = {};
  function label(h) {
    var c = h.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.heading-anchor, mjx-assistive-mml'), function (x) { x.remove(); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  heads.forEach(function (h) {
    var li = el('li'), a = el('a', { href: '#' + h.id }, label(h));
    links[h.id] = a; li.appendChild(a);
    if (h.tagName === 'H2') { list.appendChild(li); current = li; }
    else if (current) {
      var sub = current.querySelector('ol');
      if (!sub) { sub = el('ol'); current.appendChild(sub); }
      sub.appendChild(li);
    }
  });
  side.appendChild(list);
  body.appendChild(side);
  var scrim = el('div', { 'class': 'toc-scrim' });
  body.appendChild(scrim);
  var fab = el('button', { 'class': 'toc-fab', type: 'button', 'aria-controls': 'toc-sidebar', 'aria-expanded': 'false' }, '\u2630  Contents');
  body.appendChild(fab);
  function setOpen(open) {
    side.classList.toggle('open', open); scrim.classList.toggle('show', open);
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  fab.addEventListener('click', function () { setOpen(!side.classList.contains('open')); });
  close.addEventListener('click', function () { setOpen(false); });
  scrim.addEventListener('click', function () { setOpen(false); });
  side.addEventListener('click', function (e) { if (e.target.tagName === 'A' && window.innerWidth < 1500) setOpen(false); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  /* Scroll-spy: highlight the section being read. */
  var active = null;
  function activate(id) {
    if (active === id || !links[id]) return;
    if (active && links[active]) links[active].classList.remove('active');
    active = id; links[id].classList.add('active');
    Array.prototype.forEach.call(side.querySelectorAll('li.open'), function (li) { li.classList.remove('open'); });
    var top = links[id].closest('.toc-sidebar > ol > li');
    if (top) top.classList.add('open');
    var r = links[id].getBoundingClientRect(), sr = side.getBoundingClientRect();
    if (r.top < sr.top + 40 || r.bottom > sr.bottom - 40) side.scrollTop += (r.top - sr.top) - sr.height / 2;
  }
  function spy() {
    var y = 120, best = null;
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getBoundingClientRect().top <= y) best = heads[i]; else break;
    }
    if (best) activate(best.id);
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(function () { spy(); ticking = false; }); }
  }, { passive: true });
  spy();
})();
