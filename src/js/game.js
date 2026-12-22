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
    priceFrom: '',
    priceTo: '',
    discount: false,
    reviews: false,
    auto: false,
    accountFull: false,
    levelFrom: '',
    levelTo: '',
    ranks: new Set(),
    weaponsFrom: '',
    weaponsTo: '',
    mythicFrom: '',
    mythicTo: '',
    carsFrom: '',
    carsTo: '',
    metroLevelFrom: '',
    metroLevelTo: '',
    bindings: new Set(),
    metroLogin: '',
    metroTypes: new Set()
};

const UC_PRESETS = [10, 60, 120, 180, 325, 385, 660, 985, 1800, 3850, 8100, 16200];

function getPrice(p) {
    return Number(p.price ?? p.cost ?? 0) || 0;
}
function getOldPrice(p) {
    const old = Number(p.old_price ?? p.oldPrice ?? p.price_before ?? 0);
    return old > getPrice(p) ? old : 0;
}
function getDiscountPercent(p) {
    const price = getPrice(p);
    const old = getOldPrice(p);
    if (old > price && old > 0) return Math.round(((old - price) / old) * 100);
    return Number(p.discount ?? p.discount_percent ?? 0) || 0;
}
function getReviewsCount(p) {
    return Number(p.reviews_count ?? p.reviewsCount ?? p.rating_count ?? p.ratingCount ?? 0) || 0;
}
function getRating(p) {
    return Number(p.rating ?? p.rating_avg ?? 0) || 0;
}
function isAutoDelivery(p) {
    if (p.auto_delivery || p.autoDelivery || p.auto_issue || p.autoIssue || p.is_auto || p.isAuto) return true;
    const t = String(p.title || '').toLowerCase();
    return t.includes('автовыдач') || t.includes('моментально') || t.includes('⚡');
}
function extractUc(p) {
    if (p.uc_amount ?? p.ucAmount ?? p.amount_uc) {
        return Number(p.uc_amount ?? p.ucAmount ?? p.amount_uc) || 0;
    }
    const m = String(p.title || '').match(/(\d[\d\s]*)\s*uc/i);
    if (m) return Number(m[1].replace(/\s+/g, '')) || 0;
    return 0;
}
function getDeliveryTypes(p) {
    const t = String(p.title || '').toLowerCase();
    const types = [];
    if (t.includes('по id') || t.includes('id игрока') || t.includes('без входа')) types.push('id');
    if (t.includes('промокод') || t.includes('подарочн')) types.push('promo');
    if (t.includes('вход') || t.includes('аккаунт')) types.push('account');
    if (!types.length) types.push('id');
    return types;
}


const RANKS = ['Без ранга', 'Бронза', 'Серебро', 'Золото', 'Платина', 'Алмаз', 'Корона', 'AC', 'Ac-мастер', 'Ac-доминатор', 'Завоеватель'];
const BINDINGS = ['Google Play', 'Huawei', 'VK', 'Facebook', 'Другое'];
const METRO_TYPES = ['Комплекты', 'Оружие', 'Броня', 'Обвесы', 'Расходники', 'Письма', 'Рюкзаки', 'Другое'];

function isAccountCategory() {
    const key = String(currentCategory || '').toLowerCase();
    const title = String(currentCategoryTitle || '').toLowerCase();
    return key === 'accounts' || title.includes('аккаунт');
}

function isMetroCategory() {
    const key = String(currentCategory || '').toLowerCase();
    const title = String(currentCategoryTitle || '').toLowerCase();
    return title.includes('metro') || title.includes('метро');
}

function getAttributes(p) {
    if (!p) return {};
    if (p.attributes && typeof p.attributes === 'object') return p.attributes;
    if (typeof p.attributes === 'string') {
        try { return JSON.parse(p.attributes); } catch(e) { return {}; }
    }
    return {};
}

function num(v) {
    const n = Number(v);
    return isNaN(n) ? null : n;
}

function isUcCategory() {
    const key = String(currentCategory || '').toLowerCase();
    const title = String(currentCategoryTitle || '').toLowerCase();
    return key === 'items' || key === 'uc' || title.includes('uc') || title.includes('валют');
}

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
                iconEl.innerHTML = `<i class="${data.game.icon || 'fas fa-gamepad'}" style="font-size: 32px; color: #00e5ff; display:flex; justify-content:center; align-items:center; height:100%;"></i>`;
            }

            const catContainer = document.getElementById('gameCategories');
            const categories = data.categories || [];

            let html = `<button class="gs-segment active" data-cat="all" data-title="Все товары" onclick="filterCategory('all', this)">Все товары</button>`;
            categories.forEach(cat => {
                const title = cat.title || '';
                const t = title.toLowerCase();
                let catKey = t;
                if (t.includes('аккаунт')) catKey = 'accounts';
                else if (t.includes('uc') || t.includes('валют') || t.includes('монет') || t.includes('item')) catKey = 'items';
                else if (t.includes('буст')) catKey = 'boosts';
                else if (t.includes('услуг') || t.includes('ключ')) catKey = 'services';

                html += `<button class="gs-segment" data-cat="${escapeHTML(catKey)}" data-title="${escapeHTML(title)}" onclick="filterCategory('${escapeHTML(catKey)}', this)">${escapeHTML(title)}</button>`;
            });
            catContainer.innerHTML = html;
        }
    } catch (err) {
        console.error(err);
    }
}

async function loadProducts() {
    const grid = document.getElementById('gameProductsGrid');
    try {
        const res = await fetch(`/api/products?game=${gameId}`);
        const data = await res.json();
        allProducts = Array.isArray(data) ? data : (data.products || []);
        applyFiltersAndRender();
    } catch (err) {
        grid.innerHTML = '<div style="text-align: center; width: 100%; color: red;">Ошибка загрузки товаров</div>';
    }
}

function matchesCategory(p, catKey, catTitle) {
    if (catKey === 'all') return true;

    const fields = [
        p.category, p.category_title, p.categoryTitle,
        p.category_name, p.categoryName,
        p.category_id, p.categoryId, p.type
    ].filter(v => v !== undefined && v !== null).map(v => String(v).toLowerCase().trim());

    const key = String(catKey || '').toLowerCase();
    const title = String(catTitle || '').toLowerCase();

    const aliases = {
        items: ['items', 'item', 'uc', 'currency', 'валюта', 'донат'],
        accounts: ['accounts', 'account', 'аккаунт', 'аккаунты'],
        boosts: ['boosts', 'boost', 'буст', 'бусты'],
        services: ['services', 'service', 'услуги', 'услуга']
    };

    const targets = new Set();
    if (aliases[key]) aliases[key].forEach(x => targets.add(x));
    else targets.add(key);
    if (title) targets.add(title);

    return fields.some(f => Array.from(targets).some(t => f === t || f.includes(t)));
}

function getFilteredProducts() {
    let list = allProducts.slice();

    if (currentCategory !== 'all') {
        list = list.filter(p => matchesCategory(p, currentCategory, currentCategoryTitle));
    }

    const q = state.search.trim().toLowerCase();
    if (q) list = list.filter(p => String(p.title || '').toLowerCase().includes(q));


    if (isAccountCategory()) {
        const a = getAttributes(p);
        if (state.accountFull && !a.full_access) return false;
        const lvl = num(a.level);
        if (state.levelFrom !== '' && (lvl === null || lvl < Number(state.levelFrom))) return false;
        if (state.levelTo !== '' && (lvl === null || lvl > Number(state.levelTo))) return false;
        if (state.ranks.size > 0 && !state.ranks.has(a.rank)) return false;
        const w = num(a.weapons);
        if (state.weaponsFrom !== '' && (w === null || w < Number(state.weaponsFrom))) return false;
        if (state.weaponsTo !== '' && (w === null || w > Number(state.weaponsTo))) return false;
        const m = num(a.mythic_skins);
        if (state.mythicFrom !== '' && (m === null || m < Number(state.mythicFrom))) return false;
        if (state.mythicTo !== '' && (m === null || m > Number(state.mythicTo))) return false;
        const c = num(a.cars);
        if (state.carsFrom !== '' && (c === null || c < Number(state.carsFrom))) return false;
        if (state.carsTo !== '' && (c === null || c > Number(state.carsTo))) return false;
        const ml = num(a.metro_level);
        if (state.metroLevelFrom !== '' && (ml === null || ml < Number(state.metroLevelFrom))) return false;
        if (state.metroLevelTo !== '' && (ml === null || ml > Number(state.metroLevelTo))) return false;
        if (state.bindings.size > 0 && !state.bindings.has(a.binding)) return false;
    }

    if (isMetroCategory()) {
        const a = getAttributes(p);
        if (state.metroLogin === 'with' && !a.login) return false;
        if (state.metroLogin === 'without' && a.login) return false;
        if (state.metroTypes.size > 0 && !state.metroTypes.has(a.type)) return false;
    }

    // Кастомные фильтры — ТОЛЬКО для UC
    if (isUcCategory()) {
        if (state.delivery.size > 0) {
            list = list.filter(p => getDeliveryTypes(p).some(t => state.delivery.has(t)));
        }
        if (state.uc.size > 0) {
            list = list.filter(p => {
                const amount = extractUc(p);
                if (state.uc.has('other') && !UC_PRESETS.includes(amount)) return true;
                return state.uc.has(amount);
            });
        }
    }

    const from = state.priceFrom !== '' ? Number(state.priceFrom) : null;
    const to = state.priceTo !== '' ? Number(state.priceTo) : null;
    if (from !== null && !isNaN(from)) list = list.filter(p => getPrice(p) >= from);
    if (to !== null && !isNaN(to)) list = list.filter(p => getPrice(p) <= to);

    if (state.discount) list = list.filter(p => getDiscountPercent(p) > 0);
    if (state.reviews) list = list.filter(p => getReviewsCount(p) > 0);
    if (state.auto) list = list.filter(p => isAutoDelivery(p));

    if (currentSort === 'price') {
        list.sort((a, b) => sortAsc ? getPrice(a) - getPrice(b) : getPrice(b) - getPrice(a));
    } else if (currentSort === 'discount') {
        list.sort((a, b) => getDiscountPercent(b) - getDiscountPercent(a));
    } else if (currentSort === 'reviews') {
        list.sort((a, b) => (getReviewsCount(b) - getReviewsCount(a)) || (getRating(b) - getRating(a)));
    }

    return list;
}

function pluralProducts(n) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return 'товар';
    if ([2,3,4].includes(mod10) && ![12,13,14].includes(mod100)) return 'товара';
    return 'товаров';
}

function applyFiltersAndRender() {
    const grid = document.getElementById('gameProductsGrid');
    const totalEl = document.getElementById('gsTotal');
    const products = getFilteredProducts();

    totalEl.textContent = `Всего ${products.length} ${pluralProducts(products.length)}`;

    if (products.length === 0) {
        grid.innerHTML = `<div style="text-align: center; width: 100%; color: #888; padding: 40px;">В этой категории пока нет товаров</div>`;
        return;
    }

    grid.innerHTML = products.map(p => {
        const price = getPrice(p);
        const discount = getDiscountPercent(p);
        const auto = isAutoDelivery(p);
        const reviews = getReviewsCount(p);

        return `
            <a href="/product.html?id=${p.id}" class="product-card" style="text-decoration:none;">
                <div class="product-image-main" style="position:relative;">
                    ${p.images && p.images.length > 0
                        ? `<img src="${p.images[0].url}" alt="">`
                        : `<div style="height:100%; display:flex; align-items:center; justify-content:center; color:#333;"><i class="fas fa-box" style="font-size:40px;"></i></div>`
                    }
                    ${auto ? `<span style="position:absolute; top:8px; right:8px; background:linear-gradient(135deg,#a855f7,#ec4899); color:#fff; font-size:11px; font-weight:700; padding:4px 8px; border-radius:8px;"><i class="fas fa-bolt"></i> Автовыдача</span>` : ''}
                </div>
                <div class="product-title">${escapeHTML(p.title)}</div>
                <div class="product-price" style="display:flex; align-items: center; gap:6px; flex-wrap:wrap;">
                    <span class="price-value" style="color:#10b981; font-weight:800;">${formatPrice(price)}</span>
                    ${discount > 0 ? `<span style="background:#059669; color:#fff; font-size:11px; font-weight:700; padding:2px 6px; border-radius:6px;">-${discount}%</span>` : ''}
                </div>
                ${reviews > 0 ? `<div style="color:#00e5ff; font-size:12px; margin-top:4px;">★ ${reviews} отзывов</div>` : ''}
            </a>
        `;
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

function renderUcChips() {
    const container = document.getElementById('gsUcChips');
    container.innerHTML = UC_PRESETS.map(amount =>
        `<button type="button" class="gs-chip ${state.uc.has(amount) ? 'active' : ''}" data-uc="${amount}">${amount} UC</button>`
    ).join('') + `<button type="button" class="gs-chip ${state.uc.has('other') ? 'active' : ''}" data-uc="other">Другое</button>`;
}

function updateSheetSections() {
    const uc = isUcCategory();
    const acc = isAccountCategory();
    const metro = isMetroCategory();
    document.getElementById('gsUcBlock').classList.toggle('hidden', !uc);
    document.getElementById('gsAccountBlock')?.classList.toggle('hidden', !acc);
    document.getElementById('gsMetroBlock')?.classList.toggle('hidden', !metro);
    document.getElementById('gsSheetTitle').textContent = acc ? 'Аккаунты' : (metro ? 'Metro Royale' : (uc ? 'UC · Фильтры' : 'Фильтры'));
}

function updateFilterBadge() {
    let count = 0;
    if (isUcCategory()) count += state.delivery.size + state.uc.size;
    if (state.priceFrom !== '') count++;
    if (state.priceTo !== '') count++;
    if (state.discount) count++;
    if (state.reviews) count++;
    if (state.auto) count++;

    const badge = document.getElementById('gsFilterBadge');
    const btn = document.getElementById('gsOpenFilters');
    if (count > 0) {
        badge.textContent = count;
        badge.classList.add('show');
        btn.classList.add('active');
    } else {
        badge.classList.remove('show');
        btn.classList.remove('active');
    }
}

function updateApplyButtonLabel() {
    const applyBtn = document.getElementById('gsApplyFilters');
    const count = getFilteredProducts().length;
    applyBtn.textContent = `Показать ${count} ${pluralProducts(count)}`;
}

function initControls() {
    document.getElementById('gsSearch').addEventListener('input', (e) => {
        state.search = e.target.value;
        applyFiltersAndRender();
    });

    document.querySelectorAll('.gs-sort-pill').forEach(btn => {
        btn.addEventListener('click', () => {
            const sort = btn.dataset.sort;
            if (sort === 'price' && currentSort === 'price') sortAsc = !sortAsc;
            else {
                currentSort = sort;
                if (sort === 'price') sortAsc = true;
            }
            document.querySelectorAll('.gs-sort-pill').forEach(b => {
                b.classList.remove('active');
                const arrow = b.querySelector('.arrow');
                if (arrow) arrow.textContent = '↕';
            });
            btn.classList.add('active');
            if (sort === 'price') {
                const arrow = btn.querySelector('.arrow');
                if (arrow) arrow.textContent = sortAsc ? '↑' : '↓';
            }
            applyFiltersAndRender();
        });
    });

    const overlay = document.getElementById('gsSheetOverlay');
    const sheet = document.getElementById('gsSheet');
    const openBtn = document.getElementById('gsOpenFilters');
    const closeBtn = document.getElementById('gsCloseFilters');
    const resetBtn = document.getElementById('gsResetFilters');
    const applyBtn = document.getElementById('gsApplyFilters');

    const openSheet = () => {
        updateSheetSections();
        renderUcChips();
        updateApplyButtonLabel();
        overlay.classList.add('open');
        sheet.classList.add('open');
        document.body.style.overflow = 'hidden';
    };
    const closeSheet = () => {
        overlay.classList.remove('open');
        sheet.classList.remove('open');
        document.body.style.overflow = '';
    };

    openBtn.addEventListener('click', openSheet);
    closeBtn.addEventListener('click', closeSheet);
    overlay.addEventListener('click', closeSheet);

    document.querySelectorAll('.gs-option-row[data-delivery]').forEach(row => {
        row.addEventListener('click', () => {
            const key = row.dataset.delivery;
            if (state.delivery.has(key)) state.delivery.delete(key);
            else state.delivery.add(key);
            row.classList.toggle('checked');
            updateApplyButtonLabel();
        });
    });

    document.querySelectorAll('.gs-option-row[data-toggle]').forEach(row => {
        row.addEventListener('click', () => {
            const key = row.dataset.toggle;
            state[key] = !state[key];
            row.classList.toggle('checked', state[key]);
            updateApplyButtonLabel();
        });
    });

    document.getElementById('gsUcChips').addEventListener('click', (e) => {
        const chip = e.target.closest('.gs-chip');
        if (!chip) return;
        const val = chip.dataset.uc;
        const key = val === 'other' ? 'other' : Number(val);
        if (state.uc.has(key)) state.uc.delete(key);
        else state.uc.add(key);
        chip.classList.toggle('active');
        updateApplyButtonLabel();
    });

    document.getElementById('gsPriceFrom').addEventListener('input', (e) => {
        state.priceFrom = e.target.value;
        updateApplyButtonLabel();
    });
    document.getElementById('gsPriceTo').addEventListener('input', (e) => {
        state.priceTo = e.target.value;
        updateApplyButtonLabel();
    });

    resetBtn.addEventListener('click', () => {
        state.search = '';
        state.delivery.clear();
        state.uc.clear();
        state.priceFrom = '';
        state.priceTo = '';
        state.discount = false;
        state.reviews = false;
        state.auto = false;

        document.getElementById('gsSearch').value = '';
        document.getElementById('gsPriceFrom').value = '';
        document.getElementById('gsPriceTo').value = '';
        document.querySelectorAll('.gs-option-row').forEach(r => r.classList.remove('checked'));
        document.querySelectorAll('.gs-chips .gs-chip').forEach(c => c.classList.remove('active'));
        renderUcChips();
        updateApplyButtonLabel();
    });

    
    // Чипы Рангов
    function renderRanksChips() {
        const el = document.getElementById('gsRanksChips');
        if (!el) return;
        el.innerHTML = RANKS.map(r => `<button type="button" class="gs-chip ${state.ranks.has(r) ? 'active' : ''}" data-rank="${r}">${r}</button>`).join('');
    }
    function renderBindingsChips() {
        const el = document.getElementById('gsBindingsChips');
        if (!el) return;
        el.innerHTML = BINDINGS.map(r => `<button type="button" class="gs-chip ${state.bindings.has(r) ? 'active' : ''}" data-binding="${r}">${r}</button>`).join('');
    }
    function renderMetroTypesChips() {
        const el = document.getElementById('gsMetroTypesChips');
        if (!el) return;
        el.innerHTML = METRO_TYPES.map(r => `<button type="button" class="gs-chip ${state.metroTypes.has(r) ? 'active' : ''}" data-metro-type="${r}">${r}</button>`).join('');
    }
    renderRanksChips(); renderBindingsChips(); renderMetroTypesChips();

    // Обработчики чипов
    document.getElementById('gsRanksChips')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.gs-chip'); if (!chip) return;
        const r = chip.dataset.rank;
        if (state.ranks.has(r)) state.ranks.delete(r); else state.ranks.add(r);
        chip.classList.toggle('active');
        updateApplyButtonLabel();
    });
    document.getElementById('gsBindingsChips')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.gs-chip'); if (!chip) return;
        const r = chip.dataset.binding;
        if (state.bindings.has(r)) state.bindings.delete(r); else state.bindings.add(r);
        chip.classList.toggle('active');
        updateApplyButtonLabel();
    });
    document.getElementById('gsMetroTypesChips')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.gs-chip'); if (!chip) return;
        const r = chip.dataset.metroType;
        if (state.metroTypes.has(r)) state.metroTypes.delete(r); else state.metroTypes.add(r);
        chip.classList.toggle('active');
        updateApplyButtonLabel();
    });

    // Тумблеры аккаунтов
    document.querySelectorAll('.gs-option-row[data-account-toggle]').forEach(row => {
        row.addEventListener('click', () => {
            const key = row.dataset.accountToggle;
            if (key === 'full') state.accountFull = !state.accountFull;
            row.classList.toggle('checked', state.accountFull);
            updateApplyButtonLabel();
        });
    });

    // Тумблеры Metro
    document.querySelectorAll('.gs-option-row[data-metro-toggle]').forEach(row => {
        row.addEventListener('click', () => {
            const key = row.dataset.metroToggle;
            const isWith = key === 'withLogin';
            const current = state.metroLogin;
            const next = isWith ? (current === 'with' ? '' : 'with') : (current === 'without' ? '' : 'without');
            state.metroLogin = next;
            document.querySelectorAll('.gs-option-row[data-metro-toggle]').forEach(r2 => {
                const k2 = r2.dataset.metroToggle;
                r2.classList.toggle('checked', (k2 === 'withLogin' && next === 'with') || (k2 === 'withoutLogin' && next === 'without'));
            });
            updateApplyButtonLabel();
        });
    });

    // Поля диапазонов
    const bindRange = (id, key) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', (e) => { state[key] = e.target.value; updateApplyButtonLabel(); });
    };
    bindRange('gsLevelFrom','levelFrom'); bindRange('gsLevelTo','levelTo');
    bindRange('gsWeaponsFrom','weaponsFrom'); bindRange('gsWeaponsTo','weaponsTo');
    bindRange('gsMythicFrom','mythicFrom'); bindRange('gsMythicTo','mythicTo');
    bindRange('gsCarsFrom','carsFrom'); bindRange('gsCarsTo','carsTo');
    bindRange('gsMetroLevelFrom','metroLevelFrom'); bindRange('gsMetroLevelTo','metroLevelTo');

    applyBtn.addEventListener('click', () => {
        updateFilterBadge();
        applyFiltersAndRender();
        closeSheet();
    });
}

initControls();
loadGameData();
loadProducts();
