import {renderSite} from './render.js';

const widths = {desktop: 1280, mobile: 390};

function draftFrom(form) {
  const draft = Object.create(null);
  for (const [name, value] of new FormData(form)) {
    const keys = name.split('.');
    const field = keys.pop();
    const group = keys.reduce((object, key, index) => {
      object[key] ??= /^\d+$/.test(keys[index + 1] ?? field) ? [] : Object.create(null);
      return object[key];
    }, draft);
    group[field] = value.trim();
  }
  return draft;
}

function visualSections(doc) {
  return [
    doc.querySelector('.skip-link'),
    doc.querySelector('.site-header'),
    ...doc.querySelector('#main').children,
    doc.querySelector('.site-footer')
  ];
}

function targetFor(field) {
  const section = field.closest('[data-section]')?.dataset.section;
  if (section === 'site' || section === 'navigation') return '#top';
  if (section === 'hero') return '.hero-copy';
  if (section === 'controls' || !section) return null;
  const photo = /^gallery\.photos\.(\d+)\./.exec(field.name || '');
  if (photo) {
    const number = String(Number(photo[1]) + 1).padStart(2, '0');
    return `.gallery-card:has(img[src="/media/gallery-${number}-thumb.webp"])`;
  }
  return '#' + section;
}

export function mountPreview(form) {
  const workspace = form.closest('.editor-workspace');
  const panel = document.querySelector('#live-preview');
  const show = form.querySelector('#show-preview');
  const hide = panel.querySelector('.preview-close');
  const viewport = panel.querySelector('.preview-viewport');
  const frame = viewport.querySelector('iframe');
  const modes = panel.querySelectorAll('[data-preview-width]');
  const compact = matchMedia('(max-width:880px)');
  const parser = new DOMParser();
  let mode = compact.matches ? 'mobile' : 'desktop';
  let previous;
  let doc;
  let queued = false;
  let currentTarget;
  let galleryExpanded = false;
  let menuExpanded = false;

  function sizeFrame() {
    if (panel.hidden) return;
    const width = widths[mode];
    const scale = Math.min(1, viewport.clientWidth / width);
    if (!scale) return;
    frame.style.width = width + 'px';
    frame.style.height = Math.ceil(viewport.clientHeight / scale) + 'px';
    frame.style.left = Math.max(0, (viewport.clientWidth - width * scale) / 2) + 'px';
    frame.style.transform = `scale(${scale})`;
  }

  function syncControls() {
    const menu = doc.querySelector('.menu-toggle');
    menu.hidden = false;
    menu.setAttribute('aria-expanded', String(menuExpanded));
    doc.querySelector('#site-nav').classList.toggle('open', menuExpanded);
    const gallery = doc.querySelector('.gallery-toggle');
    gallery.hidden = false;
    gallery.setAttribute('aria-expanded', String(galleryExpanded));
    gallery.firstElementChild.textContent = galleryExpanded ? gallery.dataset.less : gallery.dataset.more;
    doc.querySelectorAll('[data-extra]').forEach(photo => { photo.hidden = !galleryExpanded; });
  }

  function focusSection(selector) {
    if (!selector || !doc || panel.hidden) return;
    const selected = doc.querySelector(selector);
    if (selected?.matches('[data-extra][hidden]')) {
      galleryExpanded = true;
      syncControls();
    }
    if (selected) {
      const header = doc.querySelector('.site-header');
      const inset = doc.defaultView.getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
      const top = selected.getBoundingClientRect().top + doc.scrollingElement.scrollTop - inset - 10;
      doc.scrollingElement.scrollTo({top, behavior: 'instant'});
    }
  }

  function update() {
    queued = false;
    if (panel.hidden || !doc) return;
    const next = parser.parseFromString(renderSite(draftFrom(form), {preview: true}), 'text/html');
    const parts = visualSections(next);
    const old = visualSections(previous);
    const live = visualSections(doc);
    const scrollTop = doc.scrollingElement.scrollTop;
    let didUpdate = false;
    parts.forEach((part, index) => {
      if (part.outerHTML !== old[index].outerHTML) {
        live[index].replaceWith(doc.importNode(part, true));
        didUpdate = true;
      }
    });
    doc.title = next.title;
    previous = next;
    if (didUpdate) {
      syncControls();
      doc.scrollingElement.scrollTop = scrollTop;
    }
  }

  frame.addEventListener('load', () => {
    const page = frame.contentDocument;
    if (!page?.querySelector('#main')) return;
    doc = page;
    doc.addEventListener('click', event => {
      const target = event.target.closest('a, button');
      if (!target) return;
      event.preventDefault();
      if (target.matches('.menu-toggle')) menuExpanded = !menuExpanded;
      if (target.matches('.gallery-toggle')) galleryExpanded = !galleryExpanded;
      const href = target.getAttribute('href');
      const anchor = href?.startsWith('#') && href.length > 1 ? href : null;
      if (anchor) menuExpanded = false;
      syncControls();
      focusSection(anchor);
    });
    doc.addEventListener('submit', event => event.preventDefault());
    syncControls();
    update();
    focusSection(currentTarget);
  });

  function setOpen(open) {
    panel.hidden = !open;
    show.hidden = open;
    show.setAttribute('aria-expanded', String(open));
    workspace.classList.toggle('preview-open', open);
    if (!open) return;
    sizeFrame();
    if (previous) {
      update();
      focusSection(currentTarget);
    } else {
      const markup = renderSite(draftFrom(form), {preview: true});
      previous = parser.parseFromString(markup, 'text/html');
      frame.srcdoc = markup;
    }
  }

  modes.forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.previewWidth === mode));
    button.addEventListener('click', () => {
      mode = button.dataset.previewWidth;
      modes.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      sizeFrame();
      focusSection(currentTarget);
    });
  });

  show.addEventListener('click', () => {
    setOpen(true);
    panel.querySelector('[aria-pressed="true"]').focus({preventScroll: true});
  });
  hide.addEventListener('click', () => {
    setOpen(false);
    show.focus({preventScroll: true});
  });
  form.addEventListener('focusin', ({target}) => {
    const selector = targetFor(target);
    if (!selector || selector === currentTarget) return;
    currentTarget = selector;
    focusSection(selector);
  });
  form.addEventListener('input', () => {
    if (!panel.hidden && !queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  });
  new ResizeObserver(sizeFrame).observe(viewport);
  setOpen(!compact.matches);
}
