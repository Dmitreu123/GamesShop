const fs = require('fs');
let js = fs.readFileSync('src/js/profile.js', 'utf8');

const start = js.indexOf('function renderProducts(list) {');
if (start === -1) { console.error('❌ Не найден renderProducts'); process.exit(1); }
const endMarker = '// ---------- Рендер сделок ----------';
const end = js.indexOf(endMarker, start);
if (end === -1) { console.error('❌ Не найден маркер конца renderProducts'); process.exit(1); }

const newFn = `function renderProducts(list) {
  const container = document.getElementById('profileContent');
  container.innerHTML = \`
    <div class="profile-products-grid">
      \${list.map(p => {
        const imgSrc = p.image || (p.images && p.images[0] && (p.images[0].url || p.images[0])) || '';
        const price = Number(p.price) || 0;
        const oldPrice = Number(p.old_price) || 0;
        const hasDiscount = oldPrice > price;
        const discountPercent = hasDiscount ? Math.round((1 - price / oldPrice) * 100) : 0;
        const gameName = p.game ? String(p.game).toUpperCase() : '';
        const categoryName = p.category === 'accounts' ? 'Аккаунт' :
          (p.category === 'uc' ? 'Валюта' :
          (p.category === 'boosts' ? 'Буст' : 'Услуга'));
        return \`
        <a href="/product.html?id=\${p.product_id || p.id}" class="profile-product-card">
          <div class="profile-product-image">
            <div class="profile-product-icon"><i class="\${p.icon || 'fas fa-box'}"></i></div>
            \${imgSrc ? \`<img src="\${escapeHTML(imgSrc)}" alt="" onerror="this.remove()">\` : ''}
            \${p.is_premium ? '<div class="profile-product-premium">🚀</div>' : ''}
            \${p.views ? \`<div class="profile-product-views"><i class="fas fa-eye"></i> \${p.views}</div>\` : ''}
          </div>
          <div class="profile-product-badges">
            \${gameName ? \`<span class="profile-badge game">\${escapeHTML(gameName)}</span>\` : ''}
            <span class="profile-badge cat">\${categoryName}</span>
          </div>
          <div class="profile-product-title">\${escapeHTML(p.title)}</div>
          <div class="profile-product-price">
            <span class="price-value">\${formatPrice(price)}</span>
            \${hasDiscount ? \`<span class="price-old">\${formatPrice(oldPrice)}</span><span class="price-discount">-\${discountPercent}%</span>\` : ''}
          </div>
        </a>\`;
      }).join('')}
    </div>
  \`;
}

`;

js = js.slice(0, start) + newFn + js.slice(end);
fs.writeFileSync('src/js/profile.js', js);
console.log('✅ profile.js: renderProducts обновлён (фото, бейджи игры/категории, скидка)');
