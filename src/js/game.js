import '/src/js/auth.js';
import '/src/js/nav.js';
import { escapeHTML, formatPrice } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const gameId = urlParams.get('id');
if (!gameId) window.location.href = '/';

let currentCategory = 'all';
let currentCategoryTitle = 'Все товары';
let allProducts = [];
let currentSort = 'default';
let sortAsc = true;

const state = {
  search: '',
  delivery: new Set(),
  uc: new Set(),
  accountFull: false,
  levelFrom: '', levelTo: '',
  ranks: new Set(),
  weaponsFrom: '', weaponsTo: '',
  mythicFrom: '', mythicTo: '',
  carsFrom: '', carsTo: '',
  metroLevelFrom: '', metroLevelTo: '',
  bindings: new Set(),
  metroLogin: '',
  metroTypes: new Set(),
  priceFrom: '', priceTo: '',
  discount: false, reviews: false, auto: false
};

const UC_PRESETS = [10,60,120,180,325,355,360,385,660,720,960,985,1045,1320,1800,1920,1950,2125,2460,3850,4000,4510,5650,8100,8400,15200,16200,16800,24300,32400,33600,40500,42000,81000,84000];
const RANKS = ['Без ранга','Бронза','Серебро','Золото','Платина','Алмаз','Корона','AC','Ac-мастер','Ac-доминатор','Завоеватель'];
const BINDINGS = ['Google Play','Huawei','VK','Facebook','Другое'];
const METRO_TYPES = ['Комплекты','Оружие','Броня','Обвесы','Расходники','Письма','Рюкзаки','Другое'];

function getPrice(p) { return Number(p.price ?? p.cost ?? 0) || 0; }
function getOldPrice(p) { const old = Number(p.old_price ?? p.oldPrice ?? 0); return old > getPrice(p) ? old : 0; }
function getDiscountPercent(p) { const price = getPrice(p), old = getOldPrice(p); if (old > price && old > 0) return Math.round(((old - price) / old) * 100); return Number(p.discount ?? p.discount_percent ?? 0) || 0; }
function getReviewsCount(p) { return Number(p.reviews_count ?? p.reviewsCount ?? p.rating_count ?? p.ratingCount ?? 0) || 0; }
function getRating(p) { return Number(p.rating ?? p.rating_avg ?? 0) || 0; }
function isAutoDelivery(p) { if (p.auto_delivery || p.autoDelivery || p.auto_issue || p.is_auto || p.isAuto) return true; const t = String(p.title || '').toLowerCase(); return t.includes('автовыдач') || t.includes('моментально') || t.includes('⚡'); }
function extractUc(p) { if (p.uc_amount ?? p.ucAmount) return Number(p.uc_amount ?? p.ucAmount) || 0; const m = String(p.title || '').match(/(\d[\d\s]*)\s*uc/i); return m ? Number(m[1].replace(/\s+/g, '')) || 0 : 0; }
function getAttributes(p) {
  if (!p) return {};
  if (p.attributes && typeof p.attributes === 'object') return p.attributes;
  if (typeof p.attributes === 'string' && p.attributes.trim()) {
    try { return JSON.parse(p.attributes); } catch(e) { return {}; }
  }
  return {};
}
function numOrNull(v) { if (v === '' || v === null || v === undefined) return null; const n = Number(v); return isNaN(n) ? null : n; }

function getCategoryType(catKey, catTitle) {
  const k = String(catKey || '').toLowerCase();
  const t = String(catTitle || '').toLowerCase();
  if (k === 'all') return 'all';
  if (k === 'items' || k === 'uc' || k.includes('uc') || t.includes('uc') || t.includes('валют') || t.includes('донат')) return 'uc';
  if (k === 'accounts' || k === 'account' || t.includes('аккаунт')) return 'accounts';
  if (k === 'metro' || t.includes('metro') || t.includes('метро')) return 'metro';
  return 'other';
}
function isUcCategory() { return getCategoryType(currentCategory, currentCategoryTitle) === 'uc'; }
function isAccountCategory() { return getCategoryType(currentCategory, currentCategoryTitle) === 'accounts'; }
function isMetroCategory() { return getCategoryType(currentCategory, currentCategoryTitle) === 'metro'; }

async function loadGameData() {
  try {
    const res = await fetch(`/api/games/${gameId}/categories`);
    const data = await res.json();
    if (data.game) {
      document.getElementById('gameTitle').textContent = data.game.name;
      const iconEl = document.getElementById('gameIcon');
      if (data.game.icon && (data.game.icon.includes('http') || data.game.icon.startsWith('/'))) {
        iconEl.innerHTML = `<img src="${data.game.icon}">`;
      } else {
        iconEl.innerHTML = `<i class="${data.game.icon || 'fas fa-gamepad'}" style="font-size:32px;color:#00e5ff;display:flex;justify-content:center;align-items:center;height:100%;"></i>`;
      }
      const catContainer = document.getElementById('gameCategories');
      const categories = data.categories || [];
      let html = `<button class="gs-segment active" data-cat="all" data-title="Все товары" onclick="filterCategory('all', this)">Все товары</button>`;
      categories.forEach(cat => {
        const title = cat.title || cat.name || 'Категория';
        const t = title.toLowerCase();
        let catKey = t;
        if (t.includes('аккаунт')) catKey = 'accounts';
        else if (t.includes('uc') || t.includes('валют') || t.includes('монет')) catKey = 'items';
        else if (t.includes('metro') || t.includes('метро')) catKey = 'metro';
        else if (t.includes('буст')) catKey = 'boosts';
        else if (t.includes('услуг') || t.includes('ключ')) catKey = 'services';
        html += `<button class="gs-segment" data-cat="${escapeHTML(catKey)}" data-title="${escapeHTML(title)}" onclick="filterCategory('${escapeHTML(catKey)}', this)">${escapeHTML(title)}</button>`;
      });
      catContainer.innerHTML = html;
    }
  } catch (err) { console.error(err); }
}

async function loadProducts() {
  const grid = document.getElementById('gameProductsGrid');
  try {
    const res = await fetch(`/api/products?game=${gameId}`);
    const data = await res.json();
    allProducts = Array.isArray(data) ? data : (data.products || []);
    applyFiltersAndRender();
  } catch (err) {
    grid.innerHTML = '<div style="text-align:center;width:100%;color:red;">Ошибка загрузки товаров</div>';
  }
}

function matchesCategory(p, catKey, catTitle) {
  if (catKey === 'all') return true;
  const type = getCategoryType(catKey, catTitle);
  const fields = [p.category, p.category_title, p.categoryTitle, p.subcategory].filter(Boolean).map(v => String(v).toLowerCase().trim());
  const title = String(p.title || '').toLowerCase();
  const attrs = getAttributes(p);
  if (type === 'uc') return fields.some(f => f === 'items' || f === 'uc' || f.includes('uc') || f.includes('валют') || f.includes('донат')) || title.includes('uc') || extractUc(p) > 0;
  if (type === 'accounts') return fields.some(f => f === 'accounts' || f === 'account' || f.includes('аккаунт')) || title.includes('аккаунт');
  if (type === 'metro') return fields.some(f => f === 'metro' || f.includes('metro') || f.includes('метро')) || title.includes('metro') || title.includes('метро') || attrs.type;
  return fields.some(f => f === String(catKey).toLowerCase() || f === String(catTitle || '').toLowerCase());
}

function getDeliveryTypes(p) {
  const raw = String(p.transfer_type || '').toLowerCase();
  const t = String(p.title || '').toLowerCase();
  const types = [];
  if (raw === 'id' || raw === 'promo' || raw === 'ingame') types.push(raw);
  else {
    if (t.includes('по id') || t.includes('id игрока') || t.includes('без входа')) types.push('id');
    if (t.includes('промокод') || t.includes('подарочн')) types.push('promo');
    if (t.includes('вход') || t.includes('аккаунт') || t.includes('магазин')) types.push('ingame');
    if (!types.length) types.push('id');
  }
  return types;
}

function getFilteredProducts() {
  let list = allProducts.slice();
  if (currentCategory !== 'all') list = list.filter(p => matchesCategory(p, currentCategory, currentCategoryTitle));
  const q = state.search.trim().toLowerCase();
  if (q) list = list.filter(p => String(p.title || '').toLowerCase().includes(q) || String(p.description || '').toLowerCase().includes(q));

  if (isUcCategory()) {
    if (state.delivery.size > 0) list = list.filter(p => getDeliveryTypes(p).some(t => state.delivery.has(t)));
    if (state.uc.size > 0) list = list.filter(p => {
      const amount = extractUc(p);
      if (state.uc.has('other') && !UC_PRESETS.includes(amount)) return true;
      return state.uc.has(amount);
    });
  }

  if (isAccountCategory()) {
    list = list.filter(p => {
      const a = getAttributes(p);
      const fullAccess = p.transfer_type === 'full' || a.full_access === true || a.full_access === 1 || a.full_access === 'true';
      if (state.accountFull && !fullAccess) return false;
      const lvl = numOrNull(a.level);
      if (state.levelFrom !== '' && (lvl === null || lvl < Number(state.levelFrom))) return false;
      if (state.levelTo !== '' && (lvl === null || lvl > Number(state.levelTo))) return false;
      if (state.ranks.size > 0 && !state.ranks.has(a.rank)) return false;
      const w = numOrNull(a.weapons);
      if (state.weaponsFrom !== '' && (w === null || w < Number(state.weaponsFrom))) return false;
      if (state.weaponsTo !== '' && (w === null || w > Number(state.weaponsTo))) return false;
      const m = numOrNull(a.mythic_skins);
      if (state.mythicFrom !== '' && (m === null || m < Number(state.mythicFrom))) return false;
      if (state.mythicTo !== '' && (m === null || m > Number(state.mythicTo))) return false;
      const c = numOrNull(a.cars);
      if (state.carsFrom !== '' && (c === null || c < Number(state.carsFrom))) return false;
      if (state.carsTo !== '' && (c === null || c > Number(state.carsTo))) return false;
      const ml = numOrNull(a.metro_level);
      if (state.metroLevelFrom !== '' && (ml === null || ml < Number(state.metroLevelFrom))) return false;
      if (state.metroLevelTo !== '' && (ml === null || ml > Number(state.metroLevelTo))) return false;
      if (state.bindings.size > 0 && !state.bindings.has(a.binding)) return false;
      return true;
    });
  }

  if (isMetroCategory()) {
    list = list.filter(p => {
      const a = getAttributes(p);
      const hasLogin = p.transfer_type === 'metro_with' || a.login === true || a.login === 1 || a.login === 'true';
      if (state.metroLogin === 'with' && !hasLogin) return false;
      if (state.metroLogin === 'without' && hasLogin) return false;
      if (state.metroTypes.size > 0 && !state.metroTypes.has(a.type)) return false;
      return true;
    });
  }

  const from = state.priceFrom !== '' ? Number(state.priceFrom) : null;
  const to = state.priceTo !== '' ? Number(state.priceTo) : null;
  if (from !== null && !isNaN(from)) list = list.filter(p => getPrice(p) >= from);
  if (to !== null && !isNaN(to)) list = list.filter(p => getPrice(p) <= to);

  if (state.discount) list = list.filter(p => getDiscountPercent(p) > 0);
  if (state.reviews) list = list.filter(p => getReviewsCount(p) > 0);
  if (state.auto) list = list.filter(p => isAutoDelivery(p));

  if (currentSort === 'price') list.sort((a, b) => sortAsc ? getPrice(a) - getPrice(b) : getPrice(b) - getPrice(a));
  else if (currentSort === 'discount') list.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
  else if (currentSort === 'reviews') list.sort((a, b) => (getReviewsCount(b) - getReviewsCount(a)) || (getRating(b) - getRating(a)));

  return list;
}

function pluralProducts(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'товар';
  if ([2,3,4].includes(m10) && ![12,13,14].includes(m100)) return 'товара';
  return 'товаров';
}

function applyFiltersAndRender() {
  const grid = document.getElementById('gameProductsGrid');
  const totalEl = document.getElementById('gsTotal');
  const products = getFilteredProducts();
  totalEl.textContent = `Всего ${products.length} ${pluralProducts(products.length)}`;
  if (products.length === 0) {
    grid.innerHTML = `<div style="text-align:center;width:100%;color:#888;padding:40px;">В этой категории пока нет товаров</div>`;
    return;
  }
  grid.innerHTML = products.map(p => {
    const price = getPrice(p);
    const oldPrice = getOldPrice(p);
    const discount = getDiscountPercent(p);
    const auto = isAutoDelivery(p);
    const reviews = getReviewsCount(p);
    return `
      <a href="/product.html?id=${p.id}" class="product-card" style="text-decoration:none;">
        <div class="product-image-main" style="position:relative;">
          ${p.images && p.images.length > 0 ? `<img src="${p.images[0].url}" alt="">` : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#333;"><i class="fas fa-box" style="font-size:40px;"></i></div>`}
          ${auto ? `<span style="position:absolute;top:8px;right:8px;background:linear-gradient(135deg,#a855f7,#ec4899);color:#fff;font-size:11px;font-weight:700;padding:4px 8px;border-radius:8px;"><i class="fas fa-bolt"></i> Автовыдача</span>` : ''}
        </div>
        <div class="product-title">${escapeHTML(p.title)}</div>
        <div class="product-price" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="price-value" style="color:#10b981;font-weight:800;">${formatPrice(price)}</span>
          ${oldPrice > price ? `<span style="color:#64748b;text-decoration:line-through;font-size:12px;">${formatPrice(oldPrice)}</span>` : ''}
          ${discount > 0 ? `<span style="background:#059669;color:#fff;font-size:11px;font-weight:700;padding:2px 6px;border-radius:6px;">-${discount}%</span>` : ''}
        </div>
        ${reviews > 0 ? `<div style="color:#00e5ff;font-size:12px;margin-top:4px;">★ ${reviews} отзывов</div>` : ''}
      </a>`;
  }).join('');
}

window.filterCategory = (catId, btn) => {
  currentCategory = catId;
  currentCategoryTitle = btn.dataset.title || btn.textContent.trim();
  document.querySelectorAll('#gameCategories .gs-segment').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  updateSheetSections();
  applyFiltersAndRender();
};

function updateSheetSections() {
  const uc = isUcCategory(), acc = isAccountCategory(), metro = isMetroCategory();
  document.getElementById('gsUcBlock').classList.toggle('hidden', !uc);
  document.getElementById('gsAccountBlock').classList.toggle('hidden', !acc);
  document.getElementById('gsMetroBlock').classList.toggle('hidden', !metro);
  document.getElementById('gsSheetTitle').textContent = acc ? 'Аккаунты' : (metro ? 'Metro Royale' : (uc ? 'UC · Фильтры' : 'Фильтры'));
}

function renderUcChips() {
  const c = document.getElementById('gsUcChips');
  c.innerHTML = UC_PRESETS.map(a => `<button type="button" class="gs-chip ${state.uc.has(a)?'active':''}" data-uc="${a}">${a} UC</button>`).join('') + `<button type="button" class="gs-chip ${state.uc.has('other')?'active':''}" data-uc="other">Другое</button>`;
}
function renderRanksChips() {
  const el = document.getElementById('gsRanksChips');
  if (el) el.innerHTML = RANKS.map(r => `<button type="button" class="gs-chip ${state.ranks.has(r)?'active':''}" data-rank="${r}">${r}</button>`).join('');
}
function renderBindingsChips() {
  const el = document.getElementById('gsBindingsChips');
  if (el) el.innerHTML = BINDINGS.map(b => `<button type="button" class="gs-chip ${state.bindings.has(b)?'active':''}" data-binding="${b}">${b}</button>`).join('');
}
function renderMetroTypesChips() {
  const el = document.getElementById('gsMetroTypesChips');
  if (el) el.innerHTML = METRO_TYPES.map(t => `<button type="button" class="gs-chip ${state.metroTypes.has(t)?'active':''}" data-metro-type="${t}">${t}</button>`).join('');
}

function updateFilterBadge() {
  let count = 0;
  if (isUcCategory()) count += state.delivery.size + state.uc.size;
  if (isAccountCategory()) {
    if (state.accountFull) count++;
    if (state.levelFrom !== '') count++; if (state.levelTo !== '') count++;
    count += state.ranks.size + state.bindings.size;
    if (state.weaponsFrom !== '') count++; if (state.weaponsTo !== '') count++;
    if (state.mythicFrom !== '') count++; if (state.mythicTo !== '') count++;
    if (state.carsFrom !== '') count++; if (state.carsTo !== '') count++;
    if (state.metroLevelFrom !== '') count++; if (state.metroLevelTo !== '') count++;
  }
  if (isMetroCategory()) { if (state.metroLogin) count++; count += state.metroTypes.size; }
  if (state.priceFrom !== '') count++; if (state.priceTo !== '') count++;
  if (state.discount) count++; if (state.reviews) count++; if (state.auto) count++;
  const badge = document.getElementById('gsFilterBadge'), btn = document.getElementById('gsOpenFilters');
  badge.textContent = count;
  badge.classList.toggle('show', count > 0);
  btn.classList.toggle('active', count > 0);
}

function updateApplyButtonLabel() {
  const btn = document.getElementById('gsApplyFilters');
  if (!btn) return;
  const n = getFilteredProducts().length;
  btn.textContent = `Показать ${n} ${pluralProducts(n)}`;
}

function initControls() {
  document.getElementById('gsSearch').addEventListener('input', e => { state.search = e.target.value; applyFiltersAndRender(); });
  document.querySelectorAll('.gs-sort-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      const sort = btn.dataset.sort;
      if (sort === 'price' && currentSort === 'price') sortAsc = !sortAsc;
      else { currentSort = sort; if (sort === 'price') sortAsc = true; }
      document.querySelectorAll('.gs-sort-pill').forEach(b => {
        b.classList.remove('active');
        const a = b.querySelector('.arrow'); if (a) a.textContent = '↕';
      });
      btn.classList.add('active');
      if (sort === 'price') { const a = btn.querySelector('.arrow'); if (a) a.textContent = sortAsc ? '↑' : '↓'; }
      applyFiltersAndRender();
    });
  });

  const overlay = document.getElementById('gsSheetOverlay'), sheet = document.getElementById('gsSheet');
  const openBtn = document.getElementById('gsOpenFilters'), closeBtn = document.getElementById('gsCloseFilters'), resetBtn = document.getElementById('gsResetFilters'), applyBtn = document.getElementById('gsApplyFilters');
  const openSheet = () => { updateSheetSections(); renderUcChips(); renderRanksChips(); renderBindingsChips(); renderMetroTypesChips(); updateApplyButtonLabel(); overlay.classList.add('open'); sheet.classList.add('open'); document.body.style.overflow = 'hidden'; };
  const closeSheet = () => { overlay.classList.remove('open'); sheet.classList.remove('open'); document.body.style.overflow = ''; };
  openBtn.onclick = openSheet; closeBtn.onclick = closeSheet; overlay.onclick = closeSheet;

  document.getElementById('gsRanksChips')?.addEventListener('click', e => { const c = e.target.closest('.gs-chip'); if (!c) return; const r = c.dataset.rank; state.ranks.has(r) ? state.ranks.delete(r) : state.ranks.add(r); c.classList.toggle('active'); updateApplyButtonLabel(); });
  document.getElementById('gsBindingsChips')?.addEventListener('click', e => { const c = e.target.closest('.gs-chip'); if (!c) return; const b = c.dataset.binding; state.bindings.has(b) ? state.bindings.delete(b) : state.bindings.add(b); c.classList.toggle('active'); updateApplyButtonLabel(); });
  document.getElementById('gsMetroTypesChips')?.addEventListener('click', e => { const c = e.target.closest('.gs-chip'); if (!c) return; const t = c.dataset.metroType; state.metroTypes.has(t) ? state.metroTypes.delete(t) : state.metroTypes.add(t); c.classList.toggle('active'); updateApplyButtonLabel(); });
  document.getElementById('gsUcChips')?.addEventListener('click', e => { const c = e.target.closest('.gs-chip'); if (!c) return; const v = c.dataset.uc; const k = v === 'other' ? 'other' : Number(v); state.uc.has(k) ? state.uc.delete(k) : state.uc.add(k); c.classList.toggle('active'); updateApplyButtonLabel(); });

  document.querySelectorAll('.gs-option-row[data-delivery]').forEach(row => row.addEventListener('click', () => { const k = row.dataset.delivery; state.delivery.has(k) ? state.delivery.delete(k) : state.delivery.add(k); row.classList.toggle('checked'); updateApplyButtonLabel(); }));
  document.querySelectorAll('.gs-option-row[data-account-toggle]').forEach(row => row.addEventListener('click', () => { state.accountFull = !state.accountFull; row.classList.toggle('checked', state.accountFull); updateApplyButtonLabel(); }));
  document.querySelectorAll('.gs-option-row[data-metro-toggle]').forEach(row => row.addEventListener('click', () => { const k = row.dataset.metroToggle; const next = k === 'withLogin' ? (state.metroLogin === 'with' ? '' : 'with') : (state.metroLogin === 'without' ? '' : 'without'); state.metroLogin = next; document.querySelectorAll('.gs-option-row[data-metro-toggle]').forEach(r2 => { const k2 = r2.dataset.metroToggle; r2.classList.toggle('checked', (k2 === 'withLogin' && next === 'with') || (k2 === 'withoutLogin' && next === 'without')); }); updateApplyButtonLabel(); }));
  document.querySelectorAll('.gs-option-row[data-toggle]').forEach(row => row.addEventListener('click', () => { const k = row.dataset.toggle; state[k] = !state[k]; row.classList.toggle('checked', state[k]); updateApplyButtonLabel(); }));

  const bindRange = (id, key) => { const el = document.getElementById(id); if (el) el.addEventListener('input', e => { state[key] = e.target.value; updateApplyButtonLabel(); }); };
  bindRange('gsLevelFrom','levelFrom'); bindRange('gsLevelTo','levelTo'); bindRange('gsWeaponsFrom','weaponsFrom'); bindRange('gsWeaponsTo','weaponsTo'); bindRange('gsMythicFrom','mythicFrom'); bindRange('gsMythicTo','mythicTo'); bindRange('gsCarsFrom','carsFrom'); bindRange('gsCarsTo','carsTo'); bindRange('gsMetroLevelFrom','metroLevelFrom'); bindRange('gsMetroLevelTo','metroLevelTo'); bindRange('gsPriceFrom','priceFrom'); bindRange('gsPriceTo','priceTo');

  resetBtn.onclick = () => {
    state.search = ''; state.delivery.clear(); state.uc.clear(); state.accountFull = false;
    state.levelFrom=''; state.levelTo=''; state.ranks.clear(); state.weaponsFrom=''; state.weaponsTo='';
    state.mythicFrom=''; state.mythicTo=''; state.carsFrom=''; state.carsTo='';
    state.metroLevelFrom=''; state.metroLevelTo=''; state.bindings.clear();
    state.metroLogin=''; state.metroTypes.clear();
    state.priceFrom=''; state.priceTo=''; state.discount=false; state.reviews=false; state.auto=false;
    document.getElementById('gsSearch').value = '';
    ['gsLevelFrom','gsLevelTo','gsWeaponsFrom','gsWeaponsTo','gsMythicFrom','gsMythicTo','gsCarsFrom','gsCarsTo','gsMetroLevelFrom','gsMetroLevelTo','gsPriceFrom','gsPriceTo'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    document.querySelectorAll('.gs-option-row').forEach(r => r.classList.remove('checked'));
    document.querySelectorAll('.gs-chips .gs-chip').forEach(c => c.classList.remove('active'));
    renderUcChips(); renderRanksChips(); renderBindingsChips(); renderMetroTypesChips(); updateApplyButtonLabel();
  };

  applyBtn.onclick = () => { updateFilterBadge(); applyFiltersAndRender(); closeSheet(); };
}

initControls();
loadGameData();
loadProducts();
