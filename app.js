/* BREEZE — Interactive 3D Flowers, Carousels, Exploded Anatomy & 128-Product WhatsApp Store */

const PETAL_PALETTES = {
  rose: ["#C81E2B", "#E63B4D", "#FF8FA3", "#8E1128"],
  peony: ["#F7B2C4", "#FCE4EC", "#E88AA3", "#D9A441"],
  sunflower: ["#F5C52C", "#FFD966", "#D9A441", "#FFF1B8"],
  lavender: ["#8F73D4", "#B8A5EB", "#5B3FA6", "#E5DDFC"],
  leaf: ["#3F7847", "#6AA86D", "#234C2A", "#A6D4A8"],
  lily: ["#FFFDF9", "#F3DEC1", "#D9A441", "#E7D5BC"]
};

let petalParticles = [];
let activePetalTheme = "rose";
const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = () => window.innerWidth < 768;

/* === 1. PEACHWEB-STYLE 3-DEPTH-PLANE FALLING & THROWN FLOWERS ENGINE === */
function initPetalCanvas() {
  if (prefersReduced) return;
  const canvas = document.getElementById("petal-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener("resize", resize);

  const spawnAmbient = () => {
    const cap = isMobile() ? 22 : 52;
    if (petalParticles.length < cap) {
      const depth = Math.random(); // 0=back, 0.5=mid, 1=front
      const colors = PETAL_PALETTES[activePetalTheme] || PETAL_PALETTES.rose;
      petalParticles.push({
        x: Math.random() * canvas.width,
        y: -25 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 0.7,
        vy: 0.7 + depth * 1.35 + Math.random() * 0.5,
        size: 5 + depth * 9 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.04,
        sway: Math.random() * Math.PI * 2,
        depth,
        alpha: 0.28 + depth * 0.45,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: activePetalTheme === "leaf" ? "leaf" : "petal"
      });
    }
  };

  for (let i = 0; i < (isMobile() ? 14 : 32); i++) {
    spawnAmbient();
    if (petalParticles[i]) petalParticles[i].y = Math.random() * canvas.height;
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (Math.random() < 0.25) spawnAmbient();

    for (let i = petalParticles.length - 1; i >= 0; i--) {
      const p = petalParticles[i];
      p.sway += 0.025;
      p.x += p.vx + Math.sin(p.sway) * (0.45 + p.depth * 0.5);
      p.y += p.vy;
      p.rot += p.vr;
      if (p.burst) {
        p.vx *= 0.965;
        p.vy = p.vy * 0.97 + 0.045;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + Math.abs(Math.cos(p.sway)) * 0.45);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.shape === "leaf") {
        ctx.moveTo(0, -p.size);
        ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size);
        ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size);
      } else {
        ctx.ellipse(0, 0, p.size * 0.62, p.size, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();

      if (p.y > canvas.height + 60 || p.x < -80 || p.x > canvas.width + 80) {
        petalParticles.splice(i, 1);
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function throwPetals(theme = "rose", ox = window.innerWidth / 2, oy = window.innerHeight / 2, count = 26) {
  if (prefersReduced) return;
  activePetalTheme = theme;
  const colors = PETAL_PALETTES[theme] || PETAL_PALETTES.rose;
  const n = isMobile() ? Math.min(12, count) : count;
  for (let i = 0; i < n; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 2.6 + Math.random() * 5.8;
    petalParticles.push({
      x: ox,
      y: oy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.8,
      size: 6 + Math.random() * 11,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.12,
      sway: Math.random() * 6,
      depth: 0.4 + Math.random() * 0.6,
      alpha: 0.88,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: theme === "leaf" ? "leaf" : "petal",
      burst: true
    });
  }
}

/* === 2. BLOOMING INTRO GATE === */
function initIntroGate() {
  const gate = document.getElementById("intro-gate");
  const emblem = document.getElementById("bloom-emblem");
  if (!gate || !emblem) return;

  let html = "";
  for (let i = 0; i < 12; i++) {
    html += `<span class="bloom-petal" style="--r:${i * 30}deg;animation-delay:${i * 0.04}s;"></span>`;
  }
  html += `<div class="bloom-core"><div class="wordmark-lg">BREEZE</div><small>Craft House · Footwear</small></div>`;
  emblem.innerHTML = html;

  const dismiss = () => {
    if (gate.classList.contains("hidden")) return;
    throwPetals("rose", window.innerWidth / 2, window.innerHeight / 2, 34);
    throwPetals("sunflower", window.innerWidth / 2, window.innerHeight / 2, 20);
    gate.classList.add("hidden");
  };
  emblem.addEventListener("click", dismiss);
  document.getElementById("intro-skip").addEventListener("click", dismiss);
  setTimeout(dismiss, 1850);
}

/* === 3. MULTI-PAGE HASH ROUTER === */
const ROUTES = ["home", "craft-house", "footwear", "anatomy", "contact"];

function navigate(route) {
  if (!ROUTES.includes(route)) route = "home";
  window.location.hash = route;
  showRoute(route);
}

function showRoute(route) {
  if (!ROUTES.includes(route)) route = "home";
  document.querySelectorAll(".page-view").forEach(v => v.classList.remove("active"));
  const target = document.getElementById(`page-${route}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".nav-links a").forEach(a => {
    a.classList.toggle("active", a.dataset.route === route);
  });
  document.getElementById("nav-links").classList.remove("open");
  document.getElementById("dock-panel").classList.remove("open");

  if (route === "craft-house") {
    activePetalTheme = CRAFT_CHAPTERS[craftIdx].petalTheme;
    throwPetals(activePetalTheme, window.innerWidth * 0.65, 320, 24);
  } else if (route === "footwear") {
    activePetalTheme = FOOTWEAR_CHAPTERS[footIdx].petalTheme;
    throwPetals(activePetalTheme, window.innerWidth * 0.65, 320, 24);
  } else if (route === "anatomy") {
    activePetalTheme = "sunflower";
    updateAnatomyScroll();
  } else {
    activePetalTheme = "rose";
  }
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", () => {
  const r = window.location.hash.replace("#", "") || "home";
  showRoute(r);
});

/* === 4. BLOOM & SIP-THEORY COLOR-SHIFTING CAROUSELS === */
let craftIdx = 0;
let footIdx = 0;

function renderCarousel(kind) {
  const isCraft = kind === "craft";
  const list = isCraft ? CRAFT_CHAPTERS : FOOTWEAR_CHAPTERS;
  const idx = isCraft ? craftIdx : footIdx;
  const ch = list[idx];
  const container = document.getElementById(isCraft ? "craft-carousel" : "footwear-carousel");
  if (!container) return;

  container.style.background = ch.bg;
  container.style.color = ch.ink;
  activePetalTheme = ch.petalTheme;

  const thumbs = list.map((item, i) => `
    <button class="thumb-pill ${i === idx ? "active" : ""}" onclick="setSlide('${kind}', ${i})" title="${item.kicker}">
      <img src="${item.thumb}" alt="${item.kicker}" />
    </button>
  `).join("");

  container.innerHTML = `
    <div class="chapter-watermark">${ch.watermark}</div>
    <div class="chapter-copy">
      <span class="chapter-kicker" style="color:${ch.ink};">${ch.num} — ${ch.kicker}</span>
      <h1 class="chapter-title">${ch.title} <em>${ch.accent}</em></h1>
      <p class="chapter-desc" style="color:${ch.muted};">${ch.desc}</p>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">
        <button class="btn-primary" onclick="jumpToCatalog('${kind}', '${ch.filter}')">Shop This Chapter →</button>
        <a class="btn-wa" href="${isCraft ? 'https://wa.me/916282618280' : 'https://wa.me/918086790086'}" target="_blank" rel="noopener">Order on WhatsApp</a>
      </div>
    </div>
    <div class="chapter-visual">
      <div class="chapter-hero-frame" onclick="openProductById('${ch.heroImg.split('/').pop().replace('.jpg', '')}')">
        <img src="${ch.heroImg}" alt="${ch.kicker}" />
      </div>
    </div>
    <div class="carousel-controls">
      <div class="carousel-counter">
        <span>${ch.num}</span><span class="muted">/ 0${list.length}</span>
        <button class="nav-circle" onclick="stepSlide('${kind}', -1)" aria-label="Previous">‹</button>
        <button class="nav-circle" onclick="stepSlide('${kind}', 1)" aria-label="Next">›</button>
      </div>
      <div class="thumb-switcher">${thumbs}</div>
    </div>
  `;
}

function setSlide(kind, i) {
  if (kind === "craft") craftIdx = i;
  else footIdx = i;
  const ch = (kind === "craft" ? CRAFT_CHAPTERS : FOOTWEAR_CHAPTERS)[i];
  renderCarousel(kind);
  throwPetals(ch.petalTheme, window.innerWidth * 0.7, window.innerHeight * 0.45, 28);
}

function stepSlide(kind, delta) {
  const list = kind === "craft" ? CRAFT_CHAPTERS : FOOTWEAR_CHAPTERS;
  const cur = kind === "craft" ? craftIdx : footIdx;
  setSlide(kind, (cur + delta + list.length) % list.length);
}

function jumpToCatalog(kind, filter) {
  if (kind === "craft") {
    craftFilter = filter;
    renderCraftFilters();
    renderCraftGrid();
    document.getElementById("craft-catalog-anchor").scrollIntoView({ behavior: "smooth" });
  } else {
    selectFootwearFilter(filter);
    document.getElementById("footwear-catalog-anchor").scrollIntoView({ behavior: "smooth" });
  }
}

function renderCraftFanned() {
  const row = document.getElementById("craft-fanned");
  if (!row) return;
  row.innerHTML = CRAFT_CHAPTERS.map((c, i) => `
    <div class="fanned-card" onclick="setSlide('craft', ${i}); document.getElementById('craft-carousel').scrollIntoView({behavior:'smooth'});">
      <img src="${c.thumb}" alt="${c.kicker}" />
      <span>${c.kicker}</span>
    </div>
  `).join("");
}

/* === 5. CRAFT HOUSE 1-BY-1 PRODUCT CATALOG (62 ITEMS) === */
const CRAFT_CATS = ["All", "Florals & Greenery", "Gift Boxes & Bags", "Hampers & Baskets", "Stationery & Craft", "Bottles & Gifts"];
let craftFilter = "All";

function renderCraftFilters() {
  const el = document.getElementById("craft-filters");
  if (!el) return;
  el.innerHTML = CRAFT_CATS.map(c => `
    <button class="filter-btn ${craftFilter === c ? 'active' : ''}" onclick="setCraftFilter('${c}')">${c}</button>
  `).join("");
}

function setCraftFilter(c) {
  craftFilter = c;
  renderCraftFilters();
  renderCraftGrid();
}

function productCardHTML(p) {
  const wa = buildOrderWhatsApp(p);
  return `
    <article class="product-card">
      <div class="product-img-wrap" onclick="openProductModal('${p.id}')">
        <img loading="lazy" src="${p.img}" alt="${p.name}" />
        <span class="sku-badge">${p.sku}</span>
        <span class="cat-badge">${p.sub || p.category}</span>
      </div>
      <div class="product-body">
        <div class="product-name" onclick="openProductModal('${p.id}')">${p.name}</div>
        <div class="product-meta">
          <span>${p.tags.slice(0, 2).join(" · ")}</span>
          <strong style="color:var(--crimson);">Ask Price</strong>
        </div>
        <div class="product-actions">
          <a class="card-wa-btn" href="${wa}" target="_blank" rel="noopener">✆ Order on WhatsApp</a>
          <button class="card-view-btn" onclick="openProductModal('${p.id}')">View</button>
        </div>
      </div>
    </article>
  `;
}

function renderCraftGrid() {
  const el = document.getElementById("craft-grid");
  if (!el) return;
  const q = (document.getElementById("craft-search")?.value || "").trim().toLowerCase();
  const filtered = CRAFT_PRODUCTS.filter(p => {
    const matchCat = craftFilter === "All" || p.category === craftFilter;
    const matchQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.tags.some(t => t.toLowerCase().includes(q));
    return matchCat && matchQ;
  });
  el.innerHTML = filtered.length ? filtered.map(productCardHTML).join("") : `<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:40px;">No Craft House items match your search.</p>`;
}

/* === 6. FOOTWEAR & FANCY 3-SECTION STANDARD CATALOG (WOMEN 38 · GENTS 17 · KIDS 11) === */
const FW_CATS = ["All", "Women", "Gents", "Kids"];
let fwFilter = "All";

function renderFootwearFilters() {
  const el = document.getElementById("footwear-filters");
  if (!el) return;
  el.innerHTML = FW_CATS.map(c => {
    const cls = fwFilter === c ? `active ${c.toLowerCase()}` : "";
    const count = c === "All" ? FOOTWEAR_PRODUCTS.length : FOOTWEAR_PRODUCTS.filter(p => p.category === c).length;
    return `<button class="filter-btn ${cls}" onclick="selectFootwearFilter('${c}')">${c} (${count})</button>`;
  }).join("");
  document.querySelectorAll("#footwear-tiers .tier-card").forEach(card => {
    card.classList.toggle("active", card.dataset.tier === fwFilter);
  });
}

function selectFootwearFilter(c) {
  fwFilter = c;
  renderFootwearFilters();
  renderFootwearSections();
}

function renderFootwearSections() {
  const container = document.getElementById("footwear-sections-container");
  if (!container) return;
  const q = (document.getElementById("footwear-search")?.value || "").trim().toLowerCase();
  const order = fwFilter === "All" ? ["Women", "Gents", "Kids"] : [fwFilter];
  const titles = {
    Women: { title: "Women's Collection", sub: "Heels · Wedges · Ballerinas · Loafers · Slides · Sandals" },
    Gents: { title: "Gents' Collection", sub: "Chelsea Boots · Dress Loafers · Oxfords · Sneakers · Clogs" },
    Kids: { title: "Kids' Collection", sub: "Glitter Mary Janes · Fur Winter Boots · Party Sandals" }
  };

  let html = "";
  let totalMatches = 0;
  order.forEach(cat => {
    const items = FOOTWEAR_PRODUCTS.filter(p => {
      const okCat = p.category === cat;
      const okQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.sub || "").toLowerCase().includes(q) || p.tags.some(t => t.toLowerCase().includes(q));
      return okCat && okQ;
    });
    if (!items.length) return;
    totalMatches += items.length;
    html += `
      <div class="sub-section-heading">
        <h3>${titles[cat].title}</h3>
        <span>${items.length} Pairs · ${titles[cat].sub}</span>
      </div>
      <div class="products-grid">${items.map(productCardHTML).join("")}</div>
    `;
  });
  container.innerHTML = totalMatches ? html : `<p style="text-align:center;color:var(--muted);padding:40px;">No footwear pairs match your search.</p>`;
}

/* === 7. PRODUCT ORDER MODAL (1-BY-1 WHATSAPP CHECKOUT) === */
const ALL_PRODUCTS = [...CRAFT_PRODUCTS, ...FOOTWEAR_PRODUCTS];
let activeProduct = null;
let activeQty = 1;
let activeVariant = "";

function openProductById(id) {
  openProductModal(id);
}

function openProductModal(id) {
  const p = ALL_PRODUCTS.find(x => x.id === id);
  if (!p) return;
  activeProduct = p;
  activeQty = 1;
  document.getElementById("modal-img").src = p.img;
  document.getElementById("modal-img").alt = p.name;
  document.getElementById("modal-name").textContent = p.name;
  document.getElementById("modal-qty").textContent = "1";
  document.getElementById("modal-note").value = "";

  const isCraft = p.sector === "craft";
  document.getElementById("modal-badge").textContent = `${isCraft ? "Breeze Craft House" : "Breeze Footwear & Fancy"} · ${p.sku} · ${p.category}`;
  document.getElementById("modal-tags").innerHTML = p.tags.map(t => `<span class="filter-btn" style="font-size:10px;padding:5px 10px;">${t}</span>`).join("");

  const varArea = document.getElementById("modal-variant-area");
  if (!isCraft) {
    const sizes = p.category === "Kids" ? ["EU 24", "EU 26", "EU 28", "EU 30", "EU 32", "EU 34"] : (p.category === "Gents" ? ["IND 6", "IND 7", "IND 8", "IND 9", "IND 10"] : ["IND 4", "IND 5", "IND 6", "IND 7", "IND 8"]);
    activeVariant = sizes[1];
    varArea.innerHTML = `<label>Select Size</label><div class="size-row">${sizes.map(s => `<button class="size-chip ${s === activeVariant ? 'active' : ''}" onclick="pickVariant(this, '${s}')">${s}</button>`).join("")}</div>`;
  } else {
    const wraps = ["Standard", "Gift Wrapped + Ribbon", "Custom Hamper Add-On"];
    activeVariant = wraps[0];
    varArea.innerHTML = `<label>Packing Preference</label><div class="size-row">${wraps.map(w => `<button class="size-chip ${w === activeVariant ? 'active' : ''}" onclick="pickVariant(this, '${w}')">${w}</button>`).join("")}</div>`;
  }

  const sec = document.getElementById("modal-secondary-actions");
  if (isCraft) {
    sec.innerHTML = `
      <a class="icon-pill wa" style="color:var(--ink);border-color:rgba(31,175,90,0.5);" id="modal-wa-alt" href="${buildOrderWhatsApp(p, { useSecondary: true })}" target="_blank" rel="noopener">Alt WA: +91 7034360086</a>
      <a class="icon-pill ig" style="color:var(--ink);border-color:rgba(200,30,43,0.45);" href="${BREEZE_CONFIG.craft.instagramUrl}" target="_blank" rel="noopener">◎ @crafthousein.ksd</a>
    `;
  } else {
    sec.innerHTML = `
      <a class="icon-pill ig" style="color:var(--ink);border-color:rgba(200,30,43,0.45);" href="${BREEZE_CONFIG.footwear.instagramUrl}" target="_blank" rel="noopener">◎ @breeze.vlogss</a>
      <a class="icon-pill" style="color:var(--ink);border-color:rgba(28,19,14,0.2);" href="mailto:${BREEZE_CONFIG.footwear.email}">📩 Email Inquiry</a>
    `;
  }

  refreshModalWa();
  document.getElementById("product-modal").classList.add("open");
}

function pickVariant(btn, v) {
  activeVariant = v;
  btn.parentElement.querySelectorAll(".size-chip").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  refreshModalWa();
}

function changeQty(d) {
  activeQty = Math.max(1, activeQty + d);
  document.getElementById("modal-qty").textContent = String(activeQty);
  refreshModalWa();
}

function refreshModalWa() {
  if (!activeProduct) return;
  const note = document.getElementById("modal-note").value.trim();
  document.getElementById("modal-wa-btn").href = buildOrderWhatsApp(activeProduct, { qty: activeQty, variant: activeVariant, note });
  const alt = document.getElementById("modal-wa-alt");
  if (alt) alt.href = buildOrderWhatsApp(activeProduct, { qty: activeQty, variant: activeVariant, note, useSecondary: true });
}

function closeModal() {
  document.getElementById("product-modal").classList.remove("open");
}

/* === 8. 3D SCROLL-ZOOMING EXPLODED ANATOMY (VIDEO 4 INSPIRED) === */
let anatomyMode = "shoe";
const ANATOMY_DATA = {
  shoe: {
    wa: "https://wa.me/918086790086?text=Hi%20Breeze%20Footwear%20%26%20Fancy!%20I%20loved%20the%203D%20showcase%20and%20want%20to%20order.",
    layers: [
      { img: "assets/footwear/fw-g14.jpg", label: "01 · Gents' Brogue Chelsea Boot", tx: -180, ty: -60, tz: -60, rot: -10 },
      { img: "assets/footwear/fw-w27.jpg", label: "02 · Champagne Braided Wedge", tx: 190, ty: -55, tz: -40, rot: 10 },
      { img: "assets/footwear/fw-k07.jpg", label: "03 · Kids' Fur-Trim Boot", tx: -170, ty: 120, tz: 20, rot: -6 },
      { img: "assets/footwear/fw-w29.jpg", label: "04 · Hero Maroon Velvet Flat", tx: 0, ty: 0, tz: 90, rot: 0 }
    ]
  },
  hamper: {
    wa: "https://wa.me/916282618280?text=Hi%20Breeze%20Craft%20House!%20I%20want%20to%20build%20a%20custom%20gift%20hamper.",
    layers: [
      { img: "assets/craft/ch-003.jpg", label: "01 · Hard-Shell Vanity Gift Case", tx: -185, ty: -65, tz: -60, rot: -10 },
      { img: "assets/craft/ch-056.jpg", label: "02 · Satin Ribbon Spools", tx: 185, ty: -60, tz: -40, rot: 10 },
      { img: "assets/craft/ch-028.jpg", label: "03 · Feather Quill Keepsake Pen", tx: -165, ty: 118, tz: 25, rot: -6 },
      { img: "assets/craft/ch-019.jpg", label: "04 · Hero Red Rose Bouquet", tx: 0, ty: 0, tz: 90, rot: 0 }
    ]
  }
};

function setAnatomyMode(mode) {
  anatomyMode = mode;
  document.getElementById("anat-btn-shoe").className = mode === "shoe" ? "btn-gold" : "btn-outline-light";
  document.getElementById("anat-btn-hamper").className = mode === "hamper" ? "btn-gold" : "btn-outline-light";
  document.getElementById("anatomy-wa-cta").href = ANATOMY_DATA[mode].wa;
  renderAnatomyLayers();
  updateAnatomyScroll();
  throwPetals(mode === "hamper" ? "rose" : "sunflower", window.innerWidth / 2, window.innerHeight * 0.45, 22);
}

function renderAnatomyLayers() {
  const core = document.getElementById("anatomy-core");
  if (!core) return;
  core.innerHTML = ANATOMY_DATA[anatomyMode].layers.map((l, i) => `
    <div class="exploded-layer" data-i="${i}">
      <img src="${l.img}" alt="${l.label}" />
      <span class="exploded-label">${l.label}</span>
    </div>
  `).join("");
}

function updateAnatomyScroll() {
  const stage = document.getElementById("anatomy-stage");
  if (!stage || !document.getElementById("page-anatomy").classList.contains("active")) return;
  const rect = stage.getBoundingClientRect();
  const maxScroll = Math.max(1, stage.offsetHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, -rect.top / maxScroll));
  document.getElementById("anatomy-progress").style.width = `${progress * 100}%`;

  // Smooth boom outward (0 → 0.55) then reassemble zoomed in (0.55 → 1)
  const spread = progress < 0.55 ? (progress / 0.55) : (1 - (progress - 0.55) / 0.45);
  const scaleFactor = isMobile() ? 0.48 : (window.innerWidth < 1380 ? 0.68 : 0.88);
  const zoom = 1 + spread * 0.14;
  document.querySelectorAll("#anatomy-core .exploded-layer").forEach((el, i) => {
    const l = ANATOMY_DATA[anatomyMode].layers[i];
    el.style.transform = `translate3d(${l.tx * spread * scaleFactor}px, ${l.ty * spread * scaleFactor}px, ${l.tz * spread}px) rotate(${l.rot * spread}deg) scale(${i === 3 ? zoom : 0.72 + (1 - spread) * 0.24})`;
    el.style.zIndex = i === 3 ? 5 : i + 1;
  });
}

window.addEventListener("scroll", updateAnatomyScroll, { passive: true });

/* === 9. FLOATING DUAL WHATSAPP / INSTAGRAM DOCK === */
function toggleDock(kind) {
  const panel = document.getElementById("dock-panel");
  if (panel.dataset.kind === kind && panel.classList.contains("open")) {
    panel.classList.remove("open");
    return;
  }
  panel.dataset.kind = kind;
  if (kind === "wa") {
    panel.innerHTML = `
      <a class="dock-link" href="https://wa.me/916282618280?text=Hi%20Breeze%20Craft%20House!%20I%20want%20to%20order." target="_blank" rel="noopener">🎀 Craft House · +91 6282 618 280</a>
      <a class="dock-link" href="https://wa.me/917034360086?text=Hi%20Breeze%20Craft%20House!" target="_blank" rel="noopener">📞 Craft House Alt · +91 7034360086</a>
      <a class="dock-link" href="https://wa.me/918086790086?text=Hi%20Breeze%20Footwear%20%26%20Fancy!%20I%20want%20to%20order." target="_blank" rel="noopener">👠 Footwear &amp; Fancy · 8086790086</a>
    `;
  } else {
    panel.innerHTML = `
      <a class="dock-link" href="${BREEZE_CONFIG.craft.instagramUrl}" target="_blank" rel="noopener">🎀 @crafthousein.ksd</a>
      <a class="dock-link" href="${BREEZE_CONFIG.footwear.instagramUrl}" target="_blank" rel="noopener">👠 @breeze.vlogss</a>
    `;
  }
  panel.classList.add("open");
}

/* === 10. KEYBOARD NAV & BOOT === */
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
  if (document.getElementById("page-craft-house").classList.contains("active") && document.activeElement.tagName !== "INPUT") {
    if (e.key === "ArrowRight") stepSlide("craft", 1);
    if (e.key === "ArrowLeft") stepSlide("craft", -1);
  }
  if (document.getElementById("page-footwear").classList.contains("active") && document.activeElement.tagName !== "INPUT") {
    if (e.key === "ArrowRight") stepSlide("footwear", 1);
    if (e.key === "ArrowLeft") stepSlide("footwear", -1);
  }
});

document.addEventListener("DOMContentLoaded", () => {
  initPetalCanvas();
  initIntroGate();
  renderCarousel("craft");
  renderCarousel("footwear");
  renderCraftFanned();
  renderCraftFilters();
  renderCraftGrid();
  renderFootwearFilters();
  renderFootwearSections();
  renderAnatomyLayers();

  document.getElementById("craft-search")?.addEventListener("input", renderCraftGrid);
  document.getElementById("footwear-search")?.addEventListener("input", renderFootwearSections);

  const initialRoute = window.location.hash.replace("#", "") || "home";
  showRoute(initialRoute);
});
