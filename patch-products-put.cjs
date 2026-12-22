const fs = require('fs');
let js = fs.readFileSync('server/routes/products.js', 'utf8');

/* 1. Расширяем /private — отдаём keys, uc_amount, attributes, category, subcategory */
const privRe = /router\.get\('\/:id\/private',[\s\S]*?res\.json\(\{[\s\S]*?\}\);\s*\}\);/;
if (privRe.test(js)) {
  js = js.replace(privRe, `router.get('/:id/private', authRequired, (req, res) => {
  const product = productsRepo.byId(Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'Товар не найден' });
  const deal = db.prepare(
    'SELECT id, status FROM deals WHERE product_id = ? AND buyer_id = ? ORDER BY id DESC LIMIT 1'
  ).get(product.id, req.user.id);
  const isOwner = product.seller_id === req.user.id;
  if (!isOwner) {
    if (!deal) return res.status(403).json({ error: 'Нет доступа к данным товара' });
    if (deal.status === 'cancelled') return res.status(403).json({ error: 'Сделка отменена' });
  }
  res.json({
    login: product.login || '',
    password: product.password || '',
    account_id: product.account_id || '',
    comment: product.comment || '',
    transfer_type: product.transfer_type || '',
    keys: product.keys || '',
    uc_amount: product.uc_amount || null,
    attributes: product.attributes || '{}',
    category: product.category || '',
    subcategory: product.subcategory || ''
  });
});`);
  console.log('✅ /private расширен');
} else {
  console.log('⚠️ /private не найден по шаблону');
}

/* 2. Заменяем PUT /:id */
const putStart = js.search(/router\.put\('\/:id'/);
const viewStart = js.search(/router\.post\('\/:id\/view'/);
if (putStart === -1 || viewStart === -1 || viewStart <= putStart) {
  console.error('❌ Не найдены границы PUT/:id и POST/:id/view');
  process.exit(1);
}

const newPut = `router.put('/:id', authRequired, upload.array('images'), (req, res) => {
  try {
    const productId = Number(req.params.id);
    const product = productsRepo.byId(productId);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    if (product.seller_id !== req.user.id) return res.status(403).json({ error: 'Нет доступа' });

    const {
      title, description, price, subcategory, transfer_type,
      login, password, account_id, comment,
      category, uc_amount, keys, attributes
    } = req.body || {};

    const newPrice = Number(price);
    if (!title || !newPrice) return res.status(400).json({ error: 'Заполните обязательные поля' });

    const maxPrice = product.old_price || product.price;
    if (newPrice > maxPrice) {
      return res.status(400).json({ error: \`Нельзя завышать цену. Максимальная: \${maxPrice} ₽\` });
    }

    const finalOldPrice = newPrice < maxPrice ? maxPrice : (product.old_price || null);
    const attributesJson = typeof attributes === 'string' ? attributes : JSON.stringify(attributes || {});
    const ucAmount = (uc_amount !== undefined && uc_amount !== '') ? Number(uc_amount) : null;
    const keysStr = keys !== undefined ? String(keys) : (product.keys || '');

    db.prepare(\`
      UPDATE products SET
        title = ?, description = ?, price = ?, old_price = ?, subcategory = ?,
        category = COALESCE(?, category),
        transfer_type = ?, login = ?, password = ?, account_id = ?, comment = ?,
        uc_amount = ?, keys = ?, attributes = ?
      WHERE id = ?
    \`).run(
      title,
      description || '',
      newPrice,
      finalOldPrice,
      subcategory || product.subcategory || '',
      category || null,
      transfer_type || product.transfer_type || 'full',
      login !== undefined ? login : (product.login || ''),
      password !== undefined ? password : (product.password || ''),
      account_id !== undefined ? account_id : (product.account_id || ''),
      comment !== undefined ? comment : (product.comment || ''),
      ucAmount,
      keysStr,
      attributesJson,
      productId
    );

    if (req.files && req.files.length > 0) {
      const insertImg = db.prepare('INSERT INTO product_images (product_id, url) VALUES (?, ?)');
      for (const file of req.files) {
        insertImg.run(productId, \`/uploads/\${file.filename}\`);
      }
    }

    const updated = productsRepo.byId(productId);
    updated.images = getImages(productId);
    res.json(updated);
  } catch (err) {
    console.error('PUT product error:', err);
    res.status(500).json({ error: err.message });
  }
});

`;

js = js.slice(0, putStart) + newPut + js.slice(viewStart);
fs.writeFileSync('server/routes/products.js', js);
console.log('✅ PUT /:id переписан (attributes, uc_amount, keys, old_price)');
