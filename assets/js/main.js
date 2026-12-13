(() => {
  document.documentElement.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const nav = document.querySelector(".nav");
  if (nav) {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      nav.classList.toggle("is-scrolled", y > 40);
      if (!nav.classList.contains("is-open")) nav.classList.toggle("is-hidden", y > lastY && y > 400);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const toggle = nav.querySelector(".nav__toggle");
    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Close" : "Menu";
      document.body.style.overflow = open ? "hidden" : "";
    };
    toggle?.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
    nav.querySelectorAll(".nav__links a").forEach((a) => a.addEventListener("click", () => setOpen(false)));
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll(".reveal, .scribble").forEach((el) => io.observe(el));

  // The first screen plays the Vingen film as a muted loop. It pauses off screen and with the
  // Pause button; with reduced motion it waits for Play. Phones in power-saving mode refuse
  // to autoplay, so the loop then starts on the first touch.
  const hero = document.querySelector(".hero");
  const film = hero && hero.querySelector(".hero__film video");
  const pause = hero && hero.querySelector(".hero__pause");
  if (film && pause) {
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    let wanted = !reduceMotion;
    let onScreen = true;
    let waitingForTouch = false;

    const label = () => {
      const playing = !film.paused;
      pause.textContent = playing ? "Pause" : "Play";
      pause.setAttribute("aria-pressed", String(!playing));
    };
    const startOnTouch = () => {
      if (waitingForTouch) return;
      waitingForTouch = true;
      const go = (e) => {
        if (e && pause.contains(e.target)) return;
        waitingForTouch = false;
        ["touchend", "click", "keydown"].forEach((t) => document.removeEventListener(t, go));
        if (wanted && onScreen) film.play().catch(() => {});
      };
      ["touchend", "click", "keydown"].forEach((t) => document.addEventListener(t, go, { passive: true }));
    };
    const play = () => film.play().catch(startOnTouch);

    film.addEventListener("play", label);
    film.addEventListener("pause", label);
    pause.addEventListener("click", () => {
      wanted = film.paused;
      if (wanted) play(); else film.pause();
    });
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen && wanted) play(); else film.pause();
    }, { threshold: 0.15 }).observe(film);
    label();
  }

  const covers = document.querySelectorAll("[data-parallax]");
  if (covers.length && !reduceMotion) {
    const tick = () => covers.forEach((img) => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const p = (r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight;
      img.style.transform = `translate3d(0, ${(-7 + p * 12).toFixed(2)}%, 0)`;
    });
    window.addEventListener("scroll", () => requestAnimationFrame(tick), { passive: true });
    tick();
  }

  if (reduceMotion) document.querySelectorAll("video[autoplay]").forEach((v) => { v.removeAttribute("autoplay"); v.pause(); v.controls = true; });

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    const label = btn.textContent;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = "Copied!";
        btn.classList.add("is-copied");
        clearTimeout(btn._t);
        btn._t = setTimeout(() => { btn.textContent = label; btn.classList.remove("is-copied"); }, 2000);
      } catch {
        window.location.href = "mailto:" + btn.dataset.copy;
      }
    });
  });

  const items = [...document.querySelectorAll("[data-lightbox]")];
  let openLightbox = null;
  const buildLightbox = () => {
    const lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", "Image viewer");
    lb.innerHTML = `
      <div class="lightbox__bar"><span class="lightbox__title"></span><button class="lightbox__btn lightbox__close" type="button">Close</button></div>
      <img alt="">
      <button class="lightbox__btn lightbox__nav lightbox__nav--prev" type="button">Previous</button>
      <button class="lightbox__btn lightbox__nav lightbox__nav--next" type="button">Next</button>`;
    document.body.appendChild(lb);

    const img = lb.querySelector("img");
    const title = lb.querySelector(".lightbox__title");
    const buttons = [...lb.querySelectorAll("button")];
    let index = 0;
    let lastFocus = null;

    const show = (i) => {
      index = (i + items.length) % items.length;
      const src = items[index].querySelector("img");
      img.src = src.currentSrc || src.src;
      img.alt = src.alt;
      title.textContent = `${items[index].dataset.title}, ${index + 1} of ${items.length}`;
    };
    const open = (i) => {
      lastFocus = document.activeElement;
      show(i);
      lb.classList.add("is-open");
      document.body.style.overflow = "hidden";
      buttons[0].focus();
    };
    const close = () => {
      lb.classList.remove("is-open");
      document.body.style.overflow = "";
      lastFocus?.focus();
    };

    lb.querySelector(".lightbox__close").addEventListener("click", close);
    lb.querySelector(".lightbox__nav--prev").addEventListener("click", () => show(index - 1));
    lb.querySelector(".lightbox__nav--next").addEventListener("click", () => show(index + 1));
    lb.addEventListener("click", (e) => { if (e.target === lb) close(); });
    document.addEventListener("keydown", (e) => {
      if (!lb.classList.contains("is-open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
      if (e.key === "Tab") {
        const at = buttons.indexOf(document.activeElement);
        const next = e.shiftKey ? (at <= 0 ? buttons.length - 1 : at - 1) : (at + 1) % buttons.length;
        e.preventDefault();
        buttons[next].focus();
      }
    });
    return open;
  };
  // Built on first use so its controls are not in the page until someone opens a render.
  items.forEach((el, i) => el.addEventListener("click", () => {
    openLightbox = openLightbox || buildLightbox();
    openLightbox(i);
  }));

  document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
