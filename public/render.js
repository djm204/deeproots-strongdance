export function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

const glyphs = {
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  diagonal: '<path d="M6 18 18 6M8 6h10v10"/>',
  play: '<path d="m9 5 11 7-11 7z" fill="currentColor" stroke="none"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  previous: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  expand: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  mark: '<path d="M12 20V5m0 9C7.5 14 5 11.5 5 8c4.5 0 7 2.5 7 6Zm0-3c4.5 0 7-2.5 7-6-4.5 0-7 2.5-7 6ZM8 20h8"/>',
  menu: '<path d="M4 8h16M4 16h16"/>'
};

const icon = name => `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${glyphs[name]}</svg>`;
const e = escape;
const image = (file, alt, className = '', eager = false) => `<img class="${className}" src="/media/${file}.webp" alt="${e(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
const href = url => e(url);
const emailLink = (email, subject) => `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
const link = (url, label, className = 'text-link', glyph = 'arrow') => `<a class="${className}" href="${href(url)}">${e(label)} ${icon(glyph)}</a>`;
const externalLink = (url, label, className = 'text-link') => `<a class="${className}" href="${href(url)}" target="_blank" rel="noopener noreferrer">${e(label)} ${icon('diagonal')}</a>`;
const sectionTitle = (eyebrow, title, description = '') => `<p class="eyebrow">${e(eyebrow)}</p><h2>${e(title)}</h2>${description ? `<p class="intro">${e(description)}</p>` : ''}`;

export function layout({ title, description, body, admin = false, preload = false, preview = false }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#211715">
<meta name="description" content="${e(description)}">
${admin ? '<meta name="robots" content="noindex, nofollow">' : `<meta property="og:title" content="${e(title)}"><meta property="og:description" content="${e(description)}"><meta property="og:type" content="website">`}
<title>${e(title)}</title>
<link rel="icon" href="/mark.svg" type="image/svg+xml">
${preload ? '<link rel="preload" href="/fonts/playfair.woff2" as="font" type="font/woff2" crossorigin>' : ''}
<link rel="stylesheet" href="/styles.css">
${admin ? '<link rel="stylesheet" href="/admin.css">' : preload && !preview ? '<script src="/site.js" type="module"></script>' : ''}
</head>
<body${admin ? ' class="admin-page"' : ' id="top"'}>${body}</body></html>`;
}

const videoPhotos = ['fusion', 'drum', 'arabic', 'lights', 'gangstas', 'bhangra'];
export const featuredPhotos = [44, 25, 16, 22, 12, 29, 19, 10, 21];
const photoOrder = [...featuredPhotos, ...Array.from({length: 45}, (_, i) => i + 1).filter(id => !featuredPhotos.includes(id))];

export function renderSite(c, {preview = false} = {}) {
  const { site, navigation: nav, hero, about, offerings: offers, videos, quote, gallery, contact, newsletter, footer, controls } = c;
  const brand = `<a class="brand" href="#top" aria-label="${e(site.brand)}"><span class="brand-mark">${icon('mark')}</span><span>${e(site.brandFirstLine)}<small>${e(site.brandSecondLine)}</small></span></a>`;
  const navLinks = ['about', 'offerings', 'videos', 'gallery', 'contact'].map(id => `<a href="#${id}">${e(nav[id])}</a>`).join('');
  const rates = (rows) => `<dl class="rates">${rows.map(([name, cost]) => `<div><dt>${e(name)}</dt><dd>${e(cost)}</dd></div>`).join('')}</dl>`;
  const offerCards = [
    [offers.performance, 'gallery-21', rates([[offers.performance.shortSet, offers.performance.shortRate], [offers.performance.longSet, offers.performance.longRate]]), emailLink(contact.email, contact.bookingSubject)],
    [offers.classes, 'classes', '', '#newsletter'],
    [offers.parties, 'gallery-32', rates([[offers.parties.smallGroup, offers.parties.smallRate], [offers.parties.largeGroup, offers.parties.largeRate]]), emailLink(contact.email, contact.partySubject)]
  ].map(([card, file, prices, target]) => `<article class="offer-card"><div class="offer-photo">${image(file, card.photoAlt)}</div><div class="offer-body"><h3>${e(card.title)}</h3><p>${e(card.description)}</p>${prices}${link(target, card.link)}</div></article>`).join('');
  const videoCards = videos.items.map((video, index) => `<article class="video-card"><a href="https://www.youtube.com/watch?v=${e(video.id)}" data-video="${e(video.id)}" data-title="${e(video.title)}" aria-label="${e(videos.watchLabel)} ${e(video.title)}"><span class="video-photo">${image(videoPhotos[index], '')}<span class="play-icon">${icon('play')}</span></span><span class="video-title">${e(video.title)} ${icon('diagonal')}</span></a></article>`).join('');
  const galleryCards = photoOrder.map((id, index) => {
    const photo = gallery.photos[id - 1];
    const file = `gallery-${String(id).padStart(2, '0')}`;
    return `<figure class="gallery-card"${index >= featuredPhotos.length ? ' data-extra hidden' : ''}><a href="/media/${file}.webp" data-photo data-caption="${e(photo.caption)}">${image(`${file}-thumb`, photo.alt)}<span class="photo-expand">${icon('expand')}</span></a><figcaption>${e(photo.caption.replace(' | ', ' · '))}</figcaption></figure>`;
  }).join('');
  const body = `
<a class="skip-link" href="#main">${e(site.skipLink)}</a>
<header class="site-header">
  <div class="wrap header-inner">${brand}<button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" hidden>${icon('menu')} ${e(site.menu)}</button><nav id="site-nav" aria-label="${e(site.navigationLabel)}">${navLinks}${link(emailLink(contact.email, contact.bookingSubject), nav.booking, 'button nav-booking', 'diagonal')}</nav>
  ${link(emailLink(contact.email, contact.bookingSubject), nav.booking, 'button header-booking', 'diagonal')}</div>
</header>
<main id="main" tabindex="-1">
<section class="hero" aria-labelledby="hero-title">
  <div class="hero-image">${image('gallery-44', hero.photoAlt, '', true)}</div>
  <div class="wrap hero-inner">
    <div class="hero-copy"><p class="eyebrow hero-eyebrow">${e(hero.eyebrow)}</p><h1 id="hero-title">${e(hero.headline)}<em>${e(hero.accent)}</em></h1><p class="hero-description">${e(hero.description)}</p>
    <div class="hero-actions">${link('#offerings', hero.primaryButton, 'button solid-button')}${link('#videos', hero.secondaryButton, 'button outline-button', 'play')}</div></div>
    <p class="hero-caption">${e(hero.photoCaption)}</p>
  </div>
</section>
<section id="about" class="about section-padding">
  <div class="wrap about-grid">
    <figure class="portrait"><div class="portrait-image">${image('gallery-40', about.photoAlt)}</div><figcaption>${e(about.photoCaption)}</figcaption></figure>
    <div class="about-copy">${sectionTitle(about.eyebrow, about.title)}<p class="about-lead">${e(about.introduction)}</p><p>${e(about.work)}</p><p>${e(about.training)}</p>${link('#videos', about.link)}</div>
  </div>
</section>
<section id="offerings" class="offerings section-padding">
  <div class="wrap"><div class="section-heading">${sectionTitle(offers.eyebrow, offers.title)}</div><div class="offer-grid">${offerCards}</div><p class="rate-note">${e(offers.rateNote)}</p></div>
</section>
<section id="videos" class="videos section-padding">
  <div class="wrap"><div class="section-top"><div class="section-heading">${sectionTitle(videos.eyebrow, videos.title, videos.description)}</div>${externalLink(videos.channelUrl, videos.channelLabel)}</div><div class="video-grid">${videoCards}</div></div>
</section>
<section id="quote" class="quote">
  ${image('quote', '', 'quote-image')}
  <div class="wrap quote-inner"><span class="quote-symbol" aria-hidden="true">“</span><blockquote>${e(quote.line)} <em>${e(quote.accent)}</em></blockquote><p class="eyebrow">${e(quote.attribution)}</p></div>
</section>
<section id="gallery" class="gallery section-padding">
  <div class="wrap"><div class="section-heading">${sectionTitle(gallery.eyebrow, gallery.title, gallery.description)}</div><div class="gallery-grid" id="gallery-photos">${galleryCards}</div>
  <button class="button gallery-toggle" type="button" aria-expanded="false" aria-controls="gallery-photos" data-more="${e(gallery.showAll)}" data-less="${e(gallery.showLess)}" hidden><span>${e(gallery.showAll)}</span> ${icon('arrow')}</button>
  ${preview ? '' : '<noscript><style>.gallery-card[hidden]{display:block!important}</style></noscript>'}</div>
</section>
<section id="contact" class="contact section-padding">
  <div class="wrap contact-grid">
    <div class="contact-copy">${sectionTitle(contact.eyebrow, contact.title, contact.description)}${link(emailLink(contact.email), contact.email, 'contact-link', 'diagonal')}</div>
    <div id="newsletter" class="newsletter"><h3>${e(newsletter.title)}</h3><p>${e(newsletter.description)}</p>
    <form method="post" action="/api/newsletter" data-sending="${e(newsletter.sending)}" data-success="${e(newsletter.success)}" data-error="${e(newsletter.error)}">
      <label for="email">${e(newsletter.emailLabel)}</label><div class="signup-fields"><input id="email" name="email" type="email" autocomplete="email" maxlength="254" required placeholder="${e(newsletter.placeholder)}"><button class="button solid-button" type="submit">${e(newsletter.submit)} ${icon('arrow')}</button></div>
      <div hidden aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div><p class="consent">${e(newsletter.consent)}</p><p class="form-status" role="status" aria-live="polite" hidden></p>
    </form></div>
  </div>
</section>
</main>
<footer class="site-footer"><div class="wrap footer-inner">${brand}<div class="socials">${externalLink(footer.instagramUrl, footer.instagram)}${externalLink(footer.facebookUrl, footer.facebook)}${externalLink(videos.channelUrl, footer.youtube)}</div><a class="to-top" href="#top">${e(footer.backToTop)} ${icon('up')}</a></div><div class="wrap footer-bottom">© ${new Date().getFullYear()} ${e(footer.copyright)}</div></footer>
<dialog id="photo-dialog" class="lightbox" aria-label="${e(controls.photoViewer)}"><div class="dialog-inner"><button class="close-dialog" type="button" aria-label="${e(controls.close)}" autofocus>${icon('close')}</button><button class="photo-previous" type="button" aria-label="${e(controls.previousPhoto)}">${icon('previous')}</button><figure><img alt=""><figcaption aria-live="polite"></figcaption></figure><button class="photo-next" type="button" aria-label="${e(controls.nextPhoto)}">${icon('next')}</button></div></dialog>
<dialog id="video-dialog" class="lightbox" aria-label="${e(controls.videoViewer)}"><div class="dialog-inner"><button class="close-dialog" type="button" aria-label="${e(controls.close)}" autofocus>${icon('close')}</button><div class="video-player"></div><a class="text-link video-fallback" target="_blank" rel="noopener noreferrer">${e(videos.openVideoLabel)} ${icon('diagonal')}</a></div></dialog>`;
  return layout({title: site.title, description: site.description, body, preload: true, preview});
}
