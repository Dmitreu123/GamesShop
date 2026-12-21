const fs = require('fs');
let js = fs.readFileSync('src/js/product.js','utf8');

const start = js.indexOf('// Кнопка «Купить»');
const end = js.indexOf('// ==== Seller view ====');
if (start === -1 || end === -1) { console.log('❌ Не найдены маркеры buyBtn в product.js'); process.exit(1); }

const newBlock = `// Кнопка «Купить»
  const buyBtn = document.getElementById('buyBtn');
  if (buyBtn) {
    buyBtn.onclick = async () => {
      if (!isLoggedIn()) {
        localStorage.setItem('return_to', '/product.html?id=' + product.id);
        location.href = '/login.html';
        return;
      }
      const ok = await (window.showConfirmModal ? window.showConfirmModal({
        title: 'Подтверждение покупки',
        message: \`Купить <b>«\${escapeHTML(product.title)}»</b> за <b>\${formatPrice(product.price)}</b>?<br><span style="color:#8b98a5;font-size:13px;">Деньги будут в блокировке 7 дней до подтверждения получения.</span>\`,
        confirmText: 'Купить',
        cancelText: 'Отмена',
        icon: 'fas fa-shopping-cart'
      }) : Promise.resolve(confirm('Купить товар?')));
      if (!ok) return;

      buyBtn.disabled = true;
      buyBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Оформление...';
      try {
        await deals.create(product.id);
        showToast('Сделка создана! Переходим в «Сделки»...', 'success');
        setTimeout(() => location.href = '/dashboard.html', 900);
      } catch (err) {
        showToast(err.message || 'Ошибка покупки', 'error');
        buyBtn.disabled = false;
        buyBtn.innerHTML = '<i class="fas fa-shopping-cart"></i> Купить';
      }
    };
  }

  `;

js = js.slice(0, start) + newBlock + js.slice(end);

// Убедимся, что showConfirmModal доступен (импортируем из utils.js)
if (!js.includes('showConfirmModal')) {
  js = js.replace("import { escapeHTML, formatPrice, showToast } from './utils.js';", "import { escapeHTML, formatPrice, showToast, showConfirmModal } from './utils.js';");
  js = js.replace(/window\.showConfirmModal/g, 'showConfirmModal');
}

fs.writeFileSync('src/js/product.js', js);
console.log('✅ product.js: кнопка Купить переписана');
