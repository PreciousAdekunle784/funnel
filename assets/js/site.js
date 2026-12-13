/*
 * Sofia Kakkava funnel: shared behaviour.
 * - Real form submission to SK_CONFIG.formEndpoint (JSON POST), with honest fallbacks
 * - Strategy-call / certification booking: application first, then Calendly prefilled
 * - UTM capture for Instagram attribution
 * - Consent-gated Meta Pixel / GA4, and a single SK.track() for conversion events
 * - Accessible FAQ accordions
 */
(function () {
  'use strict';

  var C = window.SK_CONFIG || {};
  var SK = (window.SK = window.SK || {});

  /* ---------- Attribution: keep UTM tags for the visit ---------- */
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  function store(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  try {
    var qs = new URLSearchParams(window.location.search);
    UTM_KEYS.forEach(function (k) { if (qs.get(k)) store('sk_' + k, qs.get(k)); });
  } catch (e) {}
  function utms() {
    var o = {};
    UTM_KEYS.forEach(function (k) { var v = read('sk_' + k); if (v) o[k] = v; });
    return o;
  }

  /* ---------- Tracking ---------- */
  window.dataLayer = window.dataLayer || [];
  var META_STANDARD = { Lead: 1, Schedule: 1, ViewContent: 1, Contact: 1, SubmitApplication: 1 };
  SK.track = function (name, params) {
    params = params || {};
    window.dataLayer.push(Object.assign({ event: name }, params));
    if (typeof window.fbq === 'function') window.fbq(META_STANDARD[name] ? 'track' : 'trackCustom', name, params);
    if (typeof window.gtag === 'function') window.gtag('event', name, params);
  };

  function loadAnalytics() {
    if (C.metaPixelId && !window.fbq) {
      /* Meta Pixel base code */
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', C.metaPixelId);
      window.fbq('track', 'PageView');
    }
    if (C.ga4Id && !window.gtag) {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4Id);
      document.head.appendChild(s);
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', C.ga4Id);
    }
    firePageEvent();
  }

  function initConsent() {
    if (!C.metaPixelId && !C.ga4Id) return;
    var choice = null;
    try { choice = localStorage.getItem('sk_consent'); } catch (e) {}
    if (choice === 'yes') return loadAnalytics();
    if (choice === 'no') return;
    var box = document.createElement('div');
    box.className = 'consent';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Cookie preferences');
    box.innerHTML =
      '<p class="mb-4">I use cookies to see which pages help visitors and to measure my ads. ' +
      'Everything still works if you say no. <a class="text-link text-ink" href="legal.html#privacy">Privacy policy</a></p>' +
      '<div class="flex gap-3"><button type="button" class="btn-primary h-11 px-6" data-consent="yes">Accept</button>' +
      '<button type="button" class="btn-outline h-11 px-6" data-consent="no">No thanks</button></div>';
    box.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-consent');
      if (!v) return;
      try { localStorage.setItem('sk_consent', v); } catch (err) {}
      box.remove();
      if (v === 'yes') loadAnalytics();
    });
    document.body.appendChild(box);
  }

  var pageEventFired = false;
  function firePageEvent() {
    var ev = document.body && document.body.getAttribute('data-sk-page-event');
    if (ev && !pageEventFired) { pageEventFired = true; SK.track(ev); }
  }

  /* ---------- Form submission ---------- */
  SK.submit = function (type, data) {
    var payload = Object.assign(
      { form_type: type, page: window.location.pathname.split('/').pop() || 'index.html', submitted_at: new Date().toISOString() },
      utms(),
      data
    );
    delete payload._gotcha;
    if (!C.formEndpoint) {
      console.warn('[SK] formEndpoint is empty in assets/js/config.js, so this "' + type + '" submission was NOT stored.', payload);
      return Promise.resolve({ ok: false, skipped: true });
    }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    return fetch(C.formEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) console.error('[SK] form endpoint answered ' + r.status);
      return { ok: r.ok, status: r.status };
    }).catch(function (err) {
      clearTimeout(timer);
      console.error('[SK] form submission failed', err);
      return { ok: false, error: true };
    });
  };

  function collect(form) {
    var o = {};
    new FormData(form).forEach(function (v, k) { o[k] = typeof v === 'string' ? v.trim() : v; });
    return o;
  }

  function status(form, text, tone) {
    var el = form.querySelector('[data-form-status]');
    if (!el) return;
    el.textContent = text;
    el.className = 'mt-4 text-sm ' + (tone === 'error' ? 'text-red-700' : 'text-muted');
    el.hidden = false;
  }

  /* ---------- Calendly ---------- */
  SK.calendlyUrl = function (prefill) {
    var u;
    try { u = new URL(C.calendlyUrl); } catch (e) { return C.calendlyUrl || '#'; }
    u.searchParams.set('hide_gdpr_banner', '1');
    if (prefill && prefill.name) u.searchParams.set('name', prefill.name);
    if (prefill && prefill.email) u.searchParams.set('email', prefill.email);
    return u.toString();
  };

  SK.calendly = function (el, prefill) {
    var url = SK.calendlyUrl(prefill);
    document.querySelectorAll('[data-calendly-link]').forEach(function (a) { a.href = url; });
    if (!el) return;
    function init() {
      el.innerHTML = '';
      window.Calendly.initInlineWidget({ url: url, parentElement: el });
    }
    if (window.Calendly) return init();
    if (!document.getElementById('calendly-css')) {
      var l = document.createElement('link');
      l.id = 'calendly-css'; l.rel = 'stylesheet';
      l.href = 'https://assets.calendly.com/assets/external/widget.css';
      document.head.appendChild(l);
    }
    var s = document.getElementById('calendly-js');
    if (!s) {
      s = document.createElement('script');
      s.id = 'calendly-js'; s.async = true;
      s.src = 'https://assets.calendly.com/assets/external/widget.js';
      document.body.appendChild(s);
    }
    s.addEventListener('load', init);
  };

  window.addEventListener('message', function (e) {
    if (e.origin && e.origin.indexOf('calendly.com') > -1 && e.data && e.data.event === 'calendly.event_scheduled') {
      SK.track('Schedule');
    }
  });

  function showBooking(form, data) {
    var target = document.getElementById(form.getAttribute('data-booking'));
    var wrap = form.closest('[data-form-wrap]') || form;
    var name = data.full_name || data.first_name || '';
    wrap.hidden = true;
    if (!target) return;
    target.hidden = false;
    var greet = target.querySelector('[data-booking-name]');
    if (greet && name) greet.textContent = ', ' + name.split(' ')[0];
    SK.calendly(target.querySelector('[data-calendly]'), { name: name, email: data.email });
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  var LABELS = {
    full_name: 'Name', organisation: 'Company / organisation', event_date: 'Event date',
    budget: 'Budget range', details: 'Event details', email: 'Email'
  };

  var handlers = {
    optin: function (form, data) {
      SK.track('Lead', { form: 'optin', revenue_stage: data.revenue_stage || '' });
      store('sk_first_name', data.first_name || '');
      store('sk_email', data.email || '');
      window.location.href = form.getAttribute('data-redirect') || 'vsl.html';
    },
    application: function (form, data) {
      SK.track('SubmitApplication', { form: 'strategy_call' });
      showBooking(form, data);
    },
    ctc: function (form, data) {
      if (data.ready === 'no') {
        var wrap = form.closest('[data-form-wrap]') || form;
        wrap.hidden = true;
        var alt = document.getElementById('ctc-not-ready');
        if (alt) { alt.hidden = false; alt.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        return;
      }
      SK.track('SubmitApplication', { form: 'coach_the_coach' });
      showBooking(form, data);
    },
    speaking: function (form, data, res, reset) {
      if (res.ok) {
        SK.track('Contact', { form: 'speaking' });
        form.querySelectorAll('input,select,textarea,button').forEach(function (el) { el.disabled = true; });
        status(form, 'Thank you. Your enquiry has been sent and we reply within 48 hours.');
        return;
      }
      /* No endpoint configured, or it failed: hand the enquiry to the visitor's email app so nothing is lost. */
      var subject = 'Speaking enquiry: ' + (data.organisation || data.full_name || '');
      var body = Object.keys(data).filter(function (k) { return k.charAt(0) !== '_'; })
        .map(function (k) { return (LABELS[k] || k) + ': ' + data[k]; }).join('\n');
      window.location.href = 'mailto:' + C.contactEmail + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      status(form, 'Your email app should now open with your enquiry filled in. If it doesn’t, email ' + C.contactEmail + ' directly.');
      reset();
    }
  };

  function bindForms() {
    document.querySelectorAll('form[data-sk-form]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (form.reportValidity && !form.reportValidity()) return;
        var data = collect(form);
        if (data._gotcha) return; /* spam honeypot */
        var type = form.getAttribute('data-sk-form');
        var btn = form.querySelector('[type="submit"]');
        var label = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.textContent = btn.getAttribute('data-loading') || 'Sending…'; }
        var reset = function () { if (btn) { btn.disabled = false; btn.innerHTML = label; } };
        SK.submit(type, data).then(function (res) {
          (handlers[type] || function () { reset(); })(form, data, res, reset);
        });
      });
    });
  }

  /* ---------- FAQ accordions ---------- */
  function bindFaqs() {
    document.querySelectorAll('.faq-q[aria-controls]').forEach(function (btn) {
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      if (!panel) return;
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', String(!open));
        panel.hidden = open;
      });
    });
  }

  /* ---------- Small personal touch: greet the visitor who just opted in ---------- */
  function greet() {
    var name = read('sk_first_name');
    document.querySelectorAll('[data-sk-greet]').forEach(function (el) {
      if (!name) return;
      el.textContent = el.getAttribute('data-sk-greet').replace('{name}', name.split(' ')[0]);
      el.hidden = false;
    });
    /* carry name/email from the opt-in into later forms, so nobody types them twice */
    document.querySelectorAll('[data-prefill]').forEach(function (el) {
      var v = read('sk_' + el.getAttribute('data-prefill'));
      if (v && !el.value) el.value = v;
    });
  }

  /* ---------- Scroll reveal (see "Motion" in src/site.css) ---------- */
  function reveal() {
    var els = document.querySelectorAll('[data-animate]');
    if (!els.length || !document.documentElement.classList.contains('sk-motion')) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    els.forEach(function (el) { io.observe(el); });
  }

  function init() {
    reveal();
    bindForms();
    bindFaqs();
    greet();
    document.querySelectorAll('[data-calendly-link]').forEach(function (a) { a.href = SK.calendlyUrl(); });
    window.dataLayer.push({ event: 'sk_page', page: window.location.pathname });
    initConsent();
    if (!C.metaPixelId && !C.ga4Id) firePageEvent();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
