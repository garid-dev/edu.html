const picker = document.getElementById('ep-page-picker');
picker.hidden = false;
picker.addEventListener('change', () => location.assign(picker.value));

const chapterLinks = document.querySelectorAll('[data-terms-nav]');
if (chapterLinks.length) {
  function markChapter() {
    for (const link of chapterLinks) {
      if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  markChapter();
  window.addEventListener('hashchange', markChapter);
}

const themeButton = document.getElementById('ep-theme-toggle');
function showTheme(dark) {
  document.body.classList.toggle('ep-dark-mode', dark);
  themeButton.setAttribute('aria-pressed', String(dark));
  themeButton.setAttribute('aria-label', dark ? 'Цагаан горим асаах' : 'Хар горим асаах');
  themeButton.firstElementChild.textContent = dark ? 'light_mode' : 'dark_mode';
}
themeButton.hidden = false;
themeButton.addEventListener('click', () => showTheme(!document.body.classList.contains('ep-dark-mode')));

function readHeaderState() {
  try {
    showTheme(localStorage.getItem('ep-theme') === 'dark');
    const cart = JSON.parse(localStorage.getItem('ep-cart-items') || '[]');
    const count = Array.isArray(cart) ? cart.length : 0;
    const badge = document.querySelector('.ep-cart-badge');
    badge.textContent = String(count);
    badge.classList.toggle('is-empty', count === 0);
  } catch {
  }
}
readHeaderState();

async function loadAccount() {
  if (location.protocol === 'file:') return;
  try {
    const response = await fetch('/api/auth/me');
    if (!response.ok || !(await response.json()).user) return;
  } catch {
    return;
  }
  const login = document.querySelector('.ep-login');
  login.textContent = 'Гарах';
  login.addEventListener('click', async (event) => {
    event.preventDefault();
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
    } catch {
      window.alert('Гарах хүсэлт амжилтгүй боллоо. Дахин оролдоно уу.');
      return;
    }
    location.assign('../p01.html');
  });
}
loadAccount();
