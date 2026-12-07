(() => {
  const total = 56;
  const spreads = [[1]];
  for (let page = 2; page < total; page += 2) spreads.push([page, page + 1]);
  spreads.push([total]);

  const book = document.querySelector('.folio-book');
  const pages = document.getElementById('folio-pages');
  const position = document.getElementById('folio-position');
  const error = document.getElementById('folio-error');
  const previous = [document.getElementById('previous'), document.querySelector('.folio-turn-left')];
  const next = [document.getElementById('next'), document.querySelector('.folio-turn-right')];
  let current = 0;
  let request = 0;
  let turning = false;

  const pageUrl = number => `../assets/folio/${String(number).padStart(2, '0')}.webp?v=20261207-56`;
  const pageAlt = number => number === 1 ? 'Portfolio front cover' : number === total ? 'Portfolio back cover' : `Portfolio page ${number}`;
  const readyPages = new Map();

  function loadPage(number) {
    if (!readyPages.has(number)) {
      const ready = (async () => {
        const image = new Image();
        image.alt = pageAlt(number);
        if (number === 1 || number === total) image.dataset.side = number === 1 ? 'right' : 'left';
        image.width = 1556;
        image.height = 2200;
        image.src = pageUrl(number);
        await image.decode();
        return image;
      })();
      readyPages.set(number, ready);
      ready.catch(() => readyPages.delete(number));
    }
    return readyPages.get(number);
  }

  function preload() {
    for (const number of [...(spreads[current - 1] || []), ...(spreads[current + 1] || [])]) {
      loadPage(number).catch(() => {});
    }
  }

  async function turn(images, forward) {
    const oldImages = [...pages.children];
    const openingFrontCover = forward && oldImages.length === 1 && oldImages[0].dataset.side === 'right';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !pages.animate) {
      pages.replaceChildren(...images);
      return;
    }

    const overlay = pages.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.classList.add('folio-turn-overlay');
    overlay.setAttribute('aria-hidden', 'true');
    const leaf = document.createElement('div');
    leaf.className = `folio-leaf ${forward ? 'folio-leaf-next' : 'folio-leaf-previous'}`;
    const frontIndex = forward ? oldImages.length - 1 : 0;
    const backIndex = forward ? 0 : images.length - 1;
    const front = document.createElement('div');
    const back = document.createElement('div');
    front.className = 'folio-leaf-front';
    back.className = 'folio-leaf-back';
    front.append(oldImages[frontIndex].cloneNode());
    if (!openingFrontCover) back.append(images[backIndex].cloneNode());
    overlay.children[frontIndex].style.visibility = 'hidden';
    leaf.append(front, back);
    overlay.append(leaf);

    // Decode every visible copy before changing the current spread.
    await Promise.all([...overlay.querySelectorAll('img')].map(image => image.decode()));
    book.append(overlay);
    pages.replaceChildren(...images);
    if (openingFrontCover) pages.style.visibility = 'hidden';
    try {
      // Give the browser a frame to prepare the two separate page faces.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await leaf.animate([
        { transform: 'rotateY(0deg)' },
        { transform: `rotateY(${forward ? -180 : 180}deg)` }
      ], { duration: 620, easing: 'cubic-bezier(.3,.1,.25,1)', fill: 'forwards' }).finished;
    } finally {
      pages.style.removeProperty('visibility');
      overlay.remove();
    }
  }

  async function show(index) {
    if (turning || index === current || index < 0 || index >= spreads.length) return;
    turning = true;
    const token = ++request;
    book.setAttribute('aria-busy', 'true');
    error.hidden = true;
    try {
      const images = await Promise.all(spreads[index].map(loadPage));
      if (token !== request) return;
      await turn(images, index > current);
      current = index;
      const numbers = spreads[current];
      position.textContent = current === 0 ? `Front cover · 1 / ${total}` : current === spreads.length - 1 ? `Back cover · ${total} / ${total}` : `${numbers.join('–')} / ${total}`;
      previous.forEach(button => { button.disabled = current === 0; });
      next.forEach(button => { button.disabled = current === spreads.length - 1; });
      preload();
    } catch {
      if (token === request) error.hidden = false;
    } finally {
      turning = false;
      if (token === request) book.setAttribute('aria-busy', 'false');
    }
  }

  previous.forEach(button => button.addEventListener('click', () => show(current - 1)));
  next.forEach(button => button.addEventListener('click', () => show(current + 1)));
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      show(event.key === 'Home' ? 0 : event.key === 'End' ? spreads.length - 1 : current + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  preload();
})();
