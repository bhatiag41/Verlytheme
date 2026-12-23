/* VERLY theme — vanilla JS, no dependencies */
(function () {
  'use strict';
  var V = window.VERLY || {};
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var body = document.body;

  function money(cents) {
    var n = cents / 100;
    try {
      return new Intl.NumberFormat(V.locale || 'en-IN', {
        style: 'currency', currency: V.currency || 'INR',
        minimumFractionDigits: n % 1 === 0 ? 0 : 2, maximumFractionDigits: 2
      }).format(n);
    } catch (e) { return n.toFixed(2); }
  }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function toast(msg) {
    var t = $('#Toast'); if (!t) return;
    t.textContent = msg; t.classList.add('is-on');
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('is-on'); }, 2800);
  }
  function parse(html) { return new DOMParser().parseFromString(html, 'text/html'); }

  /* ---------- Overlay / drawers / modals ---------- */
  var overlay = $('#Overlay');
  var openEl = null, lastTrigger = null;
  function openPanel(el, trigger) {
    if (!el) return;
    if (openEl && openEl !== el) closePanel(true);
    lastTrigger = trigger || document.activeElement;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    if (overlay && !el.classList.contains('modal')) { overlay.hidden = false; requestAnimationFrame(function () { overlay.classList.add('is-visible'); }); }
    body.classList.add('no-scroll');
    openEl = el;
    var f = $('input:not([type=hidden]),button,a[href]', el);
    setTimeout(function () { var focusTarget = $('[data-autofocus]', el) || f; if (focusTarget) focusTarget.focus({ preventScroll: true }); }, 60);
  }
  function closePanel(keepFocus) {
    if (!openEl) return;
    openEl.classList.remove('is-open');
    openEl.setAttribute('aria-hidden', 'true');
    if (overlay) { overlay.classList.remove('is-visible'); setTimeout(function () { if (!openEl) overlay.hidden = true; }, 360); }
    body.classList.remove('no-scroll');
    var el = openEl; openEl = null;
    if (!keepFocus && lastTrigger && lastTrigger.focus) lastTrigger.focus();
    return el;
  }
  if (overlay) overlay.addEventListener('click', function () { closePanel(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePanel();
    if (e.key === 'Tab' && openEl) {
      var f = $$('a[href],button:not(:disabled),input:not([type=hidden]):not(:disabled),select,textarea,summary', openEl).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Cart ---------- */
  function updateCount(n) {
    $$('[data-cart-count]').forEach(function (el) { el.textContent = n; el.setAttribute('data-zero', n === 0 ? 'true' : 'false'); });
  }
  function refreshCart() {
    return fetch(V.routes.root + '?sections=cart-drawer', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        var doc = parse(data['cart-drawer']);
        var inner = $('[data-cart-inner]', doc), cur = $('[data-cart-inner]');
        if (inner && cur) { cur.innerHTML = inner.innerHTML; }
        var c = $('[data-cart-total-count]', doc);
        updateCount(c ? parseInt(c.getAttribute('data-cart-total-count'), 10) || 0 : 0);
      });
  }
  function cartAdd(items, opts) {
    opts = opts || {};
    return fetch(V.routes.cartAdd, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ items: items })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) { toast(res.j.description || res.j.message || V.strings.unavailable); throw new Error('add'); }
        return refreshCart().then(function () { if (!opts.silent) openPanel($('#CartDrawer'), opts.trigger); });
      });
  }
  function cartChange(line, qty) {
    return fetch(V.routes.cartChange, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ line: line, quantity: qty })
    }).then(function (r) { return r.json(); }).then(function (cart) {
      if (cart.status && cart.description) toast(cart.description);
      return refreshCart();
    });
  }

  document.addEventListener('click', function (e) {
    var t;
    if ((t = e.target.closest('[data-open]'))) {
      var target = document.getElementById(t.getAttribute('data-open'));
      if (target) { e.preventDefault(); openPanel(target, t); }
      return;
    }
    if (e.target.closest('[data-close]')) { e.preventDefault(); closePanel(); return; }
    if ((t = e.target.closest('[data-quick-add]'))) {
      e.preventDefault(); t.disabled = true;
      cartAdd([{ id: parseInt(t.getAttribute('data-quick-add'), 10), quantity: 1 }], { trigger: t })
        .catch(function () {}).then(function () { t.disabled = false; });
      return;
    }
    if ((t = e.target.closest('[data-quick-view]'))) { e.preventDefault(); quickView(t.getAttribute('data-quick-view'), t); return; }
    if ((t = e.target.closest('[data-qty]'))) {
      e.preventDefault();
      var line = parseInt(t.getAttribute('data-line'), 10), q = parseInt(t.getAttribute('data-qty'), 10);
      if (t.closest('[data-cart-page]')) { cartChange(line, q).then(function () { location.reload(); }); } else { cartChange(line, q); }
      return;
    }
    if ((t = e.target.closest('[data-upsell-add]'))) {
      e.preventDefault(); t.disabled = true;
      cartAdd([{ id: parseInt(t.getAttribute('data-upsell-add'), 10), quantity: 1 }], { silent: true }).catch(function () {}).then(function () { t.disabled = false; });
      return;
    }
    if ((t = e.target.closest('[data-wish]'))) { e.preventDefault(); toggleWish(t); return; }
    if ((t = e.target.closest('[data-carousel-dir]'))) {
      var c = t.closest('[data-carousel]'), tr = $('.carousel__track', c);
      tr.scrollBy({ left: parseInt(t.getAttribute('data-carousel-dir'), 10) * tr.clientWidth * .85, behavior: 'smooth' });
      return;
    }
    if ((t = e.target.closest('[data-announce-dir]'))) { announceStep(parseInt(t.getAttribute('data-announce-dir'), 10)); return; }
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches('[data-qty-input]')) {
      var line = parseInt(t.getAttribute('data-line'), 10), q = Math.max(0, parseInt(t.value, 10) || 0);
      if (t.closest('[data-cart-page]')) { cartChange(line, q).then(function () { location.reload(); }); } else { cartChange(line, q); }
    }
    if (t.matches('[data-sort]')) { var u = new URL(location.href); u.searchParams.set('sort_by', t.value); u.searchParams.delete('page'); location.href = u.toString(); }
  });
  document.addEventListener('shopify:cart:refresh', refreshCart);

  /* ---------- Header ---------- */
  var header = $('[data-header]');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-stuck', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }

  /* ---------- Announcement rotator ---------- */
  var annIndex = 0, annTimer;
  function announceStep(d) {
    var msgs = $$('.announce__msg'); if (msgs.length < 2) return;
    msgs[annIndex].classList.remove('is-active');
    annIndex = (annIndex + d + msgs.length) % msgs.length;
    msgs[annIndex].classList.add('is-active');
    announceAuto();
  }
  function announceAuto() {
    clearInterval(annTimer);
    var bar = $('[data-announce]'); if (!bar) return;
    var sp = parseInt(bar.getAttribute('data-speed'), 10) || 5;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    annTimer = setInterval(function () { if (!document.hidden && $$('.announce__msg').length > 1) { var m = $$('.announce__msg'); m[annIndex].classList.remove('is-active'); annIndex = (annIndex + 1) % m.length; m[annIndex].classList.add('is-active'); } }, sp * 1000);
  }
  announceAuto();

  /* ---------- Search ---------- */
  var sInput = $('[data-search-input]'), sResults = $('[data-search-results]');
  if (sInput && sResults) {
    var doSearch = debounce(function () {
      var q = sInput.value.trim();
      if (q.length < 2) { sResults.innerHTML = ''; return; }
      fetch(V.routes.suggest + '?q=' + encodeURIComponent(q) + '&resources[type]=product,collection,query&resources[limit]=4&resources[options][unavailable_products]=last&section_id=predictive-search')
        .then(function (r) { return r.text(); })
        .then(function (html) {
          var el = $('[data-predictive]', parse(html));
          sResults.innerHTML = el ? el.innerHTML : '';
        }).catch(function () {});
    }, 250);
    sInput.addEventListener('input', doSearch);
  }

  /* ---------- Wishlist ---------- */
  function getWish() { try { return JSON.parse(localStorage.getItem('verly_wishlist') || '[]'); } catch (e) { return []; } }
  function setWish(a) { try { localStorage.setItem('verly_wishlist', JSON.stringify(a)); } catch (e) {} }
  function syncWish() {
    var w = getWish();
    $$('[data-wish]').forEach(function (b) { var on = w.indexOf(b.getAttribute('data-wish')) > -1; b.setAttribute('aria-pressed', on); });
    $$('[data-wish-count]').forEach(function (c) { c.textContent = w.length; c.setAttribute('data-zero', w.length === 0 ? 'true' : 'false'); });
  }
  function toggleWish(btn) {
    var h = btn.getAttribute('data-wish'), w = getWish(), i = w.indexOf(h);
    if (i > -1) { w.splice(i, 1); toast('Removed from wishlist'); } else { w.push(h); toast('Saved to wishlist'); btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    setWish(w); syncWish();
    var wp = $('[data-wishlist-page]'); if (wp) renderHandles(wp, getWish());
  }
  function renderHandles(container, handles) {
    container.innerHTML = '';
    if (!handles.length) { var e = $('[data-empty]', container.parentNode); if (e) e.hidden = false; return; }
    var e2 = $('[data-empty]', container.parentNode); if (e2) e2.hidden = true;
    handles.forEach(function (h) {
      fetch('/products/' + h + '?view=card').then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
        if (!html.trim()) return;
        var d = document.createElement('div'); d.innerHTML = html.trim();
        var c = d.firstElementChild; if (c) { container.appendChild(c); syncWish(); }
      });
    });
  }

  /* ---------- Carousels ---------- */
  function initCarousel(c) {
    if (c._i) return; c._i = true;
    var tr = $('.carousel__track', c), prev = $('.prev', c), next = $('.next', c);
    if (!tr) return;
    var upd = function () {
      if (prev) prev.disabled = tr.scrollLeft < 4;
      if (next) next.disabled = tr.scrollLeft + tr.clientWidth >= tr.scrollWidth - 4;
    };
    tr.addEventListener('scroll', debounce(upd, 40), { passive: true }); window.addEventListener('resize', upd); upd();
  }

  /* ---------- Reveal ---------- */
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { threshold: .12, rootMargin: '0px 0px -40px 0px' }) : null;
  function initReveal(root) {
    $$('[data-reveal]:not(.is-in)', root).forEach(function (el) {
      if (!io || !V.reveal || Shopify.designMode) el.classList.add('is-in'); else io.observe(el);
    });
  }

  /* ---------- Product page ---------- */
  function initProduct(sec) {
    if (sec._i) return; sec._i = true;
    var dataEl = $('[data-product-json]', sec), form = $('form[data-product-form]', sec);
    if (!dataEl || !form) return;
    var product = JSON.parse(dataEl.textContent);
    var idInput = $('[name=id]', form), btn = $('[data-atc]', form), btnText = $('[data-atc-text]', form);
    var sticky = $('[data-sticky-atc]', sec);
    var qty = $('[name=quantity]', form);

    function selected() { return $$('[data-option-input]:checked', form).map(function (i) { return i.value; }); }
    function findVariant(vals) {
      return product.variants.filter(function (v) { return vals.every(function (x, i) { return v.options[i] === x; }); })[0];
    }
    function setState(v) {
      var priceEl = $$('[data-price]', sec), stock = $('[data-stock]', sec);
      if (!v) {
        btn.disabled = true; btnText.textContent = V.strings.unavailable;
        if (sticky) { $('[data-sticky-btn]', sticky).disabled = true; }
        return;
      }
      idInput.value = v.id;
      btn.disabled = !v.available; btnText.textContent = v.available ? V.strings.added : V.strings.soldOut;
      priceEl.forEach(function (p) {
        var sale = v.compare_at_price && v.compare_at_price > v.price;
        p.className = 'price' + (sale ? ' price--sale' : '');
        p.innerHTML = '<span class="price__now">' + money(v.price) + '</span>' + (sale ? '<s class="price__compare">' + money(v.compare_at_price) + '</s>' : '');
      });
      var sale = $('[data-sale-badge]', sec);
      if (sale) { var s = v.compare_at_price && v.compare_at_price > v.price; sale.hidden = !s; if (s) sale.textContent = 'Save ' + money(v.compare_at_price - v.price); }
      if (stock) { stock.className = 'stock' + (v.available ? '' : ' out'); stock.textContent = v.available ? stock.getAttribute('data-in') : stock.getAttribute('data-out'); }
      if (sticky) { var sb = $('[data-sticky-btn]', sticky); sb.disabled = !v.available; $('[data-sticky-price]', sticky).textContent = money(v.price); }
      var sku = $('[data-sku]', sec); if (sku) sku.textContent = v.sku || '';
      if (v.featured_media && v.featured_media.id) goToMedia(v.featured_media.id);
      var u = new URL(location.href); u.searchParams.set('variant', v.id); history.replaceState({}, '', u.toString());
    }
    function markAvail() {
      // grey out values that cannot combine with currently selected earlier options
      var groups = $$('[data-option-group]', form);
      groups.forEach(function (g, gi) {
        var sel = selected();
        $$('[data-option-input]', g).forEach(function (inp) {
          var test = sel.slice(); test[gi] = inp.value;
          var ok = product.variants.some(function (v) { return v.available && test.every(function (x, i) { return v.options[i] === x; }); });
          inp.classList.toggle('is-unavail', !ok);
        });
        var lab = $('[data-option-selected]', g); if (lab) lab.textContent = sel[gi] || '';
      });
    }
    form.addEventListener('change', function (e) {
      if (!e.target.matches('[data-option-input]')) return;
      var v = findVariant(selected()); setState(v); markAvail();
    });
    markAvail();

    // Add to bag via AJAX
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      var q = Math.max(1, parseInt(qty && qty.value, 10) || 1);
      var props = {};
      $$('[name^="properties["]', form).forEach(function (p) { if (p.value) props[p.name.replace(/^properties\[|\]$/g, '')] = p.value; });
      btn.classList.add('is-loading'); btn.disabled = true;
      cartAdd([{ id: parseInt(idInput.value, 10), quantity: q, properties: props }], { trigger: btn })
        .catch(function () {}).then(function () { btn.disabled = false; btn.classList.remove('is-loading'); });
    });
    // Qty stepper
    $$('[data-step]', form).forEach(function (b) {
      b.addEventListener('click', function () { var n = Math.max(1, (parseInt(qty.value, 10) || 1) + parseInt(b.getAttribute('data-step'), 10)); qty.value = n; });
    });

    // Gallery
    var slides = $('[data-slides]', sec), thumbs = $$('[data-thumb]', sec), dots = $$('[data-dots] i', sec);
    function goToMedia(id) {
      var s = $('[data-media-id="' + id + '"]', slides); if (!s) return;
      slides.scrollTo({ left: s.offsetLeft - slides.offsetLeft, behavior: 'smooth' });
    }
    if (slides) {
      var cur = function () { return Math.round(slides.scrollLeft / slides.clientWidth); };
      slides.addEventListener('scroll', debounce(function () {
        var i = cur();
        thumbs.forEach(function (t, k) { t.setAttribute('aria-current', k === i); });
        dots.forEach(function (d, k) { d.classList.toggle('on', k === i); });
      }, 50), { passive: true });
      thumbs.forEach(function (t, k) { t.addEventListener('click', function () { slides.scrollTo({ left: k * slides.clientWidth, behavior: 'smooth' }); }); });
      $$('.gallery__slide', slides).forEach(function (s) {
        if (!$('img', s)) return;
        s.addEventListener('mousemove', function (e) { var r = s.getBoundingClientRect(); s.style.setProperty('--zx', ((e.clientX - r.left) / r.width * 100) + '%'); s.style.setProperty('--zy', ((e.clientY - r.top) / r.height * 100) + '%'); });
        s.addEventListener('click', function () { s.classList.toggle('is-zoom'); });
        s.addEventListener('mouseleave', function () { s.classList.remove('is-zoom'); });
      });
    }

    // Pincode
    var pf = $('[data-pin-form]', sec);
    if (pf) pf.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = $('input', pf).value.trim(), m = $('[data-pin-msg]', sec);
      if (/^[1-9][0-9]{5}$/.test(v)) { m.textContent = pf.getAttribute('data-ok').replace('{pin}', v); m.style.color = ''; }
      else { m.textContent = V.strings.pincodeInvalid; m.style.color = 'var(--c-beni)'; }
    });

    // Sticky ATC (mobile)
    if (sticky && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { sticky.classList.toggle('is-on', !es[0].isIntersecting && es[0].boundingClientRect.top < 0); }, { threshold: 0 }).observe(btn);
      $('[data-sticky-btn]', sticky).addEventListener('click', function () { form.requestSubmit(); });
    }

    // Recently viewed store
    try {
      var rv = JSON.parse(localStorage.getItem('verly_recent') || '[]').filter(function (h) { return h !== product.handle; });
      rv.unshift(product.handle); localStorage.setItem('verly_recent', JSON.stringify(rv.slice(0, 12)));
    } catch (e) {}
  }

  /* ---------- Quick view modal ---------- */
  function quickView(handle, trigger) {
    var modal = $('#QuickView'), box = $('[data-qv-body]', modal);
    box.innerHTML = '<p style="padding:40px;text-align:center">' + (V.strings.loading || 'Loading…') + '</p>';
    openPanel(modal, trigger);
    overlay.hidden = false; requestAnimationFrame(function () { overlay.classList.add('is-visible'); });
    fetch('/products/' + handle + '?view=quick').then(function (r) { return r.text(); }).then(function (html) {
      box.innerHTML = html; syncWish();
      var sel = $('[data-qv-variant]', box), price = $('[data-qv-price]', box), add = $('[data-qv-add]', box);
      if (!sel) return;
      var upd = function () {
        var o = sel.options[sel.selectedIndex];
        price.innerHTML = o.getAttribute('data-price-html'); add.disabled = o.getAttribute('data-available') !== 'true';
        add.textContent = add.disabled ? V.strings.soldOut : V.strings.added;
      };
      sel.addEventListener('change', upd); upd();
      add.addEventListener('click', function () {
        add.disabled = true;
        cartAdd([{ id: parseInt(sel.value, 10), quantity: 1 }], { trigger: trigger }).then(function () { /* cart opens, close modal */ }).catch(function () {}).then(function () { add.disabled = false; });
      });
    });
  }
  // when cart drawer opens from quick view, modal is replaced by openPanel (closePanel(true) is called)

  /* ---------- Collection filters ---------- */
  function initFilters(f) {
    if (f._i) return; f._i = true;
    var form = $('form', f);
    if (!form) return;
    var submit = debounce(function () { form.submit(); }, 500);
    form.addEventListener('change', function (e) { if (e.target.matches('[type=checkbox],[type=radio]')) form.submit(); else if (e.target.matches('[type=number]')) submit(); });
  }

  /* ---------- Async sections: recommendations / recently viewed ---------- */
  function initRecs(el) {
    if (el._i) return; el._i = true;
    var url = el.getAttribute('data-url');
    if (!url) return;
    fetch(url).then(function (r) { return r.text(); }).then(function (html) {
      var src = $('[data-recs-content]', parse(html));
      if (src && src.innerHTML.trim()) { el.innerHTML = src.innerHTML; el.hidden = false; $$('[data-carousel]', el).forEach(initCarousel); syncWish(); initReveal(el); }
      else { var sec = el.closest('[data-recs-section]'); if (sec) sec.hidden = true; }
    }).catch(function () {});
  }
  function initRecent(el) {
    if (el._i) return; el._i = true;
    var cur = el.getAttribute('data-current'), list = [];
    try { list = JSON.parse(localStorage.getItem('verly_recent') || '[]'); } catch (e) {}
    list = list.filter(function (h) { return h !== cur; }).slice(0, parseInt(el.getAttribute('data-limit'), 10) || 4);
    var holder = $('[data-recent-grid]', el), section = el.closest('[data-recs-section]') || el;
    if (!list.length) { section.hidden = true; return; }
    Promise.all(list.map(function (h) { return fetch('/products/' + h + '?view=card').then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }); }))
      .then(function (htmls) { holder.innerHTML = htmls.join(''); if (!holder.textContent.trim() && !$('.card', holder)) section.hidden = true; syncWish(); });
  }

  /* ---------- Init ---------- */
  function initAll(root) {
    $$('[data-carousel]', root).forEach(initCarousel);
    $$('[data-product-section]', root).forEach(initProduct);
    $$('[data-filters]', root).forEach(initFilters);
    $$('[data-recs]', root).forEach(initRecs);
    $$('[data-recent]', root).forEach(initRecent);
    var wp = $('[data-wishlist-page]', root); if (wp) renderHandles(wp, getWish());
    initReveal(root); syncWish();
  }
  initAll(document);
  document.addEventListener('shopify:section:load', function (e) { initAll(e.target); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) refreshCart(); });
})();
