// BREEZE Shared Navigation, Filters, WhatsApp + Optimized GPU Motion System
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  // --- Mobile Navigation Toggle ---
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // --- Filter Chips on Products Pages ---
  document.querySelectorAll('[data-filter-group]').forEach((bar) => {
    const targetId = bar.getAttribute('data-filter-group');
    const grid = document.getElementById(targetId);
    if (!grid) return;
    const cards = [...grid.querySelectorAll('[data-cat]')];
    bar.querySelectorAll('[data-cat-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.getAttribute('data-cat-btn');
        bar.querySelectorAll('[data-cat-btn]').forEach((b) => b.classList.toggle('active', b === btn));
        cards.forEach((c) => {
          c.hidden = cat !== 'all' && c.getAttribute('data-cat') !== cat;
        });
      });
    });
  });

  // --- WhatsApp Direct Enquiry Buttons ---
  document.querySelectorAll('[data-wa]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const num = btn.getAttribute('data-wa');
      const msg = btn.getAttribute('data-wa-msg') || 'Hello BREEZE, I would like to enquire about product availability.';
      if (num) {
        e.preventDefault();
        window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
      }
    });
  });

  // --- Lightweight Top Navigation Progress Bar ---
  const bar = document.createElement('div');
  bar.id = 'smooth-bar';
  document.body.appendChild(bar);
  requestAnimationFrame(() => {
    bar.style.width = '78%';
    setTimeout(() => {
      bar.style.width = '100%';
      document.body.classList.add('page-ready');
      setTimeout(() => { bar.style.opacity = '0'; }, 240);
    }, 120);
  });

  if (reduced) return;

  // --- rAF-Throttled 3D Mouse Tilt (cached rect prevents layout thrashing!) ---
  if (finePointer) {
    document.querySelectorAll('.luxe-card, .fan-card, .hero-overlay-card, .bq-card').forEach((card) => {
      card.classList.add('tilt-3d');
      let rect = null;
      let rafId = 0;
      let lastE = null;
      const max = card.classList.contains('bq-card') ? 6 : 8;

      card.addEventListener('pointerenter', () => {
        rect = card.getBoundingClientRect();
      }, { passive: true });

      card.addEventListener('pointermove', (e) => {
        lastE = e;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!rect || !lastE) return;
          const px = (lastE.clientX - rect.left) / rect.width - 0.5;
          const py = (lastE.clientY - rect.top) / rect.height - 0.5;
          card.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateY(-4px)`;
        });
      }, { passive: true });

      card.addEventListener('pointerleave', () => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        rect = null;
        card.style.transform = '';
      }, { passive: true });
    });

    // --- rAF-Throttled Magnetic Button Pull (cached rect) ---
    document.querySelectorAll('.btn-gold, .btn-outline, .bq-btn').forEach((btn) => {
      let rect = null;
      let rafId = 0;
      let lastE = null;
      btn.addEventListener('pointerenter', () => { rect = btn.getBoundingClientRect(); }, { passive: true });
      btn.addEventListener('pointermove', (e) => {
        lastE = e;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!rect || !lastE) return;
          const dx = (lastE.clientX - rect.left - rect.width / 2) * 0.14;
          const dy = (lastE.clientY - rect.top - rect.height / 2) * 0.14;
          btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        });
      }, { passive: true });
      btn.addEventListener('pointerleave', () => {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
        rect = null;
        btn.style.transform = '';
      }, { passive: true });
    });
  }

  // --- Entrance Reveal on Scroll (staggered IntersectionObserver) ---
  const revealTargets = document.querySelectorAll('.luxe-card, .promo-banner, .section-head, .fan-card');
  revealTargets.forEach((el, idx) => {
    el.classList.add('reveal-init');
    el.style.transitionDelay = `${(idx % 4) * 60}ms`;
  });
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
  );
  revealTargets.forEach((el) => io.observe(el));

  // --- Scroll Parallax ONLY on non-tilting fan-row (reads batched before writes — zero forced reflow!) ---
  const fanRows = [...document.querySelectorAll('.fan-row')];
  if (fanRows.length) {
    let ticking = false;
    function applyParallax() {
      const vh = innerHeight * 0.5;
      const shifts = fanRows.map((el) => {
        const shift = (el.getBoundingClientRect().top - vh) * 0.04;
        return Math.max(-32, Math.min(32, shift)).toFixed(1);
      });
      fanRows.forEach((el, i) => {
        el.style.transform = `translate3d(0, ${shifts[i]}px, 0)`;
      });
      ticking = false;
    }
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(applyParallax);
      }
    }, { passive: true });
  }
})();
