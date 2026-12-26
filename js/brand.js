// BREEZE Shared Navigation, Filters, WhatsApp + 6-Part Luxury Motion System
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

  // --- 2. Smooth Top Progress Loader Bar (all pages) ---
  const bar = document.createElement('div');
  bar.id = 'smooth-bar';
  document.body.appendChild(bar);
  requestAnimationFrame(() => {
    bar.style.width = '72%';
    setTimeout(() => {
      bar.style.width = '100%';
      document.body.classList.add('page-ready');
      setTimeout(() => { bar.style.opacity = '0'; }, 280);
    }, 180);
  });

  if (reduced) return;

  // --- 3. Interactive 3D Mouse Tilt Motion ---
  if (finePointer) {
    document.querySelectorAll('.luxe-card, .fan-card, .hero-overlay-card, .bq-card').forEach((card) => {
      card.classList.add('tilt-3d');
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        const max = card.classList.contains('bq-card') ? 6 : 8;
        card.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    // --- 5. Micro Interaction: subtle magnetic pull on primary buttons ---
    document.querySelectorAll('.btn-gold, .btn-outline, .bq-btn').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) * 0.14;
        const dy = (e.clientY - r.top - r.height / 2) * 0.14;
        btn.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      btn.addEventListener('pointerleave', () => {
        btn.style.transform = '';
      });
    });
  }

  // --- 4. Entrance Reveal on Scroll (staggered IntersectionObserver) ---
  const revealTargets = document.querySelectorAll('.luxe-card, .promo-banner, .section-head, .fan-card');
  revealTargets.forEach((el, idx) => {
    el.classList.add('reveal-init');
    el.style.transitionDelay = `${(idx % 4) * 70}ms`;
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

  // --- 6. Smooth GPU Scroll Parallax Effect ---
  const parallaxEls = document.querySelectorAll('.fan-row, .hero-overlay-card');
  let ticking = false;
  function applyParallax() {
    const sy = window.scrollY || 0;
    parallaxEls.forEach((el) => {
      if (el.classList.contains('hero-overlay-card')) {
        el.style.transform = `translateY(${Math.min(54, sy * 0.12).toFixed(1)}px)`;
      } else if (el.classList.contains('fan-row')) {
        const rect = el.getBoundingClientRect();
        const shift = ((rect.top - innerHeight * 0.5) * 0.045);
        el.style.transform = `translateY(${Math.max(-36, Math.min(36, shift)).toFixed(1)}px)`;
      }
    });
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(applyParallax);
    }
  }, { passive: true });
})();
