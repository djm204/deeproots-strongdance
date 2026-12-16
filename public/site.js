const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('#site-nav');
menu.hidden = false;
function closeMenu() {
  menu.setAttribute('aria-expanded', 'false');
  nav.classList.remove('open');
}
menu.addEventListener('click', () => {
  if (nav.classList.contains('open')) return closeMenu();
  menu.setAttribute('aria-expanded', 'true');
  nav.classList.add('open');
});
nav.addEventListener('click', closeMenu);
document.addEventListener('click', event => {
  if (nav.classList.contains('open') && !menu.contains(event.target) && !nav.contains(event.target)) closeMenu();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    closeMenu();
    menu.focus();
  }
});

const galleryToggle = document.querySelector('.gallery-toggle');
const extraPhotos = Array.from(document.querySelectorAll('[data-extra]'));
galleryToggle.hidden = false;
galleryToggle.addEventListener('click', () => {
  const expanded = galleryToggle.getAttribute('aria-expanded') === 'true';
  const collapsedFromBelow = expanded && extraPhotos[0].getBoundingClientRect().top < 0;
  extraPhotos.forEach(photo => { photo.hidden = expanded; });
  galleryToggle.setAttribute('aria-expanded', String(!expanded));
  galleryToggle.firstElementChild.textContent = expanded ? galleryToggle.dataset.more : galleryToggle.dataset.less;
  if (collapsedFromBelow) galleryToggle.scrollIntoView({block: 'nearest'});
});

const photoDialog = document.querySelector('#photo-dialog');
const videoDialog = document.querySelector('#video-dialog');
for (const dialog of [photoDialog, videoDialog]) {
  dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}

let visiblePhotos = [];
let currentPhoto = 0;
function showPhoto(index) {
  currentPhoto = (index + visiblePhotos.length) % visiblePhotos.length;
  const photo = visiblePhotos[currentPhoto];
  const image = photoDialog.querySelector('img');
  image.src = photo.href;
  image.alt = photo.querySelector('img').alt;
  photoDialog.querySelector('figcaption').textContent = photo.dataset.caption.replace(' | ', ' · ');
}
const allPhotos = Array.from(document.querySelectorAll('[data-photo]'));
for (const photo of allPhotos) {
  photo.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    visiblePhotos = allPhotos.filter(item => !item.closest('figure').hidden);
    showPhoto(visiblePhotos.indexOf(photo));
    photoDialog.showModal();
  });
}
photoDialog.querySelector('.photo-previous').addEventListener('click', () => showPhoto(currentPhoto - 1));
photoDialog.querySelector('.photo-next').addEventListener('click', () => showPhoto(currentPhoto + 1));
photoDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(currentPhoto - 1);
  if (event.key === 'ArrowRight') showPhoto(currentPhoto + 1);
});
const galleryImage = photoDialog.querySelector('img');
let swipeStart;
galleryImage.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' && event.isPrimary) {
    swipeStart = {id: event.pointerId, x: event.clientX, y: event.clientY};
  }
});
galleryImage.addEventListener('pointercancel', () => { swipeStart = null; });
galleryImage.addEventListener('pointerup', event => {
  if (swipeStart?.id !== event.pointerId) return;
  const x = event.clientX - swipeStart.x;
  const y = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(x) >= 42 && Math.abs(x) > Math.abs(y) * 1.5) {
    showPhoto(currentPhoto + Math.sign(-x));
  }
});

const videoPlayer = videoDialog.querySelector('.video-player');
for (const link of document.querySelectorAll('[data-video]')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&rel=0`;
    frame.title = link.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    videoPlayer.replaceChildren(frame);
    videoDialog.querySelector('.video-fallback').href = link.href;
    videoDialog.showModal();
  });
}
videoDialog.addEventListener('close', () => videoPlayer.replaceChildren());

const form = document.querySelector('.newsletter form');
form.addEventListener('submit', async event => {
  event.preventDefault();
  const status = form.querySelector('.form-status');
  const button = form.querySelector('button');
  status.hidden = false;
  status.textContent = form.dataset.sending;
  button.disabled = true;
  try {
    const response = await fetch(form.action, {
      method: 'POST',
      body: new URLSearchParams(new FormData(form)),
      headers: {Accept: 'application/json'}
    });
    if (!response.ok) throw new Error('Subscription failed');
    status.textContent = form.dataset.success;
    form.reset();
  } catch {
    status.textContent = form.dataset.error;
  } finally {
    button.disabled = false;
  }
});
