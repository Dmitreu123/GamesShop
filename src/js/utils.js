export function formatPrice(value) {
    return (+value).toLocaleString('ru-RU') + ' ₽';
}

export function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
}

export function debounce(fn, delay = 300) {
    let timer;
    return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

export function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' }[type] || 'fa-info-circle';
    toast.innerHTML = `<i class="fas ${icon}"></i> ${escapeHTML(message)}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.animation = 'slideIn 0.3s reverse'; setTimeout(() => toast.remove(), 300); }, 3000);
}
export function showConfirmModal({ title='Подтвердите действие', message='', confirmText='ОК', cancelText='Отмена', icon='fas fa-question-circle', danger=false } = {}) {
  return new Promise((resolve) => {
    if (!document.getElementById('gsConfirmStyles')) {
      const s = document.createElement('style');
      s.id = 'gsConfirmStyles';
      s.textContent = `.gs-cm-overlay{position:fixed;inset:0;background:rgba(0,0,0,.78);backdrop-filter:blur(6px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;opacity:0;transition:opacity .2s}.gs-cm-overlay.open{opacity:1}.gs-cm-card{width:100%;max-width:400px;background:#12181c;border:1px solid #263238;border-radius:20px;padding:22px;box-shadow:0 18px 50px rgba(0,0,0,.8),0 0 28px rgba(0,229,255,.12);box-sizing:border-box;transform:scale(.95);transition:transform .2s}.gs-cm-overlay.open .gs-cm-card{transform:scale(1)}.gs-cm-icon{width:48px;height:48px;border-radius:14px;background:rgba(0,229,255,.12);color:#00e5ff;display:flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:14px}.gs-cm-icon.danger{background:rgba(255,77,109,.15);color:#ff4d6d}.gs-cm-title{margin:0 0 10px;color:#fff;font-size:18px;font-weight:800;line-height:1.25}.gs-cm-msg{color:#cbd5e1;font-size:14px;line-height:1.45;margin-bottom:20px;word-break:break-word}.gs-cm-actions{display:flex;gap:10px;justify-content:flex-end}.gs-cm-btn{padding:11px 18px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer;border:1px solid #263238;background:#1b2329;color:#cbd5e1;transition:.2s}.gs-cm-btn.ok{border:none;background:linear-gradient(135deg,#00e5ff,#7b2ff7);color:#061014;box-shadow:0 6px 20px rgba(0,229,255,.25)}.gs-cm-btn.ok.danger{background:linear-gradient(135deg,#ff4d6d,#b91c1c);color:#fff}`;
      document.head.appendChild(s);
    }
    const o = document.createElement('div');
    o.className = 'gs-cm-overlay';
    o.innerHTML = `<div class="gs-cm-card"><div class="gs-cm-icon ${danger?'danger':''}"><i class="${icon}"></i></div><h3 class="gs-cm-title">${title}</h3><div class="gs-cm-msg">${message}</div><div class="gs-cm-actions"><button type="button" class="gs-cm-btn cancel">${cancelText}</button><button type="button" class="gs-cm-btn ok ${danger?'danger':''}">${confirmText}</button></div></div>`;
    document.body.appendChild(o);
    requestAnimationFrame(()=>o.classList.add('open'));
    const close = (v) => { o.classList.remove('open'); setTimeout(()=>o.remove(),200); resolve(v); };
    o.querySelector('.cancel').onclick = () => close(false);
    o.querySelector('.ok').onclick = () => close(true);
    o.onclick = (e) => { if (e.target === o) close(false); };
    document.addEventListener('keydown', function esc(e){ if(e.key==='Escape'){document.removeEventListener('keydown',esc);close(false);} });
  });
}
window.showConfirmModal = showConfirmModal;
