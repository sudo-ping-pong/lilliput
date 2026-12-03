// Scroll storytelling. Without this file, or with Reduce Motion on, the page is a plain stack.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (x) => Math.min(Math.max(x, 0), 1);
  const ease = (x) => x * x * (3 - 2 * x);
  // Moves in a few distinct poses, like paper cut-outs shot frame by frame.
  const poses = (x, count) => Math.round(x * count) / count;

  // Four cities: works with or without motion.
  const shots = $$(".cities .screen img"), buttons = $$(".picker button"), blurb = $(".blurb");
  buttons.forEach((button, i) => button.addEventListener("click", () => {
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
    shots.forEach((shot, j) => shot.classList.toggle("on", i === j));
    blurb.textContent = button.dataset.blurb;
  }));

  if (still.matches) return;
  still.addEventListener("change", () => location.reload());
  document.documentElement.classList.add("motion");

  const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) { entry.target.classList.add("seen"); seen.unobserve(entry.target); }
  }), { threshold: 0.15 });
  $$(".rise").forEach((element) => seen.observe(element));

  // The opening statement lights up word by word.
  const statement = $(".statement");
  statement.innerHTML = statement.textContent.trim().split(/\s+/).map((word) => `<span>${word}</span>`).join(" ");
  const words = $$("span", statement);

  // Layer by layer.
  const build = $(".build"), stackLayers = $(".layers"), sheets = $$(".sheetlayer"), steps = $$(".steps li");
  const frame = $(".frame"), island = $(".stack .island");

  // One day.
  const day = $(".day"), canvas = $(".viewer canvas"), paint = canvas.getContext("2d");
  const data = JSON.parse($("#frames").textContent);
  const captions = JSON.parse($("#captions").textContent);
  const clock = $(".clock"), skyNow = $(".sky-now"), bar = $(".track i"), caption = $(".caption");
  const pictures = [];
  let wanted = 0, shown = -1;

  function load() {
    if (pictures.length) return;
    data.forEach((_, i) => {
      const picture = new Image();
      picture.onload = () => { shown = -1; draw(); };
      picture.src = `assets/day/${String(i).padStart(2, "0")}.jpg`;
      pictures.push(picture);
    });
  }
  new IntersectionObserver((entries, observer) => {
    if (entries.some((entry) => entry.isIntersecting)) { load(); observer.disconnect(); }
  }, { rootMargin: "250% 0px" }).observe(day);

  function draw() {
    // The nearest frame that has arrived.
    let index = -1;
    for (let d = 0; d < pictures.length && index < 0; d++) {
      for (const i of [wanted - d, wanted + d]) {
        if (pictures[i] && pictures[i].complete && pictures[i].naturalWidth) { index = i; break; }
      }
    }
    if (index < 0 || index === shown) return;
    shown = index;
    const picture = pictures[index], w = canvas.width, h = canvas.height;
    // Fill the canvas, keeping the clock tower in view when the sides are cropped.
    const scale = Math.max(w / picture.naturalWidth, h / picture.naturalHeight);
    const sw = w / scale, sh = h / scale;
    const sx = Math.min(Math.max(picture.naturalWidth * 0.58 - sw / 2, 0), picture.naturalWidth - sw);
    paint.drawImage(picture, sx, (picture.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
  }

  function size() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    shown = -1;
  }

  // Features beside the phone.
  const beats = $$(".beat"), held = $$(".holder img");

  const progress = (element) => {
    const box = element.getBoundingClientRect();
    return clamp(-box.top / (box.height - innerHeight));
  };

  function update() {
    // Statement.
    const box = statement.getBoundingClientRect();
    const read = clamp((innerHeight * 0.85 - box.top) / (box.height * 0.75 + innerHeight * 0.1));
    words.forEach((word, i) => word.classList.toggle("lit", i < read * words.length));

    // The build: one share for each layer, one for putting them together.
    const count = sheets.length, shares = count + 1.4;
    const at = progress(build) * shares;
    const closing = ease(clamp(at - count));
    const open = 1 - poses(closing, 10);
    const wide = innerWidth >= 900;
    const turn = ease(clamp(at / 0.9)) * open;
    stackLayers.style.transform =
      `scale(${1 - 0.16 * poses(turn, 10)}) rotateX(${poses(turn, 10) * 7}deg) rotateY(${poses(turn, 10) * (wide ? -38 : -28)}deg)`;
    const gap = wide ? 70 : 36;
    sheets.forEach((sheet, i) => {
      // The sky is there from the start; every other layer drops in at its turn.
      const arrive = i === 0 ? 1 : poses(ease(clamp((at - i + 0.15) / 0.6)), 7);
      const z = (i - (count - 1) / 2) * gap * open;
      const drop = 1 - arrive;
      sheet.style.opacity = arrive === 0 ? 0 : 1;
      sheet.style.transform =
        `translate3d(0, ${-drop * 90}px, ${z + drop * 220}px) rotateZ(${drop * (i % 2 ? 7 : -7)}deg)`;
      sheet.style.setProperty("--edge", (0.2 * open).toFixed(3));
    });
    frame.style.opacity = island.style.opacity = closing > 0.9 ? 1 : 0;
    const step = Math.min(Math.floor(at), count);
    steps.forEach((item, i) => item.classList.toggle("on", i === step));

    // The day.
    const through = progress(day);
    wanted = Math.round(clamp((through - 0.04) / 0.92) * (data.length - 1));
    const [minutes, degrees, weather] = data[wanted];
    const hour = Math.floor(minutes / 60) % 24;
    clock.textContent = `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
    skyNow.textContent = `${weather} · ${degrees}°`;
    bar.style.transform = `scaleX(${wanted / (data.length - 1)})`;
    caption.textContent = captions.filter(([from]) => from <= wanted).pop()[1];
    draw();

    // The tour.
    let current = 0;
    beats.forEach((beat, i) => { if (beat.getBoundingClientRect().top < innerHeight * 0.55) current = i; });
    beats.forEach((beat, i) => beat.classList.toggle("on", i === current));
    held.forEach((picture, i) => picture.classList.toggle("on", i === current));
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", () => { size(); schedule(); });
  size();
  update();
})();
