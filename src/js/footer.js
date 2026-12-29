export function renderFooter() {
  if (document.getElementById('siteFooter')) return;
  const footerHTML = `
  <footer id="siteFooter" class="gs-footer">
    <div class="gsf-wrap">
      <div class="gsf-trust">
        <div class="gsf-trust-item">
          <div class="gsf-trust-ico"><i class="fas fa-shield-alt"></i></div>
          <div class="gsf-trust-title">Эскроу</div>
          <div class="gsf-trust-sub">Средства в блокировке</div>
        </div>
        <div class="gsf-trust-item">
          <div class="gsf-trust-ico"><i class="fas fa-rotate-left"></i></div>
          <div class="gsf-trust-title">Возврат</div>
          <div class="gsf-trust-sub">Если товар не тот</div>
        </div>
        <div class="gsf-trust-item">
          <div class="gsf-trust-ico"><i class="fas fa-headset"></i></div>
          <div class="gsf-trust-title">24/7</div>
          <div class="gsf-trust-sub">Поддержка и споры</div>
        </div>
      </div>

      <div class="gsf-card">
        <div class="gsf-brand">
          <div class="gsf-logo"><i class="fas fa-gamepad"></i><span>Games Shop</span></div>
          <div class="gsf-tagline">Маркетплейс игровых аккаунтов, валюты и услуг с защитой сделок</div>
          <a href="/support.html" class="gsf-cta"><i class="fas fa-headset"></i> Служба заботы</a>
        </div>

        <div class="gsf-links">
          <a href="/privacy.html"><i class="fas fa-lock"></i> Политика конфиденциальности</a>
          <a href="/agreement.html"><i class="fas fa-file-signature"></i> Пользовательское соглашение</a>
          <a href="/terms.html"><i class="fas fa-gavel"></i> Условия продажи</a>
          <a href="/contacts.html"><i class="fas fa-envelope"></i> Контакты</a>
          <a href="/requisites.html"><i class="fas fa-file-contract"></i> Реквизиты</a>
        </div>

        <div class="gsf-row">
          <div class="gsf-pays">
            <span class="gsf-pay">VISA</span>
            <span class="gsf-pay">MasterCard</span>
            <span class="gsf-pay">МИР</span>
          </div>
          <div class="gsf-socials">
            <a href="https://t.me/GamesShopl" target="_blank" rel="noopener" class="gsf-soc" aria-label="Telegram"><i class="fab fa-telegram"></i></a>
            <a href="#" class="gsf-soc" aria-label="WhatsApp"><i class="fab fa-whatsapp"></i></a>
            <a href="#" class="gsf-soc" aria-label="VK"><i class="fab fa-vk"></i></a>
            <a href="#" class="gsf-soc" aria-label="YouTube"><i class="fab fa-youtube"></i></a>
          </div>
        </div>

        <div class="gsf-copy">© 2026 Games Shop · Все права защищены</div>
      </div>
    </div>
  </footer>`;
  document.body.insertAdjacentHTML('beforeend', footerHTML);
}
