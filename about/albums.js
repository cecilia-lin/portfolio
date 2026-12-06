// Optional enhancement: without GSAP or native dialogs, the inline details stay usable.
(() => {
  const gsap = window.gsap;
  const dialog = document.querySelector('#album-dialog');
  if (!gsap || !dialog || typeof dialog.showModal !== 'function') return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = dialog.querySelector('.album-scene');
  const spread = dialog.querySelector('.album-spread');
  const left = dialog.querySelector('.album-page-left');
  const right = dialog.querySelector('.album-page-right');
  const leftContent = left.querySelector('.album-page-content');
  const rightContent = right.querySelector('.album-page-content');
  const leftFolio = left.querySelector('.album-folio');
  const rightFolio = right.querySelector('.album-folio');
  const sheet = dialog.querySelector('.album-turn-sheet');
  const sheetFront = sheet.querySelector('.album-turn-front');
  const sheetBack = sheet.querySelector('.album-turn-back');
  const lid = dialog.querySelector('.album-lid');
  const lidTitle = lid.querySelector('h3');
  const lidImage = lid.querySelector('img');
  const title = dialog.querySelector('#album-dialog-title');
  const close = dialog.querySelector('.album-dialog-close');
  const navigation = dialog.querySelector('.album-navigation');
  const previous = dialog.querySelector('.album-prev');
  const next = dialog.querySelector('.album-next');
  const previousEdge = dialog.querySelector('.album-edge-prev');
  const nextEdge = dialog.querySelector('.album-edge-next');
  const count = dialog.querySelector('.album-count');
  let active = null;
  let animation = null;
  let flip = null;
  let closing = false;
  let wheelDistance = 0;
  let lastWheelTurn = -Infinity;
  const instant = () => motion.matches || document.hidden;
  const spreadCount = () => 1 + Math.ceil((active.photos.length - 1) / 2);
  const targets = [scene, spread, left, right, lid, sheet];
  const clearMotion = () => gsap.set(targets, { clearProps: 'transform,transformOrigin,opacity,visibility' });
  const updateNavigation = () => {
    const total = spreadCount();
    navigation.hidden = total < 2;
    count.textContent = `Spread ${active.index + 1} of ${total}`;
    previous.disabled = Boolean(flip) || active.index === 0;
    next.disabled = Boolean(flip) || active.index === total - 1;
    for (const [edge, control] of [[previousEdge, previous], [nextEdge, next]]) {
      edge.disabled = Boolean(flip);
      edge.setAttribute('aria-disabled', String(control.disabled));
      edge.tabIndex = control.disabled ? -1 : 0;
    }
  };
  const makePhoto = original => {
    const photo = original.cloneNode(true);
    photo.querySelector('img').loading = 'eager';
    return photo;
  };
  const makeSpread = index => {
    const start = index === 0 ? 0 : 1 + (index - 1) * 2;
    const photos = active.photos.slice(start, start + (index === 0 ? 1 : 2));
    if (photos.length === 2) {
      return [makePhoto(photos[0]), makePhoto(photos[1])];
    }
    const inscription = document.createElement('div');
    inscription.className = 'album-inscription';
    const flower = document.createElement('span');
    flower.className = 'album-inscription-flower';
    flower.setAttribute('aria-hidden', 'true');
    flower.textContent = '✿';
    const heading = document.createElement('h3');
    heading.textContent = active.title;
    const note = document.createElement('p');
    note.textContent = active.note;
    inscription.append(flower, heading, note);
    return [inscription, makePhoto(photos[0])];
  };
  const renderSpread = index => {
    active.index = index;
    const [leftPage, rightPage] = makeSpread(index);
    leftContent.replaceChildren(leftPage);
    rightContent.replaceChildren(rightPage);
    leftFolio.textContent = String(index * 2 + 1).padStart(2, '0');
    rightFolio.textContent = String(index * 2 + 2).padStart(2, '0');
    updateNavigation();
  };
  const reset = () => {
    if (dialog.open || !active) return;
    animation?.kill();
    flip?.kill();
    animation = flip = null;
    closing = false;
    clearMotion();
    sheet.hidden = true;
    sheetFront.replaceChildren();
    sheetBack.replaceChildren();
    lid.hidden = true;
    document.body.classList.remove('album-modal-open');
    const launcher = active?.launcher;
    active = null;
    launcher?.focus({ preventScroll: true });
  };
  const finishClose = () => {
    if (dialog.open) dialog.close();
    reset();
  };
  const closeAlbum = () => {
    if (!active || closing) return;
    closing = true;
    flip?.progress(1);
    animation?.kill();
    if (instant()) { finishClose(); return; }
    if (lid.hidden) gsap.set(lid, { rotationY: -165, autoAlpha: 0 });
    lid.hidden = false;
    animation = gsap.timeline({ onComplete: finishClose })
      .to(lid, { rotationY: 0, autoAlpha: 1, duration: 0.5, ease: 'power2.inOut' }, 0)
      .to(spread, { opacity: 0, duration: 0.2 }, 0.25)
      .to(scene, { scale: 0.94, y: 20, opacity: 0, duration: 0.22, ease: 'power2.in' }, 0.4);
  };
  const openAlbum = album => {
    if (dialog.open) return;
    active = album;
    closing = false;
    wheelDistance = 0;
    lastWheelTurn = -Infinity;
    title.textContent = album.title;
    dialog.style.setProperty('--album-cover-color', window.getComputedStyle(album.card).getPropertyValue('--cover'));
    lidTitle.textContent = album.title;
    lidImage.src = album.coverImage;
    renderSpread(album.index);
    clearMotion();
    lid.hidden = true;
    dialog.showModal();
    document.body.classList.add('album-modal-open');
    if (instant()) return;
    lid.hidden = false;
    animation = gsap.timeline({ onComplete: () => {
      lid.hidden = true;
      clearMotion();
      animation = null;
    } })
      .fromTo(scene, { opacity: 0, scale: 0.9, y: 35 }, { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'power3.out' }, 0)
      .fromTo(spread, { opacity: 0 }, { opacity: 1, duration: 0.35 }, 0.15)
      .fromTo(lid, { rotationY: 0, autoAlpha: 1 }, { rotationY: -165, duration: 0.8, ease: 'power2.inOut' }, 0.06)
      .to(lid, { autoAlpha: 0, duration: 0.2 }, 0.6)
      .fromTo(left, { rotationY: 35 }, { rotationY: 0, duration: 0.65, ease: 'power2.out' }, 0.2);
  };
  const turnSpread = direction => {
    if (!active || closing || flip) return;
    const target = active.index + direction;
    if (target < 0 || target >= spreadCount()) return;
    animation?.progress(1);
    if (instant()) { renderSpread(target); return; }
    const front = (direction > 0 ? right : left).cloneNode(true);
    const back = (direction > 0 ? left : right).cloneNode(true);
    const targetContent = makeSpread(target);
    back.querySelector('.album-page-content').replaceChildren(targetContent[direction > 0 ? 0 : 1]);
    back.querySelector('.album-folio').textContent = String(target * 2 + (direction > 0 ? 1 : 2)).padStart(2, '0');
    sheetFront.replaceChildren(front);
    sheetBack.replaceChildren(back);
    sheet.classList.remove('album-turn-reverse');
    if (direction < 0) sheet.classList.add('album-turn-reverse');
    sheet.hidden = false;
    gsap.set(sheet, { rotationY: 0 });
    flip = gsap.timeline({ onComplete: () => {
      if (active.index !== target) renderSpread(target);
      flip = null;
      sheet.hidden = true;
      sheetFront.replaceChildren();
      sheetBack.replaceChildren();
      clearMotion();
      updateNavigation();
    } })
      .to(sheet, { rotationY: -180 * direction, duration: 0.9, ease: 'power2.inOut' }, 0)
      .call(() => renderSpread(target), [], 0.45);
    updateNavigation();
  };

  document.querySelectorAll('.hobby-album').forEach(source => {
    const cover = source.querySelector('.album-cover');
    const photos = [...source.querySelectorAll('.hobby-polaroid')];
    if (!cover || !photos.length) return;
    // Replace the disclosure with a real dialog-launching button only after enhancement is available.
    const card = document.createElement('div');
    card.className = source.className;
    card.id = source.id;
    const launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'album-cover';
    launcher.append(...[...cover.childNodes].map(child => child.cloneNode(true)));
    const album = {
      card, launcher, photos, index: 0,
      title: cover.querySelector('.album-title').textContent,
      note: source.querySelector('.album-page-title').textContent,
      coverImage: cover.querySelector('img').src,
    };
    launcher.setAttribute('aria-label', `Open ${album.title} album`);
    launcher.setAttribute('aria-haspopup', 'dialog');
    launcher.setAttribute('aria-controls', 'album-dialog');
    launcher.addEventListener('click', () => openAlbum(album));
    card.append(launcher);
    source.replaceWith(card);
  });
  close.addEventListener('click', closeAlbum);
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeAlbum(); });
  dialog.addEventListener('close', reset);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeAlbum(); });
  previous.addEventListener('click', () => turnSpread(-1));
  next.addEventListener('click', () => turnSpread(1));
  previousEdge.addEventListener('click', () => turnSpread(-1));
  nextEdge.addEventListener('click', () => turnSpread(1));
  spread.addEventListener('wheel', event => {
    if (!active || closing || !event.deltaY || spreadCount() < 2) return;
    const direction = Math.sign(event.deltaY);
    const target = active.index + direction;
    if (target < 0 || target >= spreadCount()) { wheelDistance = 0; return; }
    event.preventDefault();
    if (flip || event.timeStamp - lastWheelTurn < 850) return;
    if (Math.sign(wheelDistance) !== direction) wheelDistance = 0;
    wheelDistance += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
    if (Math.abs(wheelDistance) < 40) return;
    wheelDistance = 0;
    lastWheelTurn = event.timeStamp;
    turnSpread(direction);
  }, { passive: false });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turnSpread(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  const finishMotion = () => {
    if (closing) finishClose();
    else { animation?.progress(1); flip?.progress(1); }
  };
  motion.addEventListener('change', () => { if (motion.matches) finishMotion(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishMotion(); });
})();
