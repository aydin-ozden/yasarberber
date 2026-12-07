// Ana sayfa
import { SHOP, HOURS, DAY_NAMES, BARBERS, CATEGORIES, SERVICES } from './config.js';
import {
  $, $$, esc, icon, fillIcons, formatTL, formatDuration, istanbulNow, renderOpenBadges, renderFooter, setupReveal,
} from './utils.js';

const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SHOP.mapsQuery)}`;

/* ── İletişim bilgileri ── */
$$('.js-directions').forEach((a) => { a.href = mapsLink; });
$$('.js-phone-link').forEach((a) => { a.href = SHOP.phoneHref; });
$$('.js-address').forEach((el) => { el.textContent = SHOP.address; });
$('#map').src = `https://www.google.com/maps?q=${encodeURIComponent(SHOP.mapsQuery)}&output=embed`;

$$('[data-insta-card]').forEach((el) => {
  el.outerHTML = `
    <a class="insta grain" href="${SHOP.instagram}" target="_blank" rel="noreferrer">
      <p class="eyebrow">Instagram</p>
      <p class="insta-title">Son kesimlerimizi<br>Instagram’da görün</p>
      <div class="insta-row"><span>${icon('instagram')} ${SHOP.instagramHandle}</span>${icon('arrow-right', 'arrow')}</div>
    </a>`;
});

$$('[data-contact-card]').forEach((el) => {
  el.outerHTML = `
    <div class="card card-pad">
      <p class="contact-title">${icon('scissors')} İletişim</p>
      <div class="contact-list">
        <a href="${SHOP.phoneHref}">${icon('phone')} ${SHOP.phone}</a>
        <a href="https://wa.me/${SHOP.whatsapp}" target="_blank" rel="noreferrer">${icon('message')} WhatsApp’tan yazın</a>
        <p>${icon('map-pin')} ${esc(SHOP.address)}</p>
      </div>
    </div>`;
});

/* ── Hizmetler ── */
let currentCat = 'all';
let showAll = false;

function renderChips() {
  $('#cat-chips').innerHTML = [{ id: 'all', name: 'Tümü' }, ...CATEGORIES]
    .map((c) => `<button class="chip ${c.id === currentCat ? 'active' : ''}" data-cat="${c.id}">${c.name}</button>`)
    .join('');
}

function renderServices() {
  const list = SERVICES.filter((s) => currentCat === 'all' || s.cat === currentCat);
  const visible = showAll || currentCat !== 'all' ? list : list.slice(0, 6);
  $('#service-list').innerHTML = visible.map((s) => `
    <div class="service">
      <div class="service-head"><h3>${s.name}</h3><span class="pill">${formatDuration(s.duration)}</span></div>
      <p>${s.desc}</p>
      <div class="service-foot">
        <span>${formatTL(s.price)}</span>
        <a class="round-btn" href="randevu.html?s=${s.id}" aria-label="${s.name} için randevu al">${icon('plus')}</a>
      </div>
    </div>`).join('');

  const btn = $('#toggle-all');
  btn.classList.toggle('hidden', !(currentCat === 'all' && list.length > 6));
  btn.textContent = showAll ? 'Daha az göster' : `Tüm hizmetler (${list.length})`;
}

$('#cat-chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  currentCat = b.dataset.cat;
  renderChips(); renderServices();
});
$('#toggle-all').addEventListener('click', () => { showAll = !showAll; renderServices(); });

/* ── Saatler ── */
function renderHours() {
  const { dow } = istanbulNow();
  $('#hours').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `
    <div class="table-row ${d === dow ? 'today' : ''}">
      <span>${d === dow ? icon('clock') : ''}${DAY_NAMES[d]}</span>
      <span class="${HOURS[d] ? '' : 'closed'}">${HOURS[d] ? `${HOURS[d][0]} – ${HOURS[d][1]}` : 'Kapalı'}</span>
    </div>`).join('');
}

/* ── Ustalar ── */
function renderTeam() {
  $('#team').innerHTML = BARBERS.map((b) => `
    <div class="card team">
      <div class="avatar">${b.name[0]}</div>
      <div>
        <p class="name">${b.name}</p>
        <p class="role">${b.title}</p>
        <p class="bio">${b.bio}</p>
      </div>
    </div>`).join('');
}

renderChips();
renderServices();
renderHours();
renderTeam();
renderOpenBadges();
renderFooter();
fillIcons();
setupReveal();
setInterval(renderOpenBadges, 60_000);
