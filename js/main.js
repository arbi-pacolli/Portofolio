/* ==========================================================================
   Arbi Pacolli — portfolio interactions
   Vanilla JavaScript, no dependencies. Every feature is optional: the page
   is fully readable and navigable without it.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const desktop = window.matchMedia('(min-width: 1024px)');

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const pad2 = (n) => String(n).padStart(2, '0');

  /* Scroll-driven chrome: header state, progress bar, back-to-top ------- */
  function initScrollChrome() {
    const header = $('#site-header');
    const progress = $('.scroll-progress');
    const toTop = $('.to-top');
    let queued = false;

    const update = () => {
      queued = false;
      const y = window.scrollY;
      const max = root.scrollHeight - window.innerHeight;
      header?.classList.toggle('is-scrolled', y > 24);
      progress?.style.setProperty('--progress', max > 0 ? Math.min(1, y / max).toFixed(4) : '0');
      toTop?.classList.toggle('is-visible', y > window.innerHeight * 0.9);
    };
    const queue = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    };

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    update();
  }

  /* Navigation: sliding pill indicator + active section tracking -------- */
  function initNavigation() {
    const nav = $('.nav');
    const indicator = nav ? $('.nav__indicator', nav) : null;
    const navLinks = nav ? $$('.nav__link', nav) : [];
    const allLinks = $$('.nav__link, .mobile-menu__link');

    const place = (link, instant = false) => {
      if (!nav || !indicator) return;
      if (!link || !desktop.matches) {
        nav.classList.remove('has-indicator');
        return;
      }
      const navBox = nav.getBoundingClientRect();
      const box = link.getBoundingClientRect();
      const border = parseFloat(getComputedStyle(nav).borderLeftWidth) || 0;
      const setVars = () => {
        nav.style.setProperty('--x', `${box.left - navBox.left - border}px`);
        nav.style.setProperty('--w', `${box.width}px`);
      };
      if (instant || !nav.classList.contains('has-indicator')) {
        indicator.style.transition = 'none';
        setVars();
        indicator.getBoundingClientRect(); // apply the jump before re-enabling transitions
        indicator.style.transition = '';
      } else {
        setVars();
      }
      nav.classList.add('has-indicator');
    };

    const activeLink = () => navLinks.find((link) => link.classList.contains('is-active'));

    navLinks.forEach((link) => {
      link.addEventListener('pointerenter', () => place(link));
      link.addEventListener('focus', () => place(link));
      link.addEventListener('click', () => place(link));
    });
    nav?.addEventListener('pointerleave', () => place(activeLink()));
    nav?.addEventListener('focusout', (event) => {
      if (!nav.contains(event.relatedTarget)) place(activeLink());
    });
    window.addEventListener('resize', () => place(activeLink(), true), { passive: true });

    const ids = [...new Set(allLinks.map((link) => link.hash.slice(1)))];
    const sections = ['home', ...ids].map((id) => document.getElementById(id)).filter(Boolean);

    const setActive = (id) => {
      allLinks.forEach((link) => {
        const on = link.hash === `#${id}`;
        link.classList.toggle('is-active', on);
        if (on) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      if (!nav?.matches(':hover')) place(activeLink());
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      }, { rootMargin: '-42% 0px -55% 0px' });
      sections.forEach((section) => observer.observe(section));
    }
  }

  /* Mobile menu ----------------------------------------------------------- */
  function initMobileMenu() {
    const toggle = $('.menu-toggle');
    const menu = $('#mobile-menu');
    if (!toggle || !menu) return;

    const brand = $('.site-header .brand');
    const background = [$('main'), $('.site-footer'), $('.to-top'), $('.skip-link')].filter(Boolean);
    const isOpen = () => menu.classList.contains('is-open');

    const open = () => {
      menu.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      root.classList.add('menu-open', 'is-locked');
      background.forEach((el) => { el.inert = true; });
      window.setTimeout(() => $('a', menu)?.focus({ preventScroll: true }), 60);
    };

    const close = ({ restoreFocus = true } = {}) => {
      if (!isOpen()) return;
      menu.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      root.classList.remove('menu-open', 'is-locked');
      background.forEach((el) => { el.inert = false; });
      if (restoreFocus) toggle.focus({ preventScroll: true });
    };

    toggle.addEventListener('click', () => (isOpen() ? close() : open()));
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a[href^="#"]')) close({ restoreFocus: false });
    });

    document.addEventListener('keydown', (event) => {
      if (!isOpen()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [brand, toggle, ...$$('a, button', menu)].filter(Boolean);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    desktop.addEventListener('change', (event) => {
      if (event.matches) close({ restoreFocus: false });
    });
  }

  /* Reveal on scroll (staggered per batch) ----------------------------- */
  function initReveal() {
    const items = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      items.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .map((entry) => entry.target)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

      visible.forEach((el, i) => {
        el.style.setProperty('--d', String(Math.min(i, 6) * 90));
        el.classList.add('is-visible');
        observer.unobserve(el);
        // Drop the delay once revealed so hover transitions stay instant.
        el.addEventListener('transitionend', () => el.style.removeProperty('--d'), { once: true });
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    items.forEach((el) => observer.observe(el));
  }

  /* Count-up statistics ------------------------------------------------- */
  function initCounters() {
    const counters = $$('[data-count]');

    counters.forEach((el) => {
      const selector = el.dataset.countOf;
      if (!selector) return;
      const total = document.querySelectorAll(selector).length;
      if (total) {
        el.dataset.count = String(total);
        el.textContent = String(total);
      }
    });

    if (reduceMotion.matches || !('IntersectionObserver' in window)) return;

    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      const started = performance.now();
      const duration = 1400;
      const tick = (now) => {
        const t = Math.min(1, (now - started) / duration);
        const eased = t === 1 ? 1 : 1 - 2 ** (-10 * t);
        el.textContent = String(Math.round(target * eased));
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        run(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.3 });

    counters.forEach((el) => {
      el.textContent = '0';
      observer.observe(el);
    });
  }

  /* Decrypting "focus" line in the hero ------------------------------- */
  function initDecrypt() {
    const el = $('[data-decrypt]');
    if (!el) return;

    let phrases;
    try {
      phrases = JSON.parse(el.dataset.decrypt);
    } catch {
      return;
    }
    if (!Array.isArray(phrases) || phrases.length < 2) return;

    const glyphs = '#%*+=/|_-{}[]$01';
    const escape = (text) => text.replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
    let index = 0;

    const scrambleTo = (next) => {
      if (reduceMotion.matches) {
        el.textContent = next;
        return Promise.resolve();
      }
      const from = el.textContent;
      const length = Math.max(from.length, next.length);
      const queue = Array.from({ length }, (_, i) => {
        const start = Math.floor(Math.random() * 14);
        return { from: from[i] || '', to: next[i] || '', start, end: start + 6 + Math.floor(Math.random() * 16), ch: '' };
      });
      let frame = 0;

      return new Promise((resolve) => {
        const step = () => {
          let html = '';
          let done = 0;
          queue.forEach((q) => {
            if (frame >= q.end) {
              done += 1;
              html += escape(q.to);
            } else if (frame >= q.start) {
              if (!q.ch || Math.random() < 0.3) q.ch = glyphs[Math.floor(Math.random() * glyphs.length)];
              html += `<span class="glyph">${escape(q.ch)}</span>`;
            } else {
              html += escape(q.from);
            }
          });
          el.innerHTML = html;
          if (done === queue.length) {
            resolve();
            return;
          }
          frame += 1;
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };

    const cycle = () => {
      window.setTimeout(async () => {
        index = (index + 1) % phrases.length;
        await scrambleTo(phrases[index]);
        cycle();
      }, 2600);
    };
    cycle();
  }

  /* Local time in Prishtinë -------------------------------------------- */
  function initClock() {
    const el = $('[data-clock]');
    if (!el) return;

    let format;
    try {
      format = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Europe/Belgrade',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZoneName: 'short',
      });
    } catch {
      return;
    }

    const tick = () => {
      const now = new Date();
      const parts = Object.fromEntries(format.formatToParts(now).map((part) => [part.type, part.value]));
      el.textContent = `${parts.hour}:${parts.minute}:${parts.second} ${parts.timeZoneName || ''}`.trim();
      el.dateTime = now.toISOString();
    };

    tick();
    el.closest('[data-clock-row]')?.removeAttribute('hidden');
    window.setInterval(tick, 1000);
  }

  /* Cursor spotlight on cards ----------------------------------------- */
  function initSpotlight() {
    if (!finePointer.matches) return;
    document.addEventListener('pointermove', (event) => {
      const card = event.target instanceof Element ? event.target.closest('.card') : null;
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - box.left}px`);
      card.style.setProperty('--my', `${event.clientY - box.top}px`);
    }, { passive: true });
  }

  /* Copy e-mail address ------------------------------------------------- */
  function initCopy() {
    const status = $('#copy-status');

    $$('[data-copy]').forEach((button) => {
      const label = $('.copy-btn__label', button);
      const icon = $('use', button);
      const original = label ? label.textContent : '';
      let resetTimer = 0;

      button.addEventListener('click', async () => {
        const text = button.dataset.copy || '';
        let ok = false;
        try {
          await navigator.clipboard.writeText(text);
          ok = true;
        } catch {
          const area = document.createElement('textarea');
          area.value = text;
          area.setAttribute('readonly', '');
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.select();
          try {
            ok = document.execCommand('copy');
          } catch {
            ok = false;
          }
          area.remove();
        }

        button.classList.toggle('is-copied', ok);
        if (label) label.textContent = ok ? 'Copied!' : 'Copy failed';
        if (icon && ok) icon.setAttribute('href', '#i-check');
        if (status) status.textContent = ok ? 'Email address copied to the clipboard.' : `Copy failed. The address is ${text}.`;

        window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          button.classList.remove('is-copied');
          if (label) label.textContent = original;
          if (icon) icon.setAttribute('href', '#i-copy');
        }, 2200);
      });
    });
  }

  /* Certificate viewer (native <dialog>) ------------------------------- */
  function initLightbox() {
    const dialog = $('#lightbox');
    const triggers = $$('[data-lightbox]');
    // Without <dialog> support the links simply open the certificate image.
    if (!dialog || !triggers.length || typeof dialog.showModal !== 'function') return null;

    const image = $('#lightbox-img');
    const title = $('#lightbox-title');
    const meta = $('#lightbox-meta');
    const count = $('#lightbox-count');
    let index = 0;
    let token = 0;
    let lastTrigger = null;

    const show = (i) => {
      index = (i + triggers.length) % triggers.length;
      const trigger = triggers[index];
      const current = ++token;

      title.textContent = trigger.dataset.title || '';
      meta.textContent = trigger.dataset.meta || '';
      count.textContent = `${pad2(index + 1)} / ${pad2(triggers.length)}`;
      image.alt = `Certificate: ${trigger.dataset.title || ''}`;

      // Show the small version at once, then swap in the full-size scan.
      image.classList.add('is-loading');
      image.src = trigger.dataset.thumb || trigger.href;
      const full = new Image();
      full.decoding = 'async';
      full.onload = () => {
        if (current !== token) return;
        image.src = full.src;
        image.classList.remove('is-loading');
      };
      full.onerror = () => {
        if (current === token) image.classList.remove('is-loading');
      };
      full.src = trigger.href;

      [index + 1, index - 1].forEach((n) => {
        const neighbour = new Image();
        neighbour.src = triggers[(n + triggers.length) % triggers.length].href;
      });
    };

    const open = (i, trigger) => {
      lastTrigger = trigger || triggers[i] || null;
      show(i);
      if (!dialog.open) dialog.showModal();
      root.classList.add('is-locked');
    };

    triggers.forEach((trigger, i) => {
      trigger.addEventListener('click', (event) => {
        event.preventDefault();
        open(i, trigger);
      });
    });

    dialog.addEventListener('close', () => {
      root.classList.remove('is-locked');
      lastTrigger?.focus({ preventScroll: true });
    });
    $('.lightbox__close', dialog)?.addEventListener('click', () => dialog.close());
    $('.lightbox__prev', dialog)?.addEventListener('click', () => show(index - 1));
    $('.lightbox__next', dialog)?.addEventListener('click', () => show(index + 1));

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog || event.target.classList.contains('lightbox__stage')) dialog.close();
    });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        show(index + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        show(index - 1);
      }
    });

    let touchX = null;
    dialog.addEventListener('touchstart', (event) => { touchX = event.touches[0].clientX; }, { passive: true });
    dialog.addEventListener('touchend', (event) => {
      if (touchX === null) return;
      const dx = event.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    }, { passive: true });

    return { open, triggers };
  }

  /* Credential registry: hover preview on desktop ---------------------- */
  function initRegistry(lightbox) {
    const preview = $('.registry__preview');
    const items = $$('a.registry__item');
    if (!preview || !items.length) return;

    const images = $$('.registry__preview-img', preview);
    const title = $('.registry__preview-title', preview);
    const meta = $('.registry__preview-meta', preview);
    let current = items[0];
    let front = 0;
    let token = 0;

    const markCurrent = () => {
      items.forEach((item) => item.classList.toggle('is-current', desktop.matches && item === current));
    };

    const show = (item) => {
      if (!desktop.matches || item === current) return;
      current = item;
      markCurrent();
      title.textContent = item.dataset.title || '';
      meta.textContent = item.dataset.meta || '';

      const mine = ++token;
      const back = images[1 - front];
      const reveal = () => {
        if (mine !== token) return;
        back.classList.add('is-active');
        images[front].classList.remove('is-active');
        front = 1 - front;
      };
      back.onload = reveal;
      const src = item.dataset.thumb || '';
      if (back.complete && back.naturalWidth && back.src.endsWith(src)) reveal();
      else back.src = src;
    };

    items.forEach((item) => {
      item.addEventListener('pointerenter', () => show(item));
      item.addEventListener('focus', () => show(item));
    });

    preview.addEventListener('click', () => {
      if (!lightbox) {
        current.click();
        return;
      }
      lightbox.open(lightbox.triggers.indexOf(current), current);
    });

    markCurrent();
    desktop.addEventListener('change', markCurrent);
  }

  /* Hero network topology (canvas) ------------------------------------- */
  function initTopology() {
    const canvas = $('.hero__canvas');
    const hero = $('.hero');
    if (!canvas || !hero || !canvas.getContext) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ACCENT = '255, 107, 26';
    const pointer = { x: -1e4, y: -1e4 };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes = [];
    let edges = [];
    let packets = [];
    let layer = null;
    let running = false;
    let inView = true;
    let raf = 0;
    let last = 0;
    let spawnIn = 0;

    const seeded = (seed) => () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const pointAt = (edge, d) => {
      if (d <= edge.l1) {
        const t = edge.l1 ? d / edge.l1 : 1;
        return [edge.p0.x + (edge.p1.x - edge.p0.x) * t, edge.p0.y + (edge.p1.y - edge.p0.y) * t];
      }
      const l2 = edge.len - edge.l1;
      const t = l2 ? (d - edge.l1) / l2 : 1;
      return [edge.p1.x + (edge.p2.x - edge.p1.x) * t, edge.p1.y + (edge.p2.y - edge.p1.y) * t];
    };

    function draw(dt) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (layer) ctx.drawImage(layer, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const ease = dt ? Math.min(1, dt * 8) : 1;
      nodes.forEach((node) => {
        const near = Math.max(0, 1 - Math.hypot(node.x - pointer.x, node.y - pointer.y) / 170);
        node.flash = Math.max(0, node.flash - dt * 1.4);
        node.glow += (Math.max(near, node.flash) - node.glow) * ease;
        if (node.glow < 0.02) return;
        const size = node.hub ? 9 : 4;
        ctx.fillStyle = `rgba(${ACCENT}, ${(0.14 * node.glow).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 10 + 14 * node.glow, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(${ACCENT}, ${(0.95 * node.glow).toFixed(3)})`;
        ctx.fillRect(node.x - size / 2, node.y - size / 2, size, size);
      });

      ctx.lineCap = 'round';
      ctx.lineWidth = 1.6;
      for (let i = packets.length - 1; i >= 0; i -= 1) {
        const packet = packets[i];
        packet.d += packet.speed * dt;
        if (packet.d - packet.trail >= packet.edge.len) {
          const end = nodes[packet.dir > 0 ? packet.edge.b : packet.edge.a];
          if (end) end.flash = 1;
          packets.splice(i, 1);
          continue;
        }
        const head = Math.min(packet.d, packet.edge.len);
        const tail = Math.max(0, packet.d - packet.trail);
        const at = (v) => pointAt(packet.edge, packet.dir > 0 ? v : packet.edge.len - v);
        const steps = 6;
        for (let s = 0; s < steps; s += 1) {
          const [x0, y0] = at(tail + ((head - tail) * s) / steps);
          const [x1, y1] = at(tail + ((head - tail) * (s + 1)) / steps);
          ctx.strokeStyle = `rgba(${ACCENT}, ${(((s + 1) / steps) * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        if (packet.d <= packet.edge.len) {
          const [hx, hy] = at(head);
          ctx.fillStyle = 'rgb(255, 205, 170)';
          ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3);
        }
      }
    }

    function build() {
      const box = canvas.getBoundingClientRect();
      const w = Math.round(box.width);
      const h = Math.round(box.height);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (!w || !h) return;
      if (layer && w === width && h === height && ratio === dpr) return;
      width = w;
      height = h;
      dpr = ratio;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const rand = seeded(424242);
      const cell = width < 700 ? 40 : 54;
      const cols = Math.floor(width / cell);
      const rows = Math.floor(height / cell);
      const target = Math.max(12, Math.round(cols * rows * 0.09));
      const taken = new Set();
      const key = (c, r) => `${c}:${r}`;

      nodes = [];
      for (let guard = 0; nodes.length < target && guard < target * 30; guard += 1) {
        const c = 1 + Math.floor(rand() * Math.max(1, cols - 1));
        const r = 1 + Math.floor(rand() * Math.max(1, rows - 1));
        if ([key(c, r), key(c + 1, r), key(c - 1, r), key(c, r + 1), key(c, r - 1)].some((k) => taken.has(k))) continue;
        taken.add(key(c, r));
        nodes.push({ x: c * cell + 0.5, y: r * cell + 0.5, hub: rand() < 0.16, glow: 0, flash: 0 });
      }

      edges = [];
      const seen = new Set();
      nodes.forEach((node, i) => {
        const links = node.hub ? 3 : (rand() < 0.45 ? 2 : 1);
        nodes
          .map((other, j) => ({ j, d: Math.abs(other.x - node.x) + Math.abs(other.y - node.y) }))
          .filter((o) => o.j !== i)
          .sort((a, b) => a.d - b.d)
          .slice(0, links)
          .forEach(({ j }) => {
            const id = i < j ? `${i}-${j}` : `${j}-${i}`;
            if (seen.has(id)) return;
            seen.add(id);
            const other = nodes[j];
            const corner = rand() < 0.5 ? { x: other.x, y: node.y } : { x: node.x, y: other.y };
            const l1 = Math.abs(corner.x - node.x) + Math.abs(corner.y - node.y);
            const l2 = Math.abs(other.x - corner.x) + Math.abs(other.y - corner.y);
            edges.push({ a: i, b: j, p0: node, p1: corner, p2: other, l1, len: l1 + l2 });
          });
      });

      layer = document.createElement('canvas');
      layer.width = canvas.width;
      layer.height = canvas.height;
      const g = layer.getContext('2d');
      g.scale(dpr, dpr);
      g.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let c = 1; c < cols; c += 1) {
        for (let r = 1; r < rows; r += 1) g.fillRect(c * cell, r * cell, 1, 1);
      }
      g.strokeStyle = 'rgba(255, 255, 255, 0.085)';
      g.lineWidth = 1;
      g.beginPath();
      edges.forEach((edge) => {
        g.moveTo(edge.p0.x, edge.p0.y);
        g.lineTo(edge.p1.x, edge.p1.y);
        g.lineTo(edge.p2.x, edge.p2.y);
      });
      g.stroke();
      nodes.forEach((node) => {
        if (node.hub) {
          g.fillStyle = '#0a0a0b';
          g.fillRect(node.x - 4.5, node.y - 4.5, 9, 9);
          g.strokeStyle = `rgba(${ACCENT}, 0.6)`;
          g.strokeRect(node.x - 4.5, node.y - 4.5, 9, 9);
        } else {
          g.fillStyle = 'rgba(255, 255, 255, 0.3)';
          g.fillRect(node.x - 1.5, node.y - 1.5, 3, 3);
        }
      });

      packets = [];
      draw(0);
    }

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000) || 0;
      last = now;
      spawnIn -= dt;
      const cap = Math.min(16, Math.max(4, Math.round(edges.length / 4)));
      if (spawnIn <= 0 && packets.length < cap && edges.length) {
        const edge = edges[Math.floor(Math.random() * edges.length)];
        if (edge.len > 20) {
          packets.push({ edge, d: 0, dir: Math.random() < 0.5 ? 1 : -1, speed: 70 + Math.random() * 90, trail: 28 + Math.random() * 22 });
        }
        spawnIn = 0.18 + Math.random() * 0.45;
      }
      draw(dt);
      if (running) raf = requestAnimationFrame(frame);
    }

    const start = () => {
      if (running || reduceMotion.matches || !inView || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    build();

    let resizeTimer = 0;
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          build();
          if (!running) draw(0);
        }, 120);
      }).observe(canvas);
    }

    if (reduceMotion.matches) return;

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        if (inView) start();
        else stop();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    hero.addEventListener('pointermove', (event) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      pointer.x = -1e4;
      pointer.y = -1e4;
    });
    start();
  }

  /* Boot ---------------------------------------------------------------- */
  const run = (fn, ...args) => {
    try {
      return fn(...args);
    } catch (error) {
      console.error(`[portfolio] ${fn.name} failed`, error);
      return null;
    }
  };

  run(initScrollChrome);
  run(initNavigation);
  run(initMobileMenu);
  run(initReveal);
  run(initCounters);
  run(initDecrypt);
  run(initClock);
  run(initSpotlight);
  run(initCopy);
  const lightbox = run(initLightbox);
  run(initRegistry, lightbox);
  run(initTopology);

  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
