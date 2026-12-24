export function renderHomeExtras() {
  if (document.querySelector('.home-how-section')) return;
  const target = document.querySelector('.gs-hero-banner') || document.querySelector('.hero');
  if (!target) return;

  const html = `
  <section class="home-how-section">
    <div class="home-section-title"><span class="hst-line"></span><h2>Как это работает</h2></div>
    <div class="home-how-scroll">
      <div class="home-how-card">
        <div class="home-how-num">01</div>
        <div class="home-how-icon"><i class="fas fa-search"></i></div>
        <div class="home-how-title">Выберите товар</div>
        <div class="home-how-desc">Игра, валюта, аккаунт или услуга — всё в одном каталоге</div>
      </div>
      <div class="home-how-card">
        <div class="home-how-num">02</div>
        <div class="home-how-icon"><i class="fas fa-shield-alt"></i></div>
        <div class="home-how-title">Оплатите безопасно</div>
        <div class="home-how-desc">Средства замораживаются на 7 дней — эскроу защищает обе стороны</div>
      </div>
      <div class="home-how-card">
        <div class="home-how-num">03</div>
        <div class="home-how-icon"><i class="fas fa-check-circle"></i></div>
        <div class="home-how-title">Получите товар</div>
        <div class="home-how-desc">Подтвердите получение — деньги уйдут продавцу</div>
      </div>
    </div>
  </section>

  <section class="home-why-section">
    <div class="home-section-title"><span class="hst-line"></span><h2>Почему Games Shop</h2></div>
    <div class="home-why-grid">
      <div class="home-why-item">
        <div class="home-why-ico"><i class="fas fa-lock"></i></div>
        <div class="home-why-title">Эскроу-защита</div>
        <div class="home-why-desc">Деньги заморожены до подтверждения</div>
      </div>
      <div class="home-why-item">
        <div class="home-why-ico"><i class="fas fa-bolt"></i></div>
        <div class="home-why-title">Моментальная выдача</div>
        <div class="home-why-desc">Большинство лотов приходят сразу</div>
      </div>
      <div class="home-why-item">
        <div class="home-why-ico"><i class="fas fa-rotate-left"></i></div>
        <div class="home-why-title">Возврат средств</div>
        <div class="home-why-desc">Товар не тот — вернём деньги</div>
      </div>
      <div class="home-why-item">
        <div class="home-why-ico"><i class="fas fa-headset"></i></div>
        <div class="home-why-title">Поддержка 24/7</div>
        <div class="home-why-desc">Отвечаем в чате и решаем споры</div>
      </div>
    </div>
  </section>`;

  target.insertAdjacentHTML('afterend', html);
}
