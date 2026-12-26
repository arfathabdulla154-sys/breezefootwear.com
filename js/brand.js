// Shared navigation, golden preloader, category filters, and WhatsApp enquiry helper
(function () {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  // Filter chips on Products pages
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

  // WhatsApp direct enquiry buttons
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
})();
