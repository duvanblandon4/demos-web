/* Rotulaciones Correcaminos — interacciones y animaciones (sin dependencias) */
(function () {
  "use strict";

  var WHATSAPP = "584127984244";
  var REOPEN_DATE = new Date(2027, 0, 11); // vuelven al taller el 11 de enero de 2027
  var CATEGORY_LABELS = {
    vehiculos: "Vehículos",
    letreros: "Letreros",
    vinilos: "Vinilos",
    fachadas: "Fachadas",
    otros: "Otros"
  };

  var media = window.CC_MEDIA || { gallery: [], videos: { hero: null, items: [] } };
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  document.body.classList.add("is-loading");
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Loader ---------- */
  (function loader() {
    var bar = $(".loader__bar span");
    var done = false;
    var progress = 0;
    var tick = setInterval(function () {
      progress = Math.min(progress + Math.random() * 18, 92);
      bar.style.width = progress + "%";
    }, 120);
    function finish() {
      if (done) return;
      done = true;
      clearInterval(tick);
      bar.style.width = "100%";
      setTimeout(function () {
        $(".loader").classList.add("is-done");
        document.body.classList.remove("is-loading");
        document.body.classList.add("is-ready");
      }, reduceMotion ? 0 : 450);
    }
    window.addEventListener("load", finish);
    setTimeout(finish, 3000); // por si alguna fuente o video tarda demasiado
  })();

  /* ---------- Tema oscuro / claro ---------- */
  (function theme() {
    var root = document.documentElement;
    var btn = $("#themeToggle");
    var meta = $("meta[name='theme-color']");
    function label() {
      var dark = root.getAttribute("data-theme") !== "light";
      btn.setAttribute("aria-label", dark ? "Cambiar a tema claro" : "Cambiar a tema oscuro");
      meta.setAttribute("content", dark ? "#0b0b10" : "#f7f5f0");
    }
    function apply(next) {
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("cc-theme", next); } catch (e) { /* almacenamiento bloqueado */ }
      label();
    }
    label();
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      if (!document.startViewTransition || reduceMotion) { apply(next); return; }
      // La tinta nueva se extiende en círculo desde el botón
      var r = btn.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      root.style.setProperty("--vt-x", x + "px");
      root.style.setProperty("--vt-y", y + "px");
      root.style.setProperty("--vt-r", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px");
      document.startViewTransition(function () { apply(next); });
    });
  })();

  /* ---------- Aviso de vacaciones (solo antes de la fecha de regreso) ---------- */
  (function notice() {
    var el = $("#notice");
    if (new Date() >= REOPEN_DATE) return;
    try { if (sessionStorage.getItem("cc-notice") === "off") return; } catch (e) { /* almacenamiento bloqueado */ }
    el.hidden = false;
    $(".notice__close", el).addEventListener("click", function () {
      el.hidden = true;
      try { sessionStorage.setItem("cc-notice", "off"); } catch (e) { /* almacenamiento bloqueado */ }
    });
  })();

  /* ---------- Navegación ---------- */
  (function nav() {
    var navEl = $("#nav");
    var burger = $("#burger");
    var links = $("#navLinks");
    var lastY = window.scrollY;

    function setMenu(open) {
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      links.classList.toggle("is-open", open);
      navEl.classList.toggle("is-open", open);
    }
    burger.addEventListener("click", function () { setMenu(burger.getAttribute("aria-expanded") !== "true"); });
    $$("a", links).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      navEl.classList.toggle("is-solid", y > 40);
      navEl.classList.toggle("is-hidden", y > lastY && y > 600 && !links.classList.contains("is-open"));
      lastY = y;
    }, { passive: true });

    // Resaltar la sección visible
    var map = {};
    $$("a[href^='#']", links).forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var a = map[en.target.id];
        if (a && en.isIntersecting) {
          $$("a", links).forEach(function (x) { x.classList.remove("is-current"); });
          a.classList.add("is-current");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  })();

  /* ---------- Video del hero ---------- */
  (function heroVideo() {
    var v = $("#heroVideo");
    var hero = media.videos && media.videos.hero;
    if (!hero || !hero.src) { v.remove(); return; }
    if (hero.poster) v.poster = hero.poster;
    if (reduceMotion) { v.removeAttribute("autoplay"); v.preload = "none"; }
    v.src = hero.src;
    if (!reduceMotion) {
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* el navegador bloqueó la reproducción: queda el poster */ });
    }
    // Parallax suave del video al bajar
    if (!reduceMotion) {
      window.addEventListener("scroll", function () {
        var y = Math.min(window.scrollY, window.innerHeight);
        v.style.transform = "scale(1.08) translateY(" + (y * 0.18) + "px)";
      }, { passive: true });
    }
  })();

  /* ---------- Semitono interactivo del hero (canvas) ---------- */
  (function heroDots() {
    var canvas = $("#heroDots");
    if (reduceMotion || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, gap = 22;
    var mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    var colors = ["#00b4f0", "#ff1f8e", "#ffd400"];
    var visible = true;

    function resize() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener("resize", resize);
    var hero = canvas.parentElement.parentElement;
    hero.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - r.left; mouse.ty = e.clientY - r.top;
    });
    hero.addEventListener("pointerleave", function () { mouse.tx = -9999; mouse.ty = -9999; });
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas);

    var t = 0;
    function frame() {
      requestAnimationFrame(frame);
      if (!visible) return;
      t += 0.012;
      mouse.x += (mouse.tx - mouse.x) * 0.12;
      mouse.y += (mouse.ty - mouse.y) * 0.12;
      ctx.clearRect(0, 0, W, H);
      var radius = Math.max(W, H) * 0.22;
      for (var y = gap / 2; y < H; y += gap) {
        for (var x = gap / 2; x < W; x += gap) {
          var dx = x - mouse.x, dy = y - mouse.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          var wave = (Math.sin(x * 0.012 + t) + Math.cos(y * 0.015 - t)) * 0.5;
          var near = d < radius ? 1 - d / radius : 0;
          var r = 0.6 + Math.max(0, wave) * 0.9 + near * 5;
          if (r < 0.8) continue;
          ctx.globalAlpha = 0.18 + near * 0.6;
          ctx.fillStyle = near > 0.05 ? colors[(Math.floor(x / gap) + Math.floor(y / gap)) % 3] : "#f4f1ea";
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 6.2832);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    frame();
  })();

  /* ---------- Marquee: duplica el contenido para un bucle continuo ---------- */
  $$(".marquee").forEach(function (m) {
    var track = $(".marquee__track", m);
    var copy = track.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    m.appendChild(copy);
    var dur = (track.scrollWidth / (parseFloat(m.dataset.speed) || 40)) + "s";
    $$(".marquee__track", m).forEach(function (t) { t.style.setProperty("--dur", dur); });
  });

  /* ---------- Manifiesto: palabra por palabra ---------- */
  (function splitWords() {
    $$(".split-words").forEach(function (el) {
      function wrap(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (child) {
          if (child.nodeType === 3) {
            var frag = document.createDocumentFragment();
            child.textContent.split(/(\s+)/).forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              var s = document.createElement("span");
              s.className = "w"; s.textContent = part;
              frag.appendChild(s);
            });
            child.parentNode.replaceChild(frag, child);
          } else if (child.nodeType === 1) {
            wrap(child);
          }
        });
      }
      wrap(el);
      var words = $$(".w", el);
      if (reduceMotion) return;
      function update() {
        var r = el.getBoundingClientRect();
        var vh = window.innerHeight;
        var p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
        var lit = Math.round(Math.max(0, Math.min(1, p)) * words.length);
        words.forEach(function (w, i) { w.classList.toggle("is-lit", i < lit); });
      }
      window.addEventListener("scroll", update, { passive: true });
      update();
    });
  })();

  /* ---------- Revelado al entrar en pantalla ---------- */
  var revealer = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add("is-in"); revealer.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  function observeReveal(scope) { $$(".reveal:not(.is-in)", scope).forEach(function (el) { revealer.observe(el); }); }
  observeReveal(document);

  /* ---------- Tarjetas con inclinación 3D y brillo ---------- */
  if (finePointer && !reduceMotion) {
    $$(".tilt").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        card.style.setProperty("--mx", px * 100 + "%");
        card.style.setProperty("--my", py * 100 + "%");
        card.style.transform = "rotateX(" + ((0.5 - py) * 8) + "deg) rotateY(" + ((px - 0.5) * 10) + "deg)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }

  /* ---------- Botones magnéticos ---------- */
  if (finePointer && !reduceMotion) {
    $$(".magnetic").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        var x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        b.style.transform = "translate(" + x * 0.18 + "px," + y * 0.28 + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- Cursor ---------- */
  (function cursor() {
    if (!finePointer || reduceMotion) return;
    var c = $(".cursor");
    var x = 0, y = 0, cx = 0, cy = 0;
    window.addEventListener("pointermove", function (e) { x = e.clientX; y = e.clientY; }, { passive: true });
    document.addEventListener("pointerover", function (e) {
      c.classList.toggle("is-hover", !!e.target.closest("a, button, label, .card, .ba__range, summary"));
    });
    (function loop() {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      c.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
      requestAnimationFrame(loop);
    })();
  })();

  /* ---------- Antes / después ---------- */
  (function beforeAfter() {
    var frame = $("#ba");
    var range = $(".ba__range", frame);
    function set(v) { frame.style.setProperty("--pos", v + "%"); }
    range.addEventListener("input", function () { set(range.value); });
    // Pequeña demostración cuando entra en pantalla, para que se entienda que se puede deslizar
    if (!reduceMotion) {
      var shown = false;
      new IntersectionObserver(function (en, obs) {
        if (!en[0].isIntersecting || shown) return;
        shown = true; obs.disconnect();
        var start = performance.now();
        (function anim(now) {
          var k = Math.min((now - start) / 1800, 1);
          var v = 50 + Math.sin(k * Math.PI * 2) * 28 * (1 - k);
          range.value = v; set(v);
          if (k < 1) requestAnimationFrame(anim);
        })(start);
      }, { threshold: 0.5 }).observe(frame);
    }
  })();

  /* ---------- Proceso: scroll horizontal fijado ---------- */
  (function process() {
    var section = $("#proceso");
    var track = $("#processTrack");
    var bar = $("#processBar");
    var mq = window.matchMedia("(max-width: 860px)");
    function update() {
      if (mq.matches) { track.style.transform = ""; return; }
      var r = section.getBoundingClientRect();
      var total = section.offsetHeight - window.innerHeight;
      var p = Math.max(0, Math.min(1, -r.top / total));
      // scrollWidth no incluye el padding derecho del carril en flex: se suma para que la última tarjeta respire
      var max = track.scrollWidth + parseFloat(getComputedStyle(track).paddingRight) - window.innerWidth;
      track.style.transform = "translate3d(" + (-p * Math.max(0, max)) + "px,0,0)";
      bar.style.width = p * 100 + "%";
    }
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  })();

  /* ---------- Reels del taller ---------- */
  (function reels() {
    var row = $("#reels");
    var items = (media.videos && media.videos.items) || [];
    if (!items.length) { row.closest("section").remove(); return; }
    var playIcon = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
    var pauseIcon = '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
    items.forEach(function (it) {
      var fig = document.createElement("figure");
      fig.className = "reel reveal";
      var v = document.createElement("video");
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", "");
      if (it.poster) v.poster = it.poster;
      v.src = it.src;
      v.setAttribute("aria-label", it.title || "Video del taller");
      var btn = document.createElement("button");
      btn.type = "button"; btn.className = "reel__btn"; btn.innerHTML = playIcon;
      btn.setAttribute("aria-label", "Reproducir video");
      var cap = document.createElement("figcaption");
      cap.textContent = it.title || "";
      fig.appendChild(v); fig.appendChild(btn); fig.appendChild(cap);
      row.appendChild(fig);

      var userPaused = false;
      function sync() {
        btn.innerHTML = v.paused ? playIcon : pauseIcon;
        btn.setAttribute("aria-label", v.paused ? "Reproducir video" : "Pausar video");
      }
      v.addEventListener("play", sync); v.addEventListener("pause", sync);
      btn.addEventListener("click", function () {
        if (v.paused) { userPaused = false; v.play().catch(function () {}); } else { userPaused = true; v.pause(); }
      });
      if (!reduceMotion) {
        new IntersectionObserver(function (en) {
          if (en[0].isIntersecting && !userPaused) v.play().catch(function () {});
          else v.pause();
        }, { threshold: 0.4 }).observe(fig);
      }
    });
    observeReveal(row);
  })();

  /* ---------- Portafolio con filtros y lightbox ---------- */
  (function portfolio() {
    var grid = $("#workGrid");
    var filters = $("#filters");
    var items = (media.gallery || []).filter(function (g) { return g && g.src; });
    if (!items.length) {
      grid.innerHTML = '<p class="work__empty">Pronto publicaremos aquí nuestros trabajos. Mientras tanto, míralos en Instagram.</p>';
      filters.remove();
      return;
    }

    // Filtros solo para las categorías que tienen fotos
    var counts = {};
    items.forEach(function (g) { var c = CATEGORY_LABELS[g.category] ? g.category : "otros"; g.category = c; counts[c] = (counts[c] || 0) + 1; });
    $("[data-filter='all']", filters).innerHTML = "Todo<sup>" + items.length + "</sup>";
    Object.keys(CATEGORY_LABELS).forEach(function (c) {
      if (!counts[c]) return;
      var b = document.createElement("button");
      b.type = "button"; b.dataset.filter = c; b.setAttribute("aria-pressed", "false");
      b.innerHTML = CATEGORY_LABELS[c] + "<sup>" + counts[c] + "</sup>";
      filters.appendChild(b);
    });

    var cards = items.map(function (g, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card reveal";
      btn.dataset.category = g.category;
      btn.style.setProperty("--d", (i % 3) * 0.08 + "s");
      btn.setAttribute("aria-label", "Ampliar: " + (g.title || "trabajo"));
      var pic = document.createElement("picture");
      if (g.src && /\.webp$/i.test(g.src)) {
        var s = document.createElement("source");
        s.type = "image/webp"; s.srcset = g.src;
        pic.appendChild(s);
      }
      var img = document.createElement("img");
      img.src = g.fallback || g.src;
      img.alt = g.title || "Trabajo de Rotulaciones Correcaminos";
      img.loading = "lazy"; img.decoding = "async";
      if (g.w && g.h) { img.width = g.w; img.height = g.h; }
      pic.appendChild(img);
      var meta = document.createElement("span");
      meta.className = "card__meta";
      meta.innerHTML = "<span></span><b></b>";
      meta.firstChild.textContent = CATEGORY_LABELS[g.category];
      meta.lastChild.textContent = g.title || "";
      btn.appendChild(pic); btn.appendChild(meta);
      btn.addEventListener("click", function () { openLb(i); });
      grid.appendChild(btn);
      return btn;
    });
    observeReveal(grid);

    filters.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      $$("button", filters).forEach(function (x) { x.classList.toggle("is-active", x === b); x.setAttribute("aria-pressed", String(x === b)); });
      var f = b.dataset.filter;
      cards.forEach(function (c) {
        var show = f === "all" || c.dataset.category === f;
        c.classList.toggle("is-hidden", !show);
        if (show) c.classList.add("is-in");
      });
    });

    // Lightbox
    var lb = $("#lightbox"), lbImg = $("#lbImg"), lbTitle = $("#lbTitle"), lbCap = $("#lbCaption");
    var current = 0, lastFocus = null;
    function visibleIdx() { return cards.map(function (c, i) { return c.classList.contains("is-hidden") ? -1 : i; }).filter(function (i) { return i >= 0; }); }
    function show(i) {
      current = i;
      var g = items[i];
      lbImg.src = g.fallback || g.src;
      lbImg.alt = g.title || "";
      lbTitle.textContent = g.title || "";
      lbCap.textContent = g.caption || "";
    }
    function openLb(i) {
      lastFocus = document.activeElement;
      show(i);
      lb.hidden = false;
      document.body.style.overflow = "hidden";
      $(".lightbox__close", lb).focus();
    }
    function closeLb() {
      lb.hidden = true;
      document.body.style.overflow = "";
      if (lastFocus) lastFocus.focus();
    }
    function step(dir) {
      var vis = visibleIdx();
      var pos = vis.indexOf(current);
      show(vis[(pos + dir + vis.length) % vis.length]);
    }
    $(".lightbox__close", lb).addEventListener("click", closeLb);
    $(".lightbox__nav--prev", lb).addEventListener("click", function () { step(-1); });
    $(".lightbox__nav--next", lb).addEventListener("click", function () { step(1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener("keydown", function (e) {
      if (lb.hidden) return;
      if (e.key === "Escape") closeLb();
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "Tab") {
        var f = $$("button", lb);
        var idx = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
    // Deslizar en móvil
    var sx = null;
    lb.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
      sx = null;
    });
  })();

  /* ---------- Contadores ---------- */
  (function counters() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, end = parseInt(el.dataset.count, 10), suf = el.dataset.suffix || "";
        if (reduceMotion) { el.textContent = end + suf; return; }
        var start = performance.now();
        (function anim(now) {
          var k = Math.min((now - start) / 1400, 1);
          el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf;
          if (k < 1) requestAnimationFrame(anim);
        })(start);
      });
    }, { threshold: 0.6 });
    $$("[data-count]").forEach(function (el) { io.observe(el); });
  })();

  /* ---------- Cotizador → WhatsApp ---------- */
  (function quote() {
    var form = $("#quoteForm");
    var err = $("#formError");
    function clean(v) { return String(v || "").replace(/\s+/g, " ").trim(); }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var tipo = clean(data.get("tipo"));
      var nombre = clean(data.get("nombre"));
      var problems = [];
      var nameInput = form.elements.nombre;
      nameInput.removeAttribute("aria-invalid");
      if (!tipo) problems.push("elige qué quieres rotular");
      if (nombre.length < 2) { problems.push("escribe tu nombre"); nameInput.setAttribute("aria-invalid", "true"); }
      if (problems.length) {
        err.textContent = "Para enviarlo, " + problems.join(" y ") + ".";
        err.hidden = false;
        (tipo ? nameInput : form.querySelector("[name=tipo]")).focus();
        return;
      }
      err.hidden = true;
      var lines = [
        "Hola Correcaminos, quiero cotizar una rotulación.",
        "",
        "• Nombre: " + nombre
      ];
      var empresa = clean(data.get("empresa"));
      var cantidad = clean(data.get("cantidad"));
      var detalle = String(data.get("detalle") || "").trim();
      if (empresa) lines.push("• Empresa/marca: " + empresa);
      lines.push("• Proyecto: " + tipo);
      lines.push("• Cobertura: " + clean(data.get("cobertura")));
      if (cantidad) lines.push("• Unidades/medidas: " + cantidad);
      if (detalle) lines.push("• Detalles: " + detalle);
      var url = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(lines.join("\n"));
      // Con "noopener" window.open devuelve null siempre; se corta el opener a mano para saber si se abrió
      var win = window.open(url, "_blank");
      if (win) win.opener = null;
      else window.location.href = url;
    });
    form.addEventListener("change", function () { err.hidden = true; });
  })();
})();
