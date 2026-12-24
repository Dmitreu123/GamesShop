import { renderHomeExtras } from './home-extras.js';
import { api } from './api.js';
import './auth.js';
import './nav.js';
import { initCart, addToCart, getCart } from './cart.js';
import { initModals, openProductModal } from './modal.js';
import { Pagination } from './pagination.js';
import { renderProducts, renderSellers } from './render.js';
import { debounce, showToast, escapeHTML, formatPrice } from './utils.js';
import { deals } from './deals.js';
import { getViewed, addViewed, clearViewed } from './viewed.js';
import { isLoggedIn } from './auth.js';

let allProducts = [];
let allGames = [];
let currentFilter = {
    category: 'all',
    query: '',
    game: null,
    sort: 'default',
    priceMin: null,
    priceMax: null,
    onlyPremium: false,
  gameType: null
};
const PER_PAGE = 6;

const pagination = new Pagination({
    container: document.getElementById('pagination'),
    perPage: PER_PAGE,
    onPageChange: () => applyFilter()
});

function applyFilter() {
    let filtered = allProducts;

    if (currentFilter.game) {
    filtered = filtered.filter(p => p.game === currentFilter.game);
  }

  if (currentFilter.gameType) {
    const gameIds = allGames.filter(g => g.type === currentFilter.gameType).map(g => g.id);
    filtered = filtered.filter(p => gameIds.includes(p.game));
  }

  if (currentFilter.category !== 'all') {
        filtered = filtered.filter(p => p.category === currentFilter.category);
    }

    if (currentFilter.query) {
    const q = currentFilter.query.toLowerCase();
    filtered = filtered.filter(p => {
      const g = allGames.find(x => x.id === p.game);
      return (p.title || '').toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.game || '').toLowerCase().includes(q) ||
        (g && (g.name || '').toLowerCase().includes(q));
    });
  }

  if (currentFilter.priceMin != null) {
        filtered = filtered.filter(p => p.price >= currentFilter.priceMin);
    }
    if (currentFilter.priceMax != null) {
        filtered = filtered.filter(p => p.price <= currentFilter.priceMax);
    }

    if (currentFilter.onlyPremium) {
        filtered = filtered.filter(p => p.is_premium);
    }

    filtered = sortProducts(filtered);

    pagination.setTotal(filtered.length);
    const pageItems = filtered.slice(pagination.getOffset(), pagination.getOffset() + PER_PAGE);
    renderProducts(pageItems, document.getElementById('productGrid'));

    updateUrl();
    updateResetBtn();
}

async function loadData() {
    try {
        const [products, sellers, games] = await Promise.all([
            api.getProducts(),
            api.getSellers(),
            api.getGames()
        ]);
        allProducts = products;
    allGames = games;
        renderSellers(sellers, document.getElementById('sellersRow'));
        renderGamesStrip(games);
        applyFilter();
} catch (err) {
    alert('❌ ОШИБКА ЗАГРУЗКИ: ' + err.message); // <-- Покажет ошибку!
    console.error(err);
    showToast('Ошибка загрузки данных', 'error');
}
}

/* ---------- Иконки игр (горизонтальный скролл) ---------- */

function renderGamesStrip(games) {
    const strip = document.getElementById('gamesStrip');
    if (!strip) return;

    const sorted = [...games].sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0));

    // ПРАВИЛЬНАЯ ГЕНЕРАЦИЯ HTML (добавлена обертка с data-game)
strip.innerHTML = sorted.map(g => `
    <a href="/game.html?id=${g.id}" class="game-strip-item" style="text-decoration: none; color: inherit;">
        <div class="game-strip-icon" style="...">
            ${g.icon && (g.icon.includes('http') || g.icon.startsWith('/')) 
                ? `<img src="${g.icon}" style="width: 100%; height: 100%; object-fit: cover;">` 
                : `<i class="${g.icon || 'fas fa-gamepad'}" style="font-size: 24px;"></i>`
            }
        </div>
        <div class="game-strip-name">${g.name}</div>
    </a>
`).join('');
    // Обработчик клика (он у тебя уже написан правильно, оставляем как есть)
    strip.addEventListener('click', (e) => {
        const item = e.target.closest('[data-game]');
        if (!item) return;

        const gameId = item.dataset.game;
        
        // Визуально выделяем выбранную игру
        strip.querySelectorAll('.game-strip-item').forEach(el => el.classList.remove('active'));
        item.classList.add('active');

        currentFilter.game = gameId;
        currentFilter.category = 'all';
        pagination.currentPage = 1;
        applyFilter();

        document.querySelector('.product-grid')?.scrollIntoView({ behavior: 'smooth' });
    });
}



/* ---------- Сортировка ---------- */

function sortProducts(list) {
    const sorted = [...list];
    switch (currentFilter.sort) {
        case 'price_asc':
            return sorted.sort((a, b) => a.price - b.price);
        case 'price_desc':
            return sorted.sort((a, b) => b.price - a.price);
        case 'new':
            return sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        case 'popular':
            return sorted.sort((a, b) => (b.seller_rating || 0) - (a.seller_rating || 0));
        default:
            return sorted.sort((a, b) => {
                if (a.is_premium && !b.is_premium) return -1;
                if (!a.is_premium && b.is_premium) return 1;
                return new Date(b.created_at) - new Date(a.created_at);
            });
    }
}

/* ---------- URL ---------- */

function updateUrl() {
    const params = new URLSearchParams();
    if (currentFilter.game)     params.set('game', currentFilter.game);
    if (currentFilter.category !== 'all') params.set('category', currentFilter.category);
    if (currentFilter.query)    params.set('q', currentFilter.query);
    if (currentFilter.sort !== 'default') params.set('sort', currentFilter.sort);
    if (currentFilter.priceMin != null) params.set('min', currentFilter.priceMin);
    if (currentFilter.priceMax != null) params.set('max', currentFilter.priceMax);
    if (currentFilter.onlyPremium) params.set('top', '1');

    const qs = params.toString();
    const url = qs ? `?${qs}` : location.pathname;
    history.replaceState({}, '', url);
}

function loadFromUrl() {
    const params = new URLSearchParams(location.search);
    const hasAnyParam = params.toString().length > 0;

    // Если URL пустой — сбрасываем все фильтры
    if (!hasAnyParam) {
        currentFilter = {
            category: 'all',
            query: '',
            game: null,
            sort: 'default',
            priceMin: null,
            priceMax: null,
            onlyPremium: false,
      gameType: null
    };
        return;
    }

    if (params.get('game'))     currentFilter.game = params.get('game');
    if (params.get('category')) currentFilter.category = params.get('category');
    if (params.get('q'))        currentFilter.query = params.get('q');
    if (params.get('sort'))     currentFilter.sort = params.get('sort');
    if (params.get('min'))      currentFilter.priceMin = Number(params.get('min'));
    if (params.get('max'))      currentFilter.priceMax = Number(params.get('max'));
    if (params.get('top') === '1') currentFilter.onlyPremium = true;
}

function updateResetBtn() {
    const btn = document.getElementById('filterResetBtn');
    if (!btn) return;
    const active = currentFilter.game
        || currentFilter.category !== 'all'
        || currentFilter.query
        || currentFilter.sort !== 'default'
        || currentFilter.priceMin != null
        || currentFilter.priceMax != null
        || currentFilter.onlyPremium;
    btn.style.display = active ? 'inline-flex' : 'none';

    const label = document.getElementById('sortLabel');
    if (label) {
        const map = {
            default: 'По умолчанию',
            price_asc: 'Дешевле',
            price_desc: 'Дороже',
            new: 'Новые',
            popular: 'По рейтингу'
        };
        label.textContent = map[currentFilter.sort] || 'По умолчанию';
    }
}


function initCategories() {
    const grid = document.getElementById('categoryGrid');
    grid.addEventListener('click', (e) => {
        const card = e.target.closest('.category-card');
        if (!card) return;
        grid.querySelectorAll('.category-card').forEach(c => c.classList.remove('active'));
        card.classList.add('active');
currentFilter.category = card.dataset.category;
currentFilter.game = null;
document.querySelectorAll('.game-strip-item').forEach(i => i.classList.remove('active'));
pagination.currentPage = 1;
applyFilter();
    });
}


function initSearch() {
  const input = document.getElementById('gameSearch');
  const suggestionsBox = document.getElementById('searchSuggestions');
  const clearBtn = document.getElementById('gameSearchClear');
  const cancelBtn = document.getElementById('gameSearchCancel');
  if (!input || !suggestionsBox) return;

  let searchType = 'all';
  const VIEWED_GAMES_KEY = 'games_shop_viewed_games';

  const CAT_MAP = {
    uc: 'UC', accounts: 'Аккаунты', boosts: 'Буст', skins: 'Скины',
    services: 'Услуги', gold: 'Голда', gems: 'Гемы', robux: 'Robux',
    items: 'Предметы', servers: 'Сервера', vip: 'VIP', cases: 'Кейсы',
    points: 'Поинты', coins: 'Монеты', cr: 'CR', other: 'Другое',
    twitch: 'Twitch Drops', rent: 'Аренда'
  };

  function translateCats(cats) {
    if (!cats) return '';
    const arr = Array.isArray(cats) ? cats : String(cats).split(',');
    return arr.map(c => CAT_MAP[String(c).toLowerCase().trim()] || c).filter(Boolean).join(', ');
  }

  function getViewedGames() {
    try { return JSON.parse(localStorage.getItem(VIEWED_GAMES_KEY) || '[]'); } catch { return []; }
  }
  function addViewedGame(id) {
    if (!id) return;
    let list = getViewedGames().filter(x => x !== id);
    list.unshift(id);
    list = list.slice(0, 8);
    localStorage.setItem(VIEWED_GAMES_KEY, JSON.stringify(list));
  }
  function clearViewedGames() {
    localStorage.removeItem(VIEWED_GAMES_KEY);
  }

  function gameRow(g) {
    const iconHtml = (g.icon && (g.icon.includes('http') || g.icon.startsWith('/')))
      ? '<img src="' + g.icon + '" alt="">'
      : '<i class="' + (g.icon || 'fas fa-gamepad') + '" style="color:#00e5ff;font-size:20px;"></i>';
    const cats = translateCats(g.categories) || 'Аккаунты, Валюта, Бусты';
    return '<div class="suggestion-item" data-game-id="' + g.id + '">' +
      '<div class="suggestion-icon">' + iconHtml + '</div>' +
      '<div class="suggestion-info">' +
        '<div class="suggestion-name">' + escapeHTML(g.name) + '</div>' +
        '<div class="suggestion-cats">' + escapeHTML(cats) + '</div>' +
      '</div>' +
    '</div>';
  }

  function updateButtons() {
    const hasVal = input.value.trim().length > 0;
    if (clearBtn) clearBtn.style.display = hasVal ? 'flex' : 'none';
    if (cancelBtn) cancelBtn.style.display = hasVal ? 'block' : 'none';
  }

  function renderDropdown() {
    const query = input.value.toLowerCase().trim();
    let filtered = allGames.slice();

    if (searchType !== 'all') {
      filtered = filtered.filter(g => g.type === searchType);
    }
    if (query) {
      filtered = filtered.filter(g =>
        (g.name || '').toLowerCase().includes(query) ||
        translateCats(g.categories).toLowerCase().includes(query)
      );
    }

    let html = '';

    // Быстрые пилюли (как у Playerok: Игры / Мобильные игры)
    if (!query) {
      html += '<div class="search-quick-pills">' +
        '<button type="button" class="search-quick-pill ' + (searchType === 'all' ? 'active' : '') + '" data-type="all"><i class="fas fa-layer-group"></i> Все игры</button>' +
        '<button type="button" class="search-quick-pill ' + (searchType === 'mobile' ? 'active' : '') + '" data-type="mobile"><i class="fas fa-mobile-alt"></i> Мобильные игры</button>' +
        '<button type="button" class="search-quick-pill ' + (searchType === 'desktop' ? 'active' : '') + '" data-type="desktop"><i class="fas fa-desktop"></i> ПК игры</button>' +
      '</div>';
    }

    // Блок "Вы смотрели" при пустом вводе
    if (!query) {
      const viewedIds = getViewedGames();
      const viewedGames = viewedIds.map(id => allGames.find(g => g.id === id)).filter(Boolean);

      if (viewedGames.length > 0) {
        html += '<div class="search-dropdown-header">' +
          '<div class="search-dropdown-title"><i class="fas fa-eye"></i> Вы смотрели</div>' +
          '<button type="button" class="search-reset-btn" id="searchResetViewed">Сбросить</button>' +
        '</div>';
        html += viewedGames.map(gameRow).join('');
      }
    }

    // Список подходящих игр
    const listTitle = query ? 'Результаты поиска' : 'Популярные игры';
    if (filtered.length === 0) {
      html += '<div class="search-empty">Ничего не найдено</div>';
    } else {
      if (!query) {
        html += '<div class="search-dropdown-header">' +
          '<div class="search-dropdown-title"><i class="fas fa-fire" style="color:#f59e0b;"></i> ' + listTitle + '</div>' +
        '</div>';
      }
      html += filtered.slice(0, 12).map(gameRow).join('');
    }

    suggestionsBox.innerHTML = html;
    suggestionsBox.classList.add('active');
    updateButtons();
  }

  function viewedIdsExists() {
    try { return JSON.parse(localStorage.getItem(VIEWED_GAMES_KEY) || '[]').length > 0; } catch { return false; }
  }

  function closeDropdown() {
    suggestionsBox.classList.remove('active');
  }

  input.addEventListener('focus', () => {
    renderDropdown();
  });

  input.addEventListener('input', debounce((e) => {
    const query = e.target.value.toLowerCase().trim();
    currentFilter.query = query;
    currentFilter.game = null;
    currentFilter.gameType = searchType !== 'all' ? searchType : null;
    pagination.currentPage = 1;
    applyFilter();
    updateButtons();
    renderDropdown();
  }, 250));

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const first = suggestionsBox.querySelector('.suggestion-item');
      if (first) first.click();
      else closeDropdown();
    } else if (e.key === 'Escape') {
      closeDropdown();
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      input.value = '';
      currentFilter.query = '';
      currentFilter.gameType = searchType !== 'all' ? searchType : null;
      pagination.currentPage = 1;
      applyFilter();
      updateButtons();
      input.focus();
      renderDropdown();
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      input.value = '';
      currentFilter.query = '';
      currentFilter.gameType = null;
      searchType = 'all';
      pagination.currentPage = 1;
      applyFilter();
      updateButtons();
      closeDropdown();
      input.blur();
    });
  }

  suggestionsBox.addEventListener('click', (e) => {
    e.stopPropagation();

    const resetBtn = e.target.closest('#searchResetViewed');
    if (resetBtn) {
      clearViewedGames();
      renderDropdown();
      return;
    }

    const pill = e.target.closest('.search-quick-pill');
    if (pill) {
      searchType = pill.dataset.type || 'all';
      currentFilter.gameType = searchType !== 'all' ? searchType : null;
      pagination.currentPage = 1;
      applyFilter();
      renderDropdown();
      return;
    }

    const item = e.target.closest('.suggestion-item');
    if (item) {
      const gameId = item.dataset.gameId;
      addViewedGame(gameId);
      window.location.href = '/game.html?id=' + encodeURIComponent(gameId);
    }
  });

  document.addEventListener('click', (e) => {
    if (!input.contains(e.target) && !suggestionsBox.contains(e.target) && e.target !== clearBtn && e.target !== cancelBtn) {
      closeDropdown();
    }
  });
}

function initProductClicks() {
    const grid = document.getElementById('productGrid');
    grid.addEventListener('click', async (e) => {
        const card = e.target.closest('.product-card');
        if (!card) return;
        const id = Number(card.dataset.id);
        const product = allProducts.find(p => p.id === id);
        if (!product) return;

        if (e.target.closest('.buy-btn')) {
            e.stopPropagation();
            if (isLoggedIn()) {
                if (!confirm(`Купить "${product.title}" за ${product.price} ₽?\n\nДеньги будут в блокировке 7 дней до подтверждения получения.`)) return;
                try {
                    await deals.create(product.id);
                    showToast('Сделка создана! Деньги в блокировке 7 дней.', 'success');
                    loadData();
                } catch (err) { showToast(err.message, 'error'); }
            } else {
                addToCart(product);
            }
            return;
        }
// Сохраняем в историю
addViewed(product);

// Переход на страницу товара
location.href = `/product.html?id=${product.id}`;
    });
}

function initCheckout() {
    const btn = document.getElementById('checkoutBtn');
    if (!btn) return;
    btn.addEventListener('click', async () => {
        const cart = getCart();
        if (cart.length === 0) return showToast('Корзина пуста', 'error');
        if (!isLoggedIn()) { location.href = '/login.html'; return; }

        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Оформление...';
        try {
            for (const item of cart) {
                await deals.create(item.id);
            }
            const { clearCart } = await import('./cart.js');
            clearCart();
            showToast('Все заказы оформлены!', 'success');
            document.getElementById('cartModalClose')?.click();
        } catch (err) { showToast(err.message, 'error'); }
        finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-credit-card"></i> Оформить заказ';
        }
    });
}

/* ---------- «Вы смотрели» ---------- */

function renderViewed() {
    const section = document.getElementById('viewedSection');
    const strip = document.getElementById('viewedStrip');
    if (!section || !strip) return;

    const items = getViewed();
    if (items.length === 0) {
        section.style.display = 'none';
        return;
    }

    section.style.display = 'block';

    strip.innerHTML = items.map(p => `
        <div class="viewed-item" data-id="${p.id}">
            <div class="viewed-image">
                ${p.image
                    ? `<img src="${p.image}" alt="">`
                    : `<div class="viewed-icon" style="color:var(--primary);"><i class="${p.icon}"></i></div>`
                }
                ${p.is_premium ? '<div class="viewed-premium">🚀</div>' : ''}
            </div>
            <div class="viewed-title">${escapeHTML(p.title)}</div>
            <div class="viewed-price">
                ${formatPrice(p.price)}
                ${p.oldPrice ? `<span class="viewed-old">${formatPrice(p.oldPrice)}</span>` : ''}
            </div>
        </div>
    `).join('');

    strip.onclick = (e) => {
        const item = e.target.closest('[data-id]');
        if (!item) return;
        const id = Number(item.dataset.id);
        const product = allProducts.find(p => p.id === id);
        if (product) openProductModal(product);
    };
}

/* ---------- Фильтры ---------- */

function initFilters() {
    document.getElementById('filterSortBtn')?.addEventListener('click', openSortModal);

    const priceBtn = document.getElementById('filterPriceBtn');
    const pricePanel = document.getElementById('filterPricePanel');
    priceBtn?.addEventListener('click', () => {
        pricePanel.style.display = pricePanel.style.display === 'none' ? 'flex' : 'none';
    });

    document.getElementById('priceApply')?.addEventListener('click', () => {
        const min = Number(document.getElementById('priceMin').value);
        const max = Number(document.getElementById('priceMax').value);
        currentFilter.priceMin = min > 0 ? min : null;
        currentFilter.priceMax = max > 0 ? max : null;
        pagination.currentPage = 1;
        pricePanel.style.display = 'none';
        applyFilter();
    });

    const premiumBtn = document.getElementById('filterPremiumBtn');
    premiumBtn?.addEventListener('click', () => {
        currentFilter.onlyPremium = !currentFilter.onlyPremium;
        premiumBtn.classList.toggle('active', currentFilter.onlyPremium);
        pagination.currentPage = 1;
        applyFilter();
    });

    document.getElementById('filterResetBtn')?.addEventListener('click', () => {
        currentFilter = {
            category: 'all',
            query: '',
            game: null,
            sort: 'default',
            priceMin: null,
            priceMax: null,
            onlyPremium: false
        };
        document.getElementById('priceMin').value = '';
        document.getElementById('priceMax').value = '';
        premiumBtn?.classList.remove('active');
        document.querySelectorAll('.category-card').forEach(c => c.classList.remove('active'));
        document.querySelector('.category-card[data-category="all"]')?.classList.add('active');
        document.querySelectorAll('.game-strip-item').forEach(i => i.classList.remove('active'));
        const sEl = document.getElementById('gameSearch'); if (sEl) sEl.value = '';
    const sClear = document.getElementById('gameSearchClear'); if (sClear) sClear.style.display = 'none';
    const sCancel = document.getElementById('gameSearchCancel'); if (sCancel) sCancel.style.display = 'none';
    const sDrop = document.getElementById('searchSuggestions'); if (sDrop) sDrop.classList.remove('active');
        pagination.currentPage = 1;
        applyFilter();
    });
}

function openSortModal() {
    const options = [
        { value: 'default',    label: 'По умолчанию',          icon: 'fa-th-large' },
        { value: 'price_asc',  label: 'Сначала дешёвые',       icon: 'fa-arrow-up' },
        { value: 'price_desc', label: 'Сначала дорогие',       icon: 'fa-arrow-down' },
        { value: 'new',        label: 'Сначала новые',         icon: 'fa-clock' },
        { value: 'popular',    label: 'По рейтингу продавца',  icon: 'fa-star' }
    ];

    const html = `
        <div class="modal-overlay open" id="sortModal">
            <div class="modal" style="max-width:420px;">
                <button class="modal-close" id="sortModalClose"><i class="fas fa-times"></i></button>
                <h2 class="modal-title">Сортировка</h2>
                <div class="sort-options">
                    ${options.map(o => `
                        <div class="sort-option ${currentFilter.sort === o.value ? 'active' : ''}" data-sort="${o.value}">
                            <i class="fas ${o.icon}"></i>
                            <span>${o.label}</span>
                            ${currentFilter.sort === o.value ? '<i class="fas fa-check" style="margin-left:auto;color:var(--primary);"></i>' : ''}
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;

    const div = document.createElement('div');
    div.innerHTML = html;
    const modal = div.firstElementChild;
    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    const close = () => { modal.remove(); document.body.style.overflow = ''; };

    document.getElementById('sortModalClose').onclick = close;
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

    modal.querySelectorAll('[data-sort]').forEach(el => {
        el.onclick = () => {
            currentFilter.sort = el.dataset.sort;
            pagination.currentPage = 1;
            close();
            applyFilter();
        };
    });
}


function initViewed() {
    renderViewed();

    document.getElementById('viewedClear')?.addEventListener('click', () => {
        clearViewed();
        renderViewed();
        showToast('История очищена', 'info');
    });
}


function initBannerButton() {
    const btn = document.getElementById('bannerBtn');
    if (!btn) return;
    btn.onclick = () => {
        currentFilter.game = 'pubg';
        currentFilter.category = 'all';
        pagination.currentPage = 1;
        applyFilter();
        document.querySelector('.product-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
}


function initSellButton() {
    document.getElementById('sellBtn')?.addEventListener('click', () => {
        if (isLoggedIn()) location.href = '/sell.html';
        else location.href = '/login.html';
    });
}

document.addEventListener('DOMContentLoaded', () => {
initCart(); initModals(); initCategories(); initSearch(); initProductClicks(); initCheckout(); initSellButton(); initBannerButton(); initViewed(); initFilters();
loadFromUrl();
loadData();
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderHomeExtras); else renderHomeExtras();
