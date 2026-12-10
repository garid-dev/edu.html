/* =========================================================================
   EduPulse - online learning site
   --------------------------------------------------------------------------
   All pages live in index.html as <template> elements. Only ONE page is
   mounted at a time, so element ids and page scripts never clash. Navigation
   uses the shared site menu, contextual links, and URL hashes (#p01 ... #p25).

   Each page's original inline <script> is kept inside PAGES below, wrapped in
   init(document). Inside init, `document` is a proxy whose queries are limited
   to the mounted page. While a page is mounted, its document/window listeners
   and timers are tracked and removed again when you leave the page.
   ========================================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------------------
     1. Sandbox: track listeners and timers created by the active page
     --------------------------------------------------------------------- */
  var epActive = null;                                   // sandbox of the mounted page
  var selectedCourseCategory = new URLSearchParams(location.search).get('category') || '';
  var selectedCourseQuery = new URLSearchParams(location.search).get('q') || '';
  var epRealAdd = EventTarget.prototype.addEventListener;
  var epRealElementAdd = Element.prototype.addEventListener;
  var epRealRemove = EventTarget.prototype.removeEventListener;
  var epRealSetTimeout = window.setTimeout;
  var epRealSetInterval = window.setInterval;
  var epRealClearTimeout = window.clearTimeout;
  var epRealClearInterval = window.clearInterval;

  Element.prototype.addEventListener = function (type, listener, options) {
    if (epActive && type === 'click' && this.matches && this.matches('button, a')) {
      this.setAttribute('data-ep-bound', 'true');
    }
    return epRealElementAdd.call(this, type, listener, options);
  };

  function epGuardTarget(target) {
    target.addEventListener = function (type, listener, options) {
      if (!epActive) {
        return epRealAdd.call(target, type, listener, options);
      }
      var ready = (type === 'DOMContentLoaded' && document.readyState !== 'loading') ||
                  (type === 'load' && document.readyState === 'complete');
      if (ready) {
        // The page scripts run after the document has already loaded, so run
        // these handlers right after the current page init finishes.
        var owner = epActive;
        queueMicrotask(function () {
          if (owner === epActive) listener.call(target, new Event(type));
        });
        return;
      }
      epRealAdd.call(target, type, listener, options);
      epActive.listeners.push([target, type, listener, options]);
    };
  }
  epGuardTarget(document);
  epGuardTarget(window);

  window.setTimeout = function () {
    var id = epRealSetTimeout.apply(window, arguments);
    if (epActive) epActive.timers.push(id);
    return id;
  };
  window.setInterval = function () {
    var id = epRealSetInterval.apply(window, arguments);
    if (epActive) epActive.timers.push(id);
    return id;
  };

  /* A `document` stand-in for page scripts: queries only search the mounted page. */
  function epScopedDocument(root) {
    return new Proxy(document, {
      get: function (target, prop) {
        switch (prop) {
          case 'getElementById':
            return function (id) { return root.querySelector('#' + CSS.escape(String(id))); };
          case 'querySelector':
            return function (sel) { return root.querySelector(sel); };
          case 'querySelectorAll':
            return function (sel) { return root.querySelectorAll(sel); };
          case 'getElementsByClassName':
            return function (name) { return root.getElementsByClassName(name); };
          case 'getElementsByTagName':
            return function (name) { return root.getElementsByTagName(name); };
          default:
            var value = target[prop];
            return typeof value === 'function' ? value.bind(target) : value;
        }
      },
      set: function (target, prop, value) {
        target[prop] = value;
        return true;
      }
    });
  }

  /* ---------------------------------------------------------------------
     2. Page registry. Each entry is the original page script.
        expose = functions that inline onclick="..." attributes call.
     --------------------------------------------------------------------- */
  var PAGES = {
    '01': {
      expose: [],
      init: function (document) {
  updateCartCount(this, readCart().length);
  document.querySelectorAll('section button').forEach(button => {
    button.addEventListener('click', function () {
      const text = buttonLabel(this);
      const searchInput = document.getElementById('course-search-input');
      if (searchInput && ['Python', 'UI/UX Дизайн', 'AI & Prompt', 'Data Science', 'Бизнес төсөл'].includes(text)) {
        selectedCourseQuery = text;
        go('03', true);
        return;
      }

      if (/bookmark|хадгалах/i.test(text + ' ' + iconText(this))) {
        toggleSavedCourse(this);
        return;
      }

      if (/сургалт|кодчилол|дизайн|ai & data|бүх ангилал|^бүгд$/i.test(text)) {
        selectedCourseCategory = /^бүгд$|бүх ангилал/i.test(text) ? '' : text;
        selectedCourseQuery = '';
        go('03', true);
        return;
      }

      if (/^хайх$/i.test(text) && searchInput) {
        selectedCourseQuery = searchInput.value.trim();
        go('03', true);
        return;
      }

      const destination = contextualRoute(this, text);
      if (destination) go(destination, true);
      else notify(text + ' үйлдлийг хийлээ.');
    });
  });
      }
    },
    '02': {
      expose: ['handleAuthSubmit', 'togglePasswordVisibility', 'toggleAuthMode'],
      init: function (document) {
    let currentMode = 'login';
    var resetEmail = window.sessionStorage.getItem('ep-reset-email');
    if (resetEmail) {
      var resetEmailInput = document.getElementById('input-email');
      if (resetEmailInput) resetEmailInput.value = resetEmail;
      window.sessionStorage.removeItem('ep-reset-email');
    }

    function setAuthMode(mode) {
      currentMode = mode;
      const tabLogin = document.getElementById('tab-login');
      const tabSignup = document.getElementById('tab-signup');
      const fieldFullname = document.getElementById('field-fullname');
      const formHeading = document.getElementById('form-heading');
      const formSubheading = document.getElementById('form-subheading');
      const btnSubmit = document.getElementById('btn-submit');
      const linkForgot = document.getElementById('link-forgot');
      const termsHint = document.getElementById('terms-hint');
      const labelRemember = document.getElementById('label-remember');
      const footerPrompt = document.getElementById('footer-prompt');
      const btnToggleMode = document.getElementById('btn-toggle-mode');
      const inputFullname = document.getElementById('input-fullname');
      const authAlert = document.getElementById('auth-alert');

      if (mode === 'signup') {
        tabLogin.className = "py-2 text-center rounded-md font-label-md text-label-md font-medium text-on-surface-variant hover:text-primary transition-all";
        tabSignup.className = "py-2 text-center rounded-md font-label-md text-label-md font-bold transition-all bg-primary text-on-primary shadow-sm";
        
        fieldFullname.classList.remove('hidden');
        inputFullname.required = true;
        linkForgot.classList.add('hidden');
        termsHint.classList.remove('hidden');
        labelRemember.textContent = "Шинэчлэлтүүд авах";

        formHeading.textContent = "Бүртгэл үүсгэх";
        formSubheading.textContent = "EduPulse-д нэгдэн шилдэг технологийн боловсрол эзэмшээрэй.";
        btnSubmit.innerHTML = '<span>Бүртгүүлэх</span><span class="material-symbols-outlined text-[20px]">person_add</span>';
        
        footerPrompt.textContent = "Бүртгэлтэй хаяг байгаа юу?";
        btnToggleMode.textContent = "Нэвтрэх";
      } else {
        tabSignup.className = "py-2 text-center rounded-md font-label-md text-label-md font-medium text-on-surface-variant hover:text-primary transition-all";
        tabLogin.className = "py-2 text-center rounded-md font-label-md text-label-md font-bold transition-all bg-primary text-on-primary shadow-sm";
        
        fieldFullname.classList.add('hidden');
        inputFullname.required = false;
        linkForgot.classList.remove('hidden');
        termsHint.classList.add('hidden');
        labelRemember.textContent = "Намайг санах";

        formHeading.textContent = "Тавтай морилно уу";
        formSubheading.textContent = "Өөрийн хувийн эрхээр системд нэвтэрч сургалтаа үргэлжлүүлнэ үү.";
        btnSubmit.innerHTML = '<span>Нэвтрэх</span><span class="material-symbols-outlined text-[20px]">arrow_forward</span>';
        
        footerPrompt.textContent = "Шинэ хэрэглэгч үү?";
        btnToggleMode.textContent = "Бүртгэл үүсгэх";
      }
      authAlert.classList.add('hidden');
    }

    window.toggleAuthMode = toggleAuthMode;
    function toggleAuthMode() {
      setAuthMode(currentMode === 'login' ? 'signup' : 'login');
    }

    document.getElementById('tab-login').addEventListener('click', () => setAuthMode('login'));
    document.getElementById('tab-signup').addEventListener('click', () => setAuthMode('signup'));
    setAuthMode('login');

    document.getElementById('auth-form').addEventListener('submit', (event) => {
      event.preventDefault();
      handleAuthSubmit();
    });

    window.togglePasswordVisibility = togglePasswordVisibility;
    function togglePasswordVisibility() {
      const pwdInput = document.getElementById('input-password');
      const pwdIcon = document.getElementById('pwd-icon');
      if (pwdInput.type === 'password') {
        pwdInput.type = 'text';
        pwdIcon.textContent = 'visibility_off';
      } else {
        pwdInput.type = 'password';
        pwdIcon.textContent = 'visibility';
      }
    }

    window.handleAuthSubmit = handleAuthSubmit;
    async function handleAuthSubmit() {
      const alert = document.getElementById('auth-alert');
      const button = document.getElementById('btn-submit');
      const email = document.getElementById('input-email').value.trim();
      const password = document.getElementById('input-password').value;
      const isSignup = currentMode === 'signup';
      if (!alert || !button) return;

      if (isSignup) {
        const fullName = document.getElementById('input-fullname').value.trim();
        if (!fullName) {
          alert.textContent = 'Бүтэн нэрээ оруулна уу.';
          alert.classList.remove('hidden');
          document.getElementById('input-fullname').focus();
          return;
        }
      }
      if (!email) {
        alert.textContent = 'Цахим шуудангаа оруулна уу.';
        alert.classList.remove('hidden');
        document.getElementById('input-email').focus();
        return;
      }
      if (password.length < (isSignup ? 8 : 1)) {
        alert.textContent = isSignup
          ? 'Нууц үг хамгийн багадаа 8 тэмдэгттэй байна.'
          : 'Нууц үгээ оруулна уу.';
        alert.classList.remove('hidden');
        document.getElementById('input-password').focus();
        return;
      }

      button.disabled = true;
      button.classList.add('is-loading');
      button.innerHTML = '<span class="ep-auth-spinner" aria-hidden="true"></span><span>Боловсруулж байна...</span>';

      try {
        const response = await fetch(isSignup ? '/api/auth/register' : '/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(isSignup
            ? {
                fullName: document.getElementById('input-fullname').value.trim(),
                email: email,
                password: password
              }
            : {
                email: email,
                password: password,
                remember: document.getElementById('input-remember').checked
              })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = data.error
            || (response.status === 404 ? 'Энэ имэйл хаягаар бүртгэл олдсонгүй.'
              : response.status === 401 ? 'Нууц үг буруу байна.'
              : response.status === 400 ? 'Имэйл эсвэл нууц үгийн мэдээлэл буруу байна.'
              : response.status === 429 ? 'Хэт олон удаа оролдлоо. Түр хүлээгээд дахин оролдоно уу.'
              : 'Серверийн алдаа гарлаа. (HTTP ' + response.status + ')');
          throw new Error(message);
        }

        currentUser = data.user;
        await syncAuthHeader();
        if (data.user) currentUser = data.user;
        const localItems = readCart().filter(item => item.kind !== 'plan');
        try {
          if (localItems.length) await replaceServerCart(localItems);
          else await refreshServerCart();
          notify(isSignup ? 'Бүртгэл амжилттай үүслээ.' : 'Нэвтрэлт амжилттай.');
        } catch (error) {
          notify('Нэвтэрлээ. Сагсаа шинэчлэхэд алдаа гарлаа. ' + error.message);
        }
        await new Promise(function (resolve) { setTimeout(resolve, 500); });
        afterLogin();
        setTimeout(function () {
          const greeting = document.querySelector('#dashboard-greeting');
          if (greeting && data.user) {
            const firstName = String(data.user.fullName || '').trim().split(/\s+/)[0];
            greeting.textContent = 'Тавтай морил' + (firstName ? ', ' + firstName : '') + '! 👋';
          }
        }, 50);
      } catch (error) {
        const message = error instanceof TypeError
          ? 'Сервертэй холбогдож чадсангүй. Сервер ажиллаж байгааг шалгана уу.'
          : (error.message || 'Нэвтрэхэд тодорхойгүй алдаа гарлаа.');
        alert.textContent = message;
        alert.classList.remove('hidden');
        notify(message);
      } finally {
        button.disabled = false;
        button.classList.remove('is-loading');
        button.innerHTML = isSignup
          ? '<span>Бүртгүүлэх</span><span class="material-symbols-outlined text-[20px]">person_add</span>'
          : '<span>Нэвтрэх</span><span class="material-symbols-outlined text-[20px]">arrow_forward</span>';
      }
    }

    document.getElementById('link-forgot').addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      window.location.href = 'p30.html';
    });

    document.querySelectorAll('button').forEach((button) => {
      if (/^(Google|GitHub)$/i.test(button.textContent.trim())) {
        button.addEventListener('click', (event) => {
          event.preventDefault();
          notify('Google болон GitHub нэвтрэлтийн provider тохируулаагүй байна.');
        });
      }
    });

    document.querySelectorAll('#auth-form + div + div button[type="button"]').forEach((button) => {
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        const provider = button.textContent.trim();
        const alert = document.getElementById('auth-alert');
        alert.textContent = provider + ' нэвтрэлт одоогоор тохируулаагүй байна.';
        alert.classList.remove('hidden');
      });
    });
  
      }
    },
    '03': {
      expose: [],
      init: function (document) {
    document.addEventListener('DOMContentLoaded', () => {
      const mobileTrigger = document.getElementById('mobile-filter-trigger');
      const sidebar = document.getElementById('filter-sidebar');
      
      if (mobileTrigger && sidebar) {
        mobileTrigger.addEventListener('click', () => {
          sidebar.classList.toggle('hidden');
          if (!sidebar.classList.contains('hidden')) {
            sidebar.scrollIntoView({ behavior: 'smooth' });
          }
        });
      }
    });

    if (selectedCourseCategory || selectedCourseQuery) {
      var category = selectedCourseCategory.toLowerCase();
      if (category === 'кодчилол') category = 'хөгжүүлэлт';
      else if (category === 'дизайн') category = 'дизайн';
      else if (category === 'ai & data') category = 'өгөгдөл';
      var query = selectedCourseQuery || category;
      var searchInput = document.querySelector('input[placeholder*="Хичээлийн нэр"]');
      if (searchInput) searchInput.value = query;
      filterVisibleItems(query.toLowerCase());
    }
  
      }
    },
    '04': {
      expose: ['toggleModule'],
      init: function (document) {
  window.toggleModule = toggleModule;
  function toggleModule(id) {
    const content = document.getElementById(`content-mod-${id}`);
    const icon = document.getElementById(`icon-mod-${id}`);
    if (!content || !icon) return;

    if (content.classList.contains('hidden')) {
      content.classList.remove('hidden');
      icon.style.transform = 'rotate(180deg)';
    } else {
      content.classList.add('hidden');
      icon.style.transform = 'rotate(0deg)';
    }
  }

  toggleModule(1);

  const toggleBtn = document.getElementById('toggle-all-curriculum');
  let allOpen = false;
  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      allOpen = !allOpen;
      for (let i = 1; i <= 5; i++) {
        const content = document.getElementById(`content-mod-${i}`);
        const icon = document.getElementById(`icon-mod-${i}`);
        if (content && icon) {
          if (allOpen) {
            content.classList.remove('hidden');
            icon.style.transform = 'rotate(180deg)';
          } else {
            content.classList.add('hidden');
            icon.style.transform = 'rotate(0deg)';
          }
        }
      }
      toggleBtn.querySelector('span:last-child').textContent = allOpen ? 'Бүгдийг хураах' : 'Бүгдийг дэлгэх';
    });
  }

      }
    },

    '05': {
      expose: ['switchTab'],
      init: function (document) {
      window.switchTab = switchTab;
      function switchTab(tabId) {
        const tabs = ['notes', 'assignment', 'qa', 'privatenotes'];
        tabs.forEach(id => {
          const content = document.getElementById('tabContent-' + id);
          const btn = document.getElementById('tabBtn-' + id);
          if (!content || !btn) return;
          
          if (id === tabId) {
            content.classList.remove('hidden');
            btn.className = 'px-4 py-3 text-xs font-bold text-blue-700 bg-white border-t-2 border-blue-600 rounded-t-xl transition-colors flex items-center gap-2 whitespace-nowrap shadow-xs';
          } else {
            content.classList.add('hidden');
            btn.className = 'px-4 py-3 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-t-xl transition-colors flex items-center gap-2 whitespace-nowrap';
          }
        });
      }

      
      }
    },
    '07': {
      expose: [],
      init: function (document) {
        if (currentUser) {
          const greeting = document.getElementById('dashboard-greeting');
          if (greeting) {
            const firstName = String(currentUser.fullName || '').trim().split(/\s+/)[0];
            greeting.textContent = 'Тавтай морил' + (firstName ? ', ' + firstName : '') + '! 👋';
          }
        }
      }
    },
    '08': {
      expose: ['submitAssignment', 'runSandboxTests', 'hideToast'],
      init: function (document) {
    window.runSandboxTests = runSandboxTests;
    function runSandboxTests() {
      notify('Тусгаарлагдсан код ажиллуулах sandbox үйлчилгээ тохируулаагүй тул тест ажиллуулаагүй.');
    }

    window.submitAssignment = submitAssignment;
    async function submitAssignment() {
      const toast = document.getElementById('successToast');
      if (!currentUser) {
        notify('Даалгавар илгээхийн тулд эхлээд нэвтэрнэ үү.');
        go('02', true);
        return;
      }
      const button = document.getElementById('submitMentorBtn');
      if (button) button.disabled = true;
      try {
        const response = await apiRequest('/api/assignments/task-queue-worker/submissions', {
          method: 'POST',
          body: JSON.stringify({
            prUrl: document.getElementById('pr-url').value.trim(),
            codeSnippet: document.getElementById('code-snippet').value
          })
        });
        if (toast) {
          const title = toast.querySelector('strong');
          const detail = toast.querySelector('span.text-outline');
          if (title) title.textContent = 'Даалгаврын хүсэлт хадгалагдлаа';
          if (detail) detail.textContent = 'PR холбоос хадгалагдсан. Менторын хариу болон автомат шалгалт холбогдоогүй.';
          toast.classList.remove('translate-y-20', 'opacity-0', 'pointer-events-none');
          toast.classList.add('translate-y-0', 'opacity-100');
        }
        notify(response.message + ' Кодын автомат шалгалт хийгдээгүй.');
      } catch (error) {
        notify(error.message);
      } finally {
        if (button) button.disabled = false;
      }
    }

    window.hideToast = hideToast;
    function hideToast() {
      const toast = document.getElementById('successToast');
      toast.classList.add('translate-y-20', 'opacity-0', 'pointer-events-none');
      toast.classList.remove('translate-y-0', 'opacity-100');
    }

    document.getElementById('runTestsBtn').addEventListener('click', runSandboxTests);
    document.querySelectorAll('button').forEach(button => {
      if (/^verify pr$/i.test(button.textContent.trim())) {
        button.addEventListener('click', () => notify('GitHub API ашиглан PR шалгах үйлчилгээ тохируулаагүй байна.'));
      }
    });
  
      }
    },
    '09': {
      expose: [],
      init: function (document) {
// (no script on this page)
      }
    },
    '10': {
      expose: [],
      init: function () {
        renderCartPage(this);
      }
    },
    '11': {
      expose: [],
      init: function (document) {
    (function() {
      const copyBtn = document.getElementById('copy-lottery-btn');
      const downloadBtn = document.getElementById('download-receipt-btn');
      const toast = document.getElementById('toast-notification');
      const toastText = document.getElementById('toast-text');

      function showToast(message) {
        if (!toast || !toastText) return;
        toastText.textContent = message;
        toast.classList.remove('translate-y-20', 'opacity-0');
        toast.classList.add('translate-y-0', 'opacity-100');
        setTimeout(() => {
          toast.classList.remove('translate-y-0', 'opacity-100');
          toast.classList.add('translate-y-20', 'opacity-0');
        }, 2500);
      }

      if (copyBtn) {
        copyBtn.addEventListener('click', () => {
          navigator.clipboard.writeText('83910248').then(() => {
            showToast('Сугалааны дугаар хуулагдлаа: 83910248');
          }).catch(() => {
            showToast('Хуулахад алдаа гарлаа');
          });
        });
      }

      if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
          showToast('Нэхэмжлэх файл (.PDF) татаж байна...');
        });
      }
    })();
  
      }
    },
    '13': {
      expose: [],
      init: function (document) {
    (function() {
      const monthlyBtn = document.getElementById('monthlyBtn');
      const yearlyBtn = document.getElementById('yearlyBtn');
      const premiumPrice = document.getElementById('premiumPrice');
      const premiumPeriod = document.getElementById('premiumPeriod');
      const ultraPrice = document.getElementById('ultraPrice');
      const ultraPeriod = document.getElementById('ultraPeriod');
      const ultraSubtext = document.getElementById('ultraSubtext');
      const entPrice = document.getElementById('entPrice');
      const entPeriod = document.getElementById('entPeriod');

      let isYearly = false;

      function updatePricing() {
        if (isYearly) {
          monthlyBtn.className = "px-space-md py-2 rounded-lg font-title-md text-title-md text-on-surface-variant hover:text-on-surface transition-all duration-200";
          yearlyBtn.className = "px-space-md py-2 rounded-lg font-title-md text-title-md text-on-primary bg-primary shadow-sm transition-all duration-200 flex items-center gap-space-xs";
          premiumPrice.textContent = "₮278,400";
          premiumPeriod.textContent = "/ жил";
          ultraPrice.textContent = "₮470,000";
          ultraPeriod.textContent = "/ жил";
          ultraSubtext.textContent = "Сард ₮39,166 болж хэмнэгдэнэ";
          entPrice.textContent = "₮1,824,000";
          entPeriod.textContent = "/ хэрэглэгч / жил";
        } else {
          yearlyBtn.className = "px-space-md py-2 rounded-lg font-title-md text-title-md text-on-surface-variant hover:text-on-surface transition-all duration-200 flex items-center gap-space-xs";
          monthlyBtn.className = "px-space-md py-2 rounded-lg font-title-md text-title-md text-on-primary bg-primary shadow-sm transition-all duration-200";
          premiumPrice.textContent = "₮29,000";
          premiumPeriod.textContent = "/ сар";
          ultraPrice.textContent = "₮49,000";
          ultraPeriod.textContent = "/ сар";
          ultraSubtext.textContent = "Сар бүр төлөлт хийгдэх нөхцөлтэй";
          entPrice.textContent = "₮190,000";
          entPeriod.textContent = "/ хэрэглэгч / сар";
        }
      }

      monthlyBtn.addEventListener('click', function() {
        isYearly = false;
        updatePricing();
      });

      yearlyBtn.addEventListener('click', function() {
        isYearly = true;
        updatePricing();
      });

      // Accordion functionality
      const toggles = document.querySelectorAll('.faq-toggle');
      toggles.forEach(function(toggle) {
        toggle.addEventListener('click', function() {
          const content = this.nextElementSibling;
          const icon = this.querySelector('.faq-icon');
          const isHidden = content.classList.contains('hidden');

          // Close all others
          document.querySelectorAll('.faq-content').forEach(function(el) {
            el.classList.add('hidden');
          });
          document.querySelectorAll('.faq-icon').forEach(function(el) {
            el.classList.remove('rotate-180');
          });

          if (isHidden) {
            content.classList.remove('hidden');
            icon.classList.add('rotate-180');
          }
        });
      });
    })();
  
      }
    },
    '14': {
      expose: ['downloadInvoice', 'submitOrgInvoice'],
      init: function (document) {
  window.downloadInvoice = downloadInvoice;
  function downloadInvoice(invoiceId) {
    notify('Жишээ нэхэмжлэх #' + invoiceId + '-ийн татах файл байхгүй.');
  }

  window.submitOrgInvoice = submitOrgInvoice;
  async function submitOrgInvoice() {
    const btn = document.getElementById('submitInvoiceBtn');
    const toast = document.getElementById('formSuccessToast');
    const regInput = document.getElementById('orgRegisterInput');
    const nameInput = document.getElementById('orgNameInput');
    const emailInput = document.getElementById('orgEmailInput');
    const courseSelect = document.getElementById('courseSelect');

    if (!regInput.value || !nameInput.value || !emailInput.value) {
      return;
    }

    btn.disabled = true;
    btn.innerHTML = '<span class="material-symbols-outlined text-[20px] animate-spin">progress_activity</span><span>Илгээж байна...</span>';

    try {
      const response = await apiRequest('/api/org-invoices', {
        method: 'POST',
        body: JSON.stringify({
          regNo: regInput.value.trim(),
          orgName: nameInput.value.trim(),
          email: emailInput.value.trim(),
          plan: courseSelect ? courseSelect.options[courseSelect.selectedIndex].textContent : ''
        })
      });
      btn.innerHTML = '<span class="material-symbols-outlined text-[20px]">done_all</span><span>Хүсэлт хадгалагдлаа</span>';
      if (toast) {
        toast.textContent = response.message + ' Бодит нэхэмжлэх одоогоор үүсээгүй.';
        toast.classList.remove('hidden');
      }
      notify(response.message + ' Бодит нэхэмжлэх үүсээгүй.');
      document.getElementById('orgInvoiceForm').reset();
    } catch (error) {
      notify(error.message);
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span class="material-symbols-outlined text-[20px]">send</span><span>Нэхэмжлэх хүсэлт илгээх</span>';
    }
  }

  document.getElementById('lookupTaxBtn')?.addEventListener('click', function() {
    notify('Татварын улсын бүртгэлийн lookup үйлчилгээ холбогдоогүй байна.');
  });

  // Apply both the selected status and the search text to the same order rows.
  const filterBtns = document.querySelectorAll('.filter-btn');
  const searchInput = document.getElementById('searchInvoiceInput');
  function filterOrders() {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const filter = document.querySelector('.filter-btn[aria-pressed="true"]')?.dataset.orderStatus || '';
    document.querySelectorAll('#transactionTableBody tr[data-status]').forEach(row => {
      row.hidden = Boolean((filter && row.dataset.status !== filter) || !row.textContent.toLowerCase().includes(query));
    });
  }
  filterBtns.forEach(btn => {
    btn.addEventListener('click', function() {
      filterBtns.forEach(b => {
        b.setAttribute('aria-pressed', String(b === this));
        b.classList.remove('bg-primary', 'text-on-primary', 'font-semibold');
        b.classList.add('bg-surface-container', 'text-on-surface-variant', 'font-medium');
      });
      this.classList.remove('bg-surface-container', 'text-on-surface-variant', 'font-medium');
      this.classList.add('bg-primary', 'text-on-primary', 'font-semibold');
      filterOrders();
    });
  });

  searchInput?.addEventListener('input', filterOrders);

  document.getElementById('exportStatementBtn')?.addEventListener('click', async function() {
    this.disabled = true;
    try {
      const { orders } = await apiRequest('/api/me/orders');
      downloadCsv('edupulse-orders.csv', [
        ['Захиалга', 'Огноо', 'Сургалт', 'Төлөв', 'Хэлбэр', 'Дүн (₮)'],
        ...orders.map(order => [order.id, formatOrderDate(order.createdAt), order.courses,
          order.status, formatPaymentMethod(order.paymentMethod), order.total])
      ]);
    } catch (error) { notify(error.message); }
    finally { this.disabled = false; }
  });

  // Add Card trigger
  const pageRoot = this;
  document.getElementById('addCardBtn')?.addEventListener('click', function(event) {
    event.preventDefault();
    event.stopPropagation();
    if (pageRoot.querySelector('#add-card-dialog')) return;

    const dialog = document.getElementById('card-dialog-template').content.firstElementChild.cloneNode(true);
    pageRoot.appendChild(dialog);
    const form = dialog.querySelector('form');
    const numberInput = form.querySelector('#demo-card-number');
    const monthInput = form.querySelector('#card-month');
    const yearInput = form.querySelector('#card-year');
    const brandLabel = form.querySelector('#card-brand');
    const result = form.querySelector('.card-result');
    const button = form.querySelector('.card-continue');
    const savedCardList = dialog.querySelector('.saved-card-list');
    const touched = new Set();

    function cardBrand(firstFour) {
      if (/^4/.test(firstFour)) return 'Visa';
      const prefix = Number(firstFour);
      if (/^5[1-5]/.test(firstFour) || (prefix >= 2221 && prefix <= 2720)) return 'Mastercard';
      if (/^3[47]/.test(firstFour)) return 'American Express';
      if (prefix >= 3528 && prefix <= 3589) return 'JCB';
      return 'Other';
    }

    function cardBrandLabel(brand) {
      return brand === 'Other' ? 'Бусад банкны карт' : brand;
    }

    function setError(input, message) {
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', String(Boolean(message)));
      const error = dialog.querySelector('#' + input.id + '-error');
      if (error.textContent !== message) error.textContent = message;
    }

    function expiryYear() {
      const year = yearInput.value;
      return year.length === 2 ? 2000 + Number(year) : Number(year);
    }

    function validate(submitting = false) {
      const firstFour = numberInput.value;
      const month = monthInput.value;
      const year = yearInput.value;
      const now = new Date();
      const numberComplete = /^\d{4}$/.test(firstFour);
      const monthValid = /^\d{1,2}$/.test(month) && Number(month) >= 1 && Number(month) <= 12;
      const yearComplete = /^(\d{2}|\d{4})$/.test(year);
      const brand = numberComplete ? cardBrandLabel(cardBrand(firstFour)) : '';
      if (brandLabel.textContent !== brand) brandLabel.textContent = brand;

      const checkNumber = submitting || touched.has(numberInput) || /\D/.test(firstFour);
      setError(numberInput, checkNumber && !numberComplete ? 'Картын эхний 4 цифрийг оруулна уу.' : '');

      // A single zero can still become 01–09 as the user types.
      const checkMonth = submitting || touched.has(monthInput) || (month !== '' && month !== '0');
      setError(monthInput, checkMonth && !monthValid ? 'Сарыг 01–12 хооронд оруулна уу.' : '');

      const checkYear = submitting || touched.has(yearInput);
      let yearError = '';
      if ((!yearComplete && checkYear) || /\D/.test(year) || year.length > 4) {
        yearError = 'Жилийг 2 эсвэл 4 оронтой оруулна уу.';
      } else if (yearComplete && (year !== '20' || checkYear)) {
        const fullYear = expiryYear();
        if (fullYear < now.getFullYear() ||
            (monthValid && fullYear === now.getFullYear() && Number(month) < now.getMonth() + 1)) {
          yearError = 'Картын хугацаа дууссан байна. Сар, жилээ шалгана уу.';
        } else if (fullYear > 2200) {
          yearError = 'Карт дээрх дуусах жилийг шалгана уу.';
        }
      }
      setError(yearInput, yearError);
    }

    form.addEventListener('input', function() {
      result.textContent = '';
      validate();
    });
    form.addEventListener('focusout', function(event) {
      if (event.target.matches('input')) {
        touched.add(event.target);
        validate();
      }
    });
    monthInput.addEventListener('paste', function(event) {
      const pasted = event.clipboardData?.getData('text').trim();
      const date = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(pasted);
      if (!date) return;
      event.preventDefault();
      monthInput.value = date[1];
      yearInput.value = date[2];
      result.textContent = '';
      validate();
    });

    async function refreshSavedCards() {
      savedCardList.textContent = 'Уншиж байна…';
      try {
        const response = await apiRequest('/api/payment-methods');
        savedCardList.replaceChildren();
        if (!response.cards.length) {
          savedCardList.textContent = 'Одоогоор хадгалсан карт алга.';
          return;
        }
        response.cards.forEach(function(card) {
          const item = document.createElement('p');
          item.textContent = cardBrandLabel(card.brand) + ' · ' + (card.firstFour || '••••') + ' •••• •••• •••• · ' +
            String(card.expiryMonth).padStart(2, '0') + '/' + card.expiryYear;
          savedCardList.appendChild(item);
        });
      } catch (error) {
        savedCardList.textContent = error.message;
      }
    }

    form.addEventListener('submit', async function(event) {
      event.preventDefault();
      event.stopPropagation();
      if (button.disabled) return;
      validate(true);
      const invalid = form.querySelector('input:invalid');
      if (invalid) {
        invalid.focus();
        return;
      }

      const brand = cardBrand(numberInput.value);
      button.disabled = true;
      for (const input of [numberInput, monthInput, yearInput]) input.readOnly = true;
      button.textContent = 'Хадгалж байна…';
      result.textContent = '';
      try {
        await apiRequest('/api/payment-methods', {
          method: 'POST',
          body: JSON.stringify({
            brand,
            firstFour: numberInput.value,
            expiryMonth: Number(monthInput.value),
            expiryYear: expiryYear()
          })
        });
        form.reset();
        touched.clear();
        validate();
        result.textContent = cardBrandLabel(brand) + ' карт хадгалагдлаа.';
        await refreshSavedCards();
      } catch (error) {
        result.textContent = error.message;
      } finally {
        for (const input of [numberInput, monthInput, yearInput]) input.readOnly = false;
        button.disabled = false;
        button.textContent = 'Карт хадгалах';
      }
    });

    dialog.addEventListener('close', () => dialog.remove());
    dialog.querySelector('.close-card').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', function(event) {
      event.stopPropagation();
      if (event.target === dialog) dialog.close();
    });
    refreshSavedCards();
    dialog.showModal();
  });
      }
    },
    '15': {
      expose: [],
      init: function (document) {
    (function() {
      let currentStep = 1;
      const totalSteps = 4;

      const wizardTabs = document.querySelectorAll('.step-btn');
      const stepPanes = document.querySelectorAll('.step-pane');
      const prevBtn = document.getElementById('prevStepBtn');
      const nextBtn = document.getElementById('nextStepBtn');
      const stepCounter = document.getElementById('stepCounterText');
      const topPublishBtn = document.getElementById('topPublishBtn');
      const finalPublishBtn = document.getElementById('finalPublishBtn');

      function updateStep(newStep) {
        if (newStep < 1 || newStep > totalSteps) return;
        currentStep = newStep;

        // Hide all panes
        stepPanes.forEach((pane, idx) => {
          if (idx + 1 === currentStep) {
            pane.classList.remove('hidden');
          } else {
            pane.classList.add('hidden');
          }
        });

        // Update tabs styling
        wizardTabs.forEach((tab) => {
          const s = parseInt(tab.getAttribute('data-step'), 10);
          const numBadge = tab.querySelector('.step-num');
          const title = tab.querySelector('.font-title-md');

          if (s === currentStep) {
            tab.classList.add('bg-surface-container');
            numBadge.className = 'step-num w-7 h-7 rounded-xl bg-primary text-on-primary font-headline-sm text-xs flex items-center justify-center font-bold';
            title.className = 'font-title-md text-title-md text-primary truncate';
          } else if (s < currentStep) {
            tab.classList.remove('bg-surface-container');
            numBadge.className = 'step-num w-7 h-7 rounded-xl bg-primary text-on-primary font-headline-sm text-xs flex items-center justify-center font-bold';
            title.className = 'font-title-md text-title-md text-surface-tint truncate';
          } else {
            tab.classList.remove('bg-surface-container');
            numBadge.className = 'step-num w-7 h-7 rounded-xl bg-surface-container-high text-secondary group-hover:text-primary font-headline-sm text-xs flex items-center justify-center font-bold';
            title.className = 'font-title-md text-title-md text-secondary group-hover:text-primary truncate';
          }
        });

        // Update Prev button
        if (currentStep === 1) {
          prevBtn.disabled = true;
          prevBtn.classList.add('opacity-50', 'cursor-not-allowed');
        } else {
          prevBtn.disabled = false;
          prevBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        }

        // Update Next button
        if (currentStep === totalSteps) {
          nextBtn.innerHTML = 'Нийтлэх <span class="material-symbols-outlined text-base">rocket_launch</span>';
        } else {
          nextBtn.innerHTML = 'Дараах алхам <span class="material-symbols-outlined text-base">arrow_forward</span>';
        }

        // Counter text
        if (stepCounter) {
          stepCounter.textContent = 'Алхам ' + currentStep + ' / ' + totalSteps;
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      // Tab clicks
      wizardTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          const step = parseInt(tab.getAttribute('data-step'), 10);
          updateStep(step);
        });
      });

      // Prev / Next actions
      prevBtn.addEventListener('click', () => {
        if (currentStep > 1) updateStep(currentStep - 1);
      });

      nextBtn.addEventListener('click', () => {
        if (currentStep < totalSteps) {
          updateStep(currentStep + 1);
        } else {
          finalPublishBtn.click();
        }
      });

      topPublishBtn.addEventListener('click', () => updateStep(4));
    })();
      }
    },
    '16': {
      expose: [],
      init: function (document) {
  (function() {
    // Interactive Modal Controller
    const modal = document.getElementById('new-topic-modal');
    const modalCard = document.getElementById('modal-card');
    const openBtns = [
      document.getElementById('open-new-topic-btn'),
      document.getElementById('open-new-topic-btn-side')
    ];
    const closeBtn = document.getElementById('close-modal-btn');
    const cancelBtn = document.getElementById('cancel-modal-btn');
    const publishBtn = document.getElementById('publish-topic-btn');
    const topicList = document.querySelector('main main');
    const titleInput = modal && modal.querySelector('input[type="text"]');
    const categoryInput = modal && modal.querySelector('select');
    const bodyInput = modal && modal.querySelector('textarea');

    function renderForumPost(post) {
      const card = document.createElement('article');
      card.setAttribute('data-forum-post', String(post.id));
      card.className = 'bg-surface-container rounded-xl p-space-md shadow-sm';
      const heading = document.createElement('h2');
      heading.className = 'font-headline-sm text-headline-sm text-primary font-bold';
      heading.textContent = post.title;
      const meta = document.createElement('p');
      meta.className = 'mt-1 text-xs text-outline';
      meta.textContent = post.author + ' · ' + post.category + ' · ' + post.createdAt;
      const body = document.createElement('p');
      body.className = 'mt-3 text-on-surface-variant whitespace-pre-wrap';
      body.textContent = post.body;
      card.append(heading, meta, body);
      return card;
    }

    async function loadForumPosts() {
      if (!topicList) return;
      const response = await apiRequest('/api/forum/posts');
      // Members' posts from the server go first; the example discussions stay below them.
      topicList.querySelectorAll('article[data-forum-post]').forEach(article => article.remove());
      const firstExample = topicList.querySelector('article');
      response.posts.forEach(post => topicList.insertBefore(renderForumPost(post), firstExample));
      if (forumRoot && typeof forumRoot.__epForumApply === 'function') forumRoot.__epForumApply();
    }
    const forumRoot = current ? current.root : null;

    function openModal() {
      if (!modal) return;
      modal.classList.remove('hidden');
      setTimeout(() => {
        modal.classList.remove('opacity-0');
        modalCard.classList.remove('scale-95');
        modalCard.classList.add('scale-100');
      }, 10);
    }

    function closeModal() {
      if (!modal) return;
      modal.classList.add('opacity-0');
      modalCard.classList.remove('scale-100');
      modalCard.classList.add('scale-95');
      setTimeout(() => {
        modal.classList.add('hidden');
      }, 200);
    }

    openBtns.forEach(btn => {
      if (btn) btn.addEventListener('click', openModal);
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
    if (publishBtn) {
      publishBtn.addEventListener('click', async () => {
        if (!currentUser) {
          notify('Нийтлэл оруулахын тулд эхлээд нэвтэрнэ үү.');
          go('02', true);
          return;
        }
        publishBtn.disabled = true;
        try {
          await apiRequest('/api/forum/posts', {
            method: 'POST',
            body: JSON.stringify({
              title: titleInput ? titleInput.value.trim() : '',
              category: categoryInput ? categoryInput.value : 'general',
              body: bodyInput ? bodyInput.value.trim() : ''
            })
          });
          if (titleInput) titleInput.value = '';
          if (bodyInput) bodyInput.value = '';
          closeModal();
          await loadForumPosts();
          notify('Нийтлэл серверт хадгалагдлаа.');
        } catch (error) {
          notify(error.message);
        } finally {
          publishBtn.disabled = false;
        }
      });
    }

    loadForumPosts().catch(error => notify(error.message));

    // Modal background click close
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
    }

    // Upvote / Downvote interactive micro-counter
    const voteButtons = document.querySelectorAll('.vote-btn');
    voteButtons.forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        const parent = this.closest('div');
        const countSpan = parent.querySelector('span.font-title-md');
        if (!countSpan) return;
        let current = parseInt(countSpan.textContent, 10) || 0;
        const type = this.getAttribute('data-vote');
        
        if (type === 'up') {
          if (!this.classList.contains('text-primary')) {
            current += 1;
            this.classList.add('text-primary');
          } else {
            current -= 1;
            this.classList.remove('text-primary');
          }
        } else if (type === 'down') {
          current = Math.max(0, current - 1);
        }
        countSpan.textContent = current;
      });
    });

    // Keyboard shortcut for Cmd+K search focus
    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('forum-search-input');
        if (searchInput) searchInput.focus();
      }
    });
  })();
      }
    },
    '19': {
      expose: [],
      init: function (document) {
        document.querySelectorAll('button[data-settings-section]').forEach(function (button) {
          button.addEventListener('click', function () {
            activateSettingsTab(document, button);
          });
        });
        var form = document.getElementById('profile-form');
        if (form) {
          form.addEventListener('submit', async function (event) {
            event.preventDefault();
            event.stopImmediatePropagation();
            var email = document.getElementById('profile-email');
            var firstName = document.getElementById('profile-firstname');
            var lastName = document.getElementById('profile-lastname');
            var phone = document.getElementById('profile-phone');
            var title = document.getElementById('profile-title');
            var bio = document.getElementById('profile-bio');
            var github = document.getElementById('profile-github');
            var portfolio = document.getElementById('profile-portfolio');
            var linkedin = document.getElementById('profile-linkedin');
            var language = document.getElementById('profile-language');
            var submit = form.querySelector('button[type="submit"]');
            if (submit) submit.disabled = true;
            try {
              var result = await apiRequest('/api/profile', {
                method: 'PATCH',
                body: JSON.stringify({
                  fullName: [lastName ? lastName.value.trim() : '', firstName ? firstName.value.trim() : ''].filter(Boolean).join(' ').trim(),
                  phone: phone ? phone.value.trim() : '',
                  title: title ? title.value.trim() : '',
                  bio: bio ? bio.value.trim() : '',
                  github: github ? github.value.trim() : '',
                  portfolio: portfolio ? portfolio.value.trim() : '',
                  linkedin: linkedin ? linkedin.value.trim() : '',
                  language: language ? language.value : 'mn'
                })
              });
              if (email) email.value = result.profile.email;
              var status = form.querySelector('[data-profile-status]');
              if (status) {
                status.textContent = 'Өөрчлөлтийг амжилттай хадгаллаа.';
                status.classList.remove('hidden');
              }
            } catch (error) {
              var status = form.querySelector('[data-profile-status]');
              if (status) {
                status.textContent = error.message;
                status.classList.remove('hidden');
              }
            } finally {
              if (submit) submit.disabled = false;
            }
          });
        }
        document.addEventListener('click', function (event) {
          var action = event.target.closest('[data-settings-action]');
          if (!action) return;
          var actionName = action.getAttribute('data-settings-action');
          if (actionName === 'logout') {
            event.preventDefault();
            signOutCurrentUser().catch(function (error) { notify(error.message); });
            return;
          }
          if (actionName === 'add-card') {
            event.preventDefault();
            go('14', true);
            return;
          }
          if (actionName === 'edit-profile') {
            event.preventDefault();
            var profileTab = document.querySelector('button[data-settings-section="profile"]');
            if (profileTab) activateSettingsTab(document, profileTab);
            return;
          }
          if (actionName === 'save-notifications') {
            event.preventDefault();
            var values = {};
            document.querySelectorAll('[data-setting-key]').forEach(function (input) {
              values[input.getAttribute('data-setting-key')] = input.checked;
            });
            apiRequest('/api/state/settings', {
              method: 'PUT',
              body: JSON.stringify({ value: values })
            }).then(function () {
              action.textContent = 'Хадгалагдлаа';
            }).catch(function (error) {
              action.textContent = error.message;
            });
            return;
          }
          if (actionName === 'save-learning') {
            event.preventDefault();
            var minutes = Number(document.getElementById('learning-daily')?.value || 60);
            var focus = document.getElementById('learning-focus')?.value || 'development';
            apiRequest('/api/state/progress', {
              method: 'PUT',
              body: JSON.stringify({ value: { minutes: minutes, focus: focus } })
            }).then(function () {
              action.textContent = 'Хадгалагдлаа';
            }).catch(function (error) {
              action.textContent = error.message;
            });
          }
        });
        apiRequest('/api/profile').then(function (result) {
          var profile = result.profile;
          var fields = {
            'profile-email': profile.email,
            'profile-phone': profile.phone,
            'profile-title': profile.title,
            'profile-bio': profile.bio,
            'profile-github': profile.github,
            'profile-portfolio': profile.portfolio,
            'profile-linkedin': profile.linkedin
          };
          Object.keys(fields).forEach(function (id) {
            var input = document.getElementById(id);
            if (input) input.value = fields[id] || '';
          });
          var nameParts = String(profile.fullName || '').trim().split(/\s+/);
          var lastName = document.getElementById('profile-lastname');
          var firstName = document.getElementById('profile-firstname');
          if (lastName) lastName.value = nameParts.slice(0, -1).join(' ') || nameParts[0] || '';
          if (firstName) firstName.value = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
          var language = document.getElementById('profile-language');
          if (language) language.value = profile.language || 'mn';
        }).catch(function () {});
      }
    },
    '20': {
      expose: [],
      init: function (document) {
// (no script on this page)
      }
    },
    '21': {
      expose: [],
      init: function (document) {
    (function () {
      const filterBtns = document.querySelectorAll('.filter-btn');
      const searchInput = document.getElementById('search-input');
      const sortSelect = document.getElementById('sort-select');
      const grid = document.getElementById('projects-grid');
      const cards = Array.from(document.querySelectorAll('.project-card'));

      let currentCategory = 'all';
      let searchQuery = '';

      function applyFilters() {
        cards.forEach((card) => {
          const category = card.getAttribute('data-category');
          const title = card.querySelector('h3').textContent.toLowerCase();
          const desc = card.querySelector('p').textContent.toLowerCase();

          const matchesCat = currentCategory === 'all' || category === currentCategory;
          const matchesSearch = !searchQuery || title.includes(searchQuery) || desc.includes(searchQuery);

          if (matchesCat && matchesSearch) {
            card.classList.remove('hidden');
          } else {
            card.classList.add('hidden');
          }
        });
      }

      function applySorting() {
        const sortMode = sortSelect.value;
        const sortedCards = [...cards].sort((a, b) => {
          if (sortMode === 'upvotes') {
            return parseInt(b.getAttribute('data-upvotes'), 10) - parseInt(a.getAttribute('data-upvotes'), 10);
          } else if (sortMode === 'curator') {
            const aCurator = a.textContent.includes('Ментор') ? 1 : 0;
            const bCurator = b.textContent.includes('Ментор') ? 1 : 0;
            return bCurator - aCurator;
          } else {
            return new Date(b.getAttribute('data-date')) - new Date(a.getAttribute('data-date'));
          }
        });

        sortedCards.forEach((c) => grid.appendChild(c));
      }

      filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          filterBtns.forEach((b) => {
            b.classList.remove('active', 'bg-primary', 'text-on-primary', 'font-semibold');
            b.classList.add('text-on-surface-variant');
          });
          btn.classList.add('active', 'bg-primary', 'text-on-primary', 'font-semibold');
          btn.classList.remove('text-on-surface-variant');
          currentCategory = btn.getAttribute('data-filter');
          applyFilters();
        });
      });

      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          searchQuery = e.target.value.trim().toLowerCase();
          applyFilters();
        });
      }

      if (sortSelect) {
        sortSelect.addEventListener('change', () => {
          applySorting();
        });
      }

      // Upvote Micro-interaction
      document.querySelectorAll('.upvote-btn').forEach((button) => {
        button.addEventListener('click', function (e) {
          e.preventDefault();
          const isVoted = this.getAttribute('data-voted') === 'true';
          const counter = this.querySelector('.upvote-counter');
          let currentVal = parseInt(this.getAttribute('data-count'), 10);

          if (!isVoted) {
            currentVal += 1;
            this.setAttribute('data-voted', 'true');
            this.classList.remove('bg-surface-container', 'text-on-surface');
            this.classList.add('bg-primary', 'text-on-primary');
            this.querySelector('.material-symbols-outlined').classList.remove('text-primary');
            this.querySelector('.material-symbols-outlined').classList.add('text-on-primary');
          } else {
            currentVal -= 1;
            this.removeAttribute('data-voted');
            this.classList.add('bg-surface-container', 'text-on-surface');
            this.classList.remove('bg-primary', 'text-on-primary');
            this.querySelector('.material-symbols-outlined').classList.add('text-primary');
            this.querySelector('.material-symbols-outlined').classList.remove('text-on-primary');
          }
          this.setAttribute('data-count', currentVal);
          this.closest('.project-card').setAttribute('data-upvotes', currentVal);
          counter.textContent = currentVal;
        });
      });

      const openSubmit = document.getElementById('project-submit-open');
      const closeSubmit = document.getElementById('project-submit-close');
      const cancelSubmit = document.getElementById('project-submit-cancel');
      const submitModal = document.getElementById('project-submit-modal');
      const submitForm = document.getElementById('project-submit-form');
      const submitSave = document.getElementById('project-submit-save');
      const submitError = document.getElementById('project-submit-error');

      function setSubmitModal(open) {
        submitModal.classList.toggle('hidden', !open);
        submitModal.classList.toggle('flex', open);
        document.body.style.overflow = open ? 'hidden' : '';
        if (open) document.getElementById('project-title').focus();
      }

      if (openSubmit) openSubmit.addEventListener('click', () => setSubmitModal(true));
      if (closeSubmit) closeSubmit.addEventListener('click', () => setSubmitModal(false));
      if (cancelSubmit) cancelSubmit.addEventListener('click', () => setSubmitModal(false));
      if (submitModal) submitModal.addEventListener('click', (event) => {
        if (event.target === submitModal) setSubmitModal(false);
      });

      if (submitForm) submitForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        submitError.classList.add('hidden');
        submitSave.disabled = true;
        submitSave.textContent = 'Илгээж байна...';

        const payload = {
          title: document.getElementById('project-title').value,
          category: document.getElementById('project-category').value,
          liveUrl: document.getElementById('project-live-url').value,
          repoUrl: document.getElementById('project-repo-url').value,
          description: document.getElementById('project-description').value
        };

        try {
          const response = await fetch('/api/project-submissions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            credentials: 'same-origin'
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Бүртгэхэд алдаа гарлаа');
          submitForm.reset();
          setSubmitModal(false);
          notify(data.message);
        } catch (error) {
          submitError.textContent = error.message;
          submitError.classList.remove('hidden');
        } finally {
          submitSave.disabled = false;
          submitSave.textContent = 'Бүртгэх';
        }
      });
    })();
  
      }
    },
    '22': {
      expose: ['switchTab'],
      init: function (document) {
window.switchTab = switchTab;
    function switchTab(tabId) {
      const tabs = ['notes', 'assignment', 'qa', 'privatenotes'];
      tabs.forEach(id => {
        const content = document.getElementById('tabContent-' + id);
        const btn = document.getElementById('tabBtn-' + id);
        if (!content || !btn) return;
        
        if (id === tabId) {
          content.classList.remove('hidden');
          btn.classList.add('text-primary', 'bg-surface-container-lowest', 'font-bold', 'shadow-sm');
          btn.classList.remove('text-on-surface-variant');
        } else {
          content.classList.add('hidden');
          btn.classList.remove('text-primary', 'bg-surface-container-lowest', 'font-bold', 'shadow-sm');
          btn.classList.add('text-on-surface-variant');
        }
      });
    }

    
      }
    },
    '23': {
      expose: [],
      init: function (document) {
    document.addEventListener('DOMContentLoaded', () => {
      // FAQ Accordion Behavior
      const accordionItems = document.querySelectorAll('.faq-item');
      
      accordionItems.forEach(item => {
        const toggleBtn = item.querySelector('.faq-toggle');
        const content = item.querySelector('.faq-content');
        const icon = item.querySelector('.faq-icon');
        
        toggleBtn.addEventListener('click', () => {
          const isOpen = !content.classList.contains('hidden');
          
          // Close all other accordions for clean single-view reading
          accordionItems.forEach(otherItem => {
            const otherContent = otherItem.querySelector('.faq-content');
            const otherIcon = otherItem.querySelector('.faq-icon');
            if (otherContent !== content) {
              otherContent.classList.add('hidden');
              otherIcon.textContent = 'expand_more';
              otherIcon.classList.remove('rotate-180');
            }
          });
          
          if (isOpen) {
            content.classList.add('hidden');
            icon.textContent = 'expand_more';
            icon.classList.remove('rotate-180');
          } else {
            content.classList.remove('hidden');
            icon.textContent = 'expand_less';
            icon.classList.add('rotate-180');
          }
        });
      });

      // Quick keyword injection into search bar
      const searchInput = document.getElementById('kb-search-input');
      const keywordButtons = document.querySelectorAll('button:not(.faq-toggle)');
      keywordButtons.forEach(btn => {
        if (btn.closest('.font-body-sm') && searchInput) {
          btn.addEventListener('click', () => {
            searchInput.value = btn.textContent.trim();
            searchInput.focus();
          });
        }
      });
    });
  
      }
    },
    '24': {
      expose: [],
      init: function (document) {
  (function initNotificationHub() {
    const pills = document.querySelectorAll('.tab-pill');
    pills.forEach(pill => {
      pill.addEventListener('click', () => {
        const selected = pill.textContent.trim().toLowerCase();
        pills.forEach(p => {
          p.classList.remove('bg-primary', 'text-on-primary', 'font-semibold');
          p.classList.add('text-on-surface-variant');
        });
        pill.classList.remove('text-on-surface-variant');
        pill.classList.add('bg-primary', 'text-on-primary', 'font-semibold');

        const list = document.getElementById('notificationList');
        const chat = document.getElementById('chatStream');
        const form = document.getElementById('chatForm');
        if (list) list.classList.toggle('hidden', selected === 'зурвас');
        if (chat) chat.classList.toggle('hidden', selected !== 'зурвас');
        if (form) form.classList.toggle('hidden', selected !== 'зурвас');
        if (list && selected !== 'зурвас') {
          list.querySelectorAll(':scope > *').forEach(item => {
            const text = item.textContent.toLowerCase();
            const matches = selected === 'бүх мэдэгдэл' ||
              (selected === 'даалгавар' && /даалгавар|шалгалт|үнэлгээ/.test(text)) ||
              (selected === 'багш' && /багш|teacher|ментор/.test(text)) ||
              (selected === 'систем' && /систем|шинэ хөтөлбөр|зар/.test(text));
            item.classList.toggle('hidden', !matches);
          });
        }
      });
    });

    const markReadBtn = document.getElementById('markAllReadBtn');
    if (markReadBtn) {
      markReadBtn.addEventListener('click', async () => {
        try {
          await apiRequest('/api/notifications/read-all', { method: 'POST' });
          markReadBtn.innerHTML = '<span class="material-symbols-outlined text-[18px] text-primary">check</span><span>Бүгдийг уншсан</span>';
          loadNotifications();
        } catch (error) {
          notify(error.message);
        }
      });
    }

    const chatForm = document.getElementById('chatForm');
    const messageInput = document.getElementById('messageInput');
    const chatStream = document.getElementById('chatStream');
    const notificationList = document.getElementById('notificationList');

    function renderMessage(message) {
      const wrapper = document.createElement('div');
      wrapper.className = 'flex items-start justify-end gap-space-md max-w-[85%] self-end';
      const body = document.createElement('p');
      body.className = 'p-space-md rounded-2xl rounded-tr-sm bg-primary text-on-primary';
      body.textContent = message.body;
      wrapper.appendChild(body);
      return wrapper;
    }

    async function loadNotifications() {
      if (!notificationList) return;
      const response = await apiRequest('/api/notifications');
      notificationList.replaceChildren();
      if (!response.notifications.length) {
        const empty = document.createElement('p');
        empty.className = 'p-space-md text-on-surface-variant';
        empty.textContent = 'Одоогоор мэдэгдэл алга.';
        notificationList.appendChild(empty);
        return;
      }
      response.notifications.forEach(notification => {
        const card = document.createElement('article');
        card.className = 'p-space-md rounded-xl bg-surface-container-low shadow-sm';
        const title = document.createElement('h2');
        title.className = 'font-title-md text-title-md text-primary font-semibold';
        title.textContent = notification.title;
        const body = document.createElement('p');
        body.className = 'mt-1 text-on-surface-variant';
        body.textContent = notification.body;
        card.append(title, body);
        notificationList.appendChild(card);
      });
    }

    async function loadMessages() {
      if (!chatStream) return;
      const response = await apiRequest('/api/chat/messages');
      chatStream.replaceChildren();
      if (!response.messages.length) {
        const empty = document.createElement('p');
        empty.className = 'm-auto text-center text-on-surface-variant';
        empty.textContent = 'Зурвасын түүх одоогоор хоосон байна.';
        chatStream.appendChild(empty);
        return;
      }
      response.messages.forEach(message => chatStream.appendChild(renderMessage(message)));
    }

    if (chatForm && messageInput && chatStream) {
      messageInput.placeholder = 'Зурвасаа бичнэ үү...';
      chatForm.addEventListener('submit', async event => {
        event.preventDefault();
        event.stopImmediatePropagation();
        const body = messageInput.value.trim();
        if (!body) return;
        const submit = chatForm.querySelector('button[type="submit"]');
        if (submit) submit.disabled = true;
        try {
          const response = await apiRequest('/api/chat/messages', {
            method: 'POST',
            body: JSON.stringify({ body })
          });
          chatStream.appendChild(renderMessage(response.message));
          messageInput.value = '';
          notify(response.notice);
        } catch (error) {
          notify(error.message);
        } finally {
          if (submit) submit.disabled = false;
        }
      });
    }

    loadNotifications().catch(error => notify(error.message));
    loadMessages().catch(error => notify(error.message));
  })();
      }
    },
    '25': {
      expose: [],
      init: function (document) {
    (function initEduPulseAbout() {
      const modal = document.getElementById('mentorDialog');
      const openBtn = document.getElementById('mentorModalTrigger');
      const closeBtn = document.getElementById('mentorDialogClose');
      const cancelBtn = document.getElementById('mentorDialogCancel');
      const form = document.getElementById('mentorForm');

      function openModal() {
        if (!modal) return;
        modal.classList.remove('opacity-0', 'pointer-events-none');
        modal.classList.add('opacity-100', 'pointer-events-auto');
      }

      function closeModal() {
        if (!modal) return;
        modal.classList.add('opacity-0', 'pointer-events-none');
        modal.classList.remove('opacity-100', 'pointer-events-auto');
      }

      if (openBtn) openBtn.addEventListener('click', openModal);
      if (closeBtn) closeBtn.addEventListener('click', closeModal);
      if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
      if (form) {
        form.addEventListener('submit', async function (event) {
          event.preventDefault();
          const inputs = form.querySelectorAll('input');
          const submit = form.querySelector('button[type="submit"]');
          if (submit) submit.disabled = true;
          try {
            const response = await apiRequest('/api/mentor-requests', {
              method: 'POST',
              body: JSON.stringify({
                name: inputs[0] ? inputs[0].value.trim() : '',
                email: inputs[1] ? inputs[1].value.trim() : '',
                profile: inputs[2] ? inputs[2].value.trim() : ''
              })
            });
            closeModal();
            form.reset();
            notify(response.message);
          } catch (error) {
            notify(error.message);
          } finally {
            if (submit) submit.disabled = false;
          }
        });
      }
    })();
  
      }
    },
    '27': {
      expose: [],
      init: function () {}
    },
    '28': {
      expose: [],
      init: function (document) {
        var form = document.getElementById('contact-inquiry-form');
        if (!form) return;
        form.addEventListener('submit', async function (event) {
          event.preventDefault();
          var data = new FormData(form);
          var submit = form.querySelector('button[type="submit"]');
          if (submit) submit.disabled = true;
          try {
            var response = await apiRequest('/api/contact', {
              method: 'POST',
              body: JSON.stringify({
                name: String(data.get('name') || ''),
                email: String(data.get('email') || ''),
                plan: String(data.get('plan') || ''),
                message: String(data.get('message') || '')
              })
            });
            form.reset();
            notify(response.message);
          } catch (error) {
            notify(error.message);
          } finally {
            if (submit) submit.disabled = false;
          }
        });
      }
    },
    '29': {
      expose: [],
      init: function () {}
    },
    '30': {
      expose: [],
      init: function (document) {
        var form = document.getElementById('forgot-password-form');
        if (!form) return;
        form.addEventListener('submit', async function (event) {
          event.preventDefault();
          event.stopImmediatePropagation();
          var email = document.getElementById('forgot-email');
          var password = document.getElementById('forgot-password');
          var confirmation = document.getElementById('forgot-password-confirm');
          var alert = document.getElementById('forgot-alert');
          var submit = form.querySelector('button[type="submit"]');
          if (password.value !== confirmation.value) {
            alert.textContent = 'Нууц үг таарахгүй байна.';
            alert.classList.remove('hidden');
            confirmation.focus();
            return;
          }
          if (submit) submit.disabled = true;
          try {
            await apiRequest('/api/auth/forgot', {
              method: 'POST',
              body: JSON.stringify({
                email: email.value.trim(),
                password: password.value
              })
            });
            window.sessionStorage.setItem('ep-reset-email', email.value.trim());
            form.reset();
            alert.textContent = 'Нууц үг амжилттай шинэчлэгдлээ. Нэвтрэх хуудас руу шилжиж байна...';
            alert.classList.remove('hidden');
            setTimeout(function () { window.location.href = 'p02.html'; }, 1200);
          } catch (error) {
            alert.textContent = error.message;
            alert.classList.remove('hidden');
          } finally {
            if (submit) submit.disabled = false;
          }
        });
      }
    }
  };

  /* ---------------------------------------------------------------------
     3. Mounting
     --------------------------------------------------------------------- */
  var app = document.getElementById('ep-app');
  var pagePicker = document.getElementById('ep-page-picker');
  var current = null;   // { id, root, sandbox }
  var epDarkMode = window.localStorage.getItem('ep-theme') === 'dark';
  var CART_STORAGE_KEY = 'ep-cart-items';
  var currentUser = null;
  var cartSyncQueue = Promise.resolve();

  async function apiRequest(path, options) {
    var config = options || {};
    var headers = Object.assign({}, config.headers || {});
    if (config.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
    var response = await fetch(path, Object.assign({
      credentials: 'same-origin'
    }, config, { headers: headers }));
    var data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.error || 'Серверийн хүсэлт амжилтгүй боллоо.');
    return data;
  }

  async function syncAuthHeader() {
    var link = document.querySelector('#ep-site-header .ep-login');
    try {
      var data = await apiRequest('/api/auth/me');
      currentUser = data.user;
      if (!currentUser) {
        if (link) {
          link.textContent = 'Нэвтрэх';
          link.href = 'p02.html';
          link.removeAttribute('title');
        }
        return null;
      }
      if (link) {
        link.textContent = 'Гарах';
        link.href = '#';
        link.title = currentUser.email || '';
      }
      return currentUser;
    } catch (error) {
      if (/Эхлээд нэвтэрнэ үү|Хэрэглэгч олдсонгүй|session|сесс/i.test(error.message)) {
        currentUser = null;
        if (link) {
          link.textContent = 'Нэвтрэх';
          link.href = 'p02.html';
          link.removeAttribute('title');
        }
        return null;
      }
      console.error('Unable to verify the current user.', error);
      return null;
    }
  }

  async function replaceServerCart(items) {
    if (!currentUser) throw new Error('Сагсаа серверт хадгалахын тулд нэвтэрнэ үү.');
    var titles = items.map(function (item) { return item.title; }).filter(Boolean);
    await apiRequest('/api/cart', {
      method: 'PUT',
      body: JSON.stringify({ items: titles })
    });
    var result = await apiRequest('/api/cart');
    var saved = result.items.map(function (item) {
      return {
        id: item.title,
        slug: item.slug,
        title: item.title,
        instructor: item.instructor || '',
        price: Number(item.price),
        originalPrice: Number(item.price),
        image: ''
      };
    });
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(saved));
    syncCartBadge();
    return saved;
  }

  async function refreshServerCart(root) {
    if (!currentUser) return;
    try {
      await cartSyncQueue.catch(function () {});
      var result = await apiRequest('/api/cart');
      var items = result.items.map(function (item) {
        return {
          id: item.title,
          slug: item.slug,
          title: item.title,
          instructor: item.instructor || '',
          price: Number(item.price),
          originalPrice: Number(item.price),
          image: ''
        };
      });
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      syncCartBadge();
      if (root) {
        renderCartPage(root);
        syncAddedButtons(root);
      }
    } catch (error) {
      console.error('Unable to load the server cart.', error);
      notify(error.message);
    }
  }

  async function signOutCurrentUser() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    currentUser = null;
    window.localStorage.removeItem(CART_STORAGE_KEY);
    var link = document.querySelector('#ep-site-header .ep-login');
    if (link) {
      link.textContent = 'Нэвтрэх';
      link.href = 'p02.html';
      link.removeAttribute('title');
    }
    syncCartBadge();
    go('01', true);
  }

  function readCart() {
    var stored = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!stored) return [];

    try {
      var items = JSON.parse(stored);
      if (!Array.isArray(items)) throw new Error('Stored cart is not an array.');
      return items.filter(function (item) {
        return item && typeof item.id === 'string' &&
          typeof item.title === 'string' && Number.isFinite(Number(item.price));
      });
    } catch (error) {
      console.error('Unable to read the saved cart.', error);
      notify('Сагсны мэдээллийг уншихад алдаа гарлаа.');
      return [];
    }
  }

  function writeCart(items) {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      syncCartBadge();
      if (currentUser) {
        cartSyncQueue = cartSyncQueue
          .catch(function () {})
          .then(function () { return replaceServerCart(items); });
        cartSyncQueue.catch(function (error) { notify(error.message); });
      }
      return true;
    } catch (error) {
      console.error('Unable to save the cart.', error);
      notify('Сагсыг хадгалах боломжгүй байна.');
      return false;
    }
  }

  function formatCartPrice(amount) {
    return new Intl.NumberFormat('mn-MN').format(amount) + '₮';
  }

  function downloadCsv(name, rows) {
    const csv = rows.map(row => row.map(cell => {
      let value = String(cell ?? '');
      if (/^\s*[=+@-]/.test(value)) value = "'" + value;
      return '"' + value.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateCartCount(root, count) {
    if (!root) return;
    root.querySelectorAll('[data-cart-count]').forEach(function (badge) {
      badge.textContent = String(count);
    });
  }

  function cartItemFromButton(button) {
    var card = button.closest('.group');
    if (!card) return null;

    var title = card.querySelector('h3');
    var currentPrice = card.querySelector('.font-headline-sm.text-headline-sm.text-primary.font-bold');
    var originalPrice = card.querySelector('.line-through');
    var instructor = card.querySelector('.font-label-md.text-label-md.text-on-surface.font-semibold') ||
      card.querySelector('img.rounded-full + span');
    var image = card.querySelector('img');
    var price = currentPrice ? Number(currentPrice.textContent.replace(/[^\d]/g, '')) : 0;
    if (!title || !currentPrice || !Number.isFinite(price)) return null;

    return {
      id: title.textContent.trim(),
      title: title.textContent.trim(),
      instructor: instructor ? instructor.textContent.trim() : '',
      price: price,
      originalPrice: originalPrice ? Number(originalPrice.textContent.replace(/[^\d]/g, '')) : price,
      image: image ? image.getAttribute('src') : ''
    };
  }

  function renderCartPage(root) {
    var container = root.querySelector('#cart-items-container');
    if (!container) return;

    var items = readCart();
    var count = root.querySelector('#cart-count-display');
    if (count) count.textContent = String(items.length);
    var headerCount = root.querySelector('#checkout-header-cart-count');
    if (headerCount) headerCount.textContent = String(items.length);
    updateCartCount(root, items.length);

    var total = 0;
    var originalTotal = 0;
    container.innerHTML = '';
    if (!items.length) {
      container.innerHTML = '<div class="rounded-lg bg-surface-container-high p-space-lg text-center"><p class="font-body-md text-body-md text-on-surface-variant">Таны сагс хоосон байна. Сургалт сонгож нэмнэ үү.</p><a class="mt-space-sm inline-flex items-center gap-1 font-label-md text-label-md text-primary" href="#p03">Сургалт сонгох <span class="material-symbols-outlined text-[18px]">arrow_forward</span></a></div>';
    }

    items.forEach(function (item) {
      var row = document.createElement('article');
      row.className = 'bg-surface-container-high rounded-lg p-space-md flex flex-col sm:flex-row gap-space-md';
      row.setAttribute('data-cart-item', item.id);

      var image = document.createElement('img');
      image.className = 'w-full sm:w-44 h-28 rounded-lg object-cover bg-surface-container-lowest';
      image.alt = item.title;
      if (item.image) image.src = item.image;

      var imageWrap = document.createElement('div');
      imageWrap.className = 'w-full sm:w-44 h-28 shrink-0';
      if (item.image) {
        imageWrap.appendChild(image);
      } else {
        imageWrap.className += ' flex items-center justify-center rounded-lg bg-surface-container-lowest text-primary';
        imageWrap.innerHTML = '<span class="material-symbols-outlined text-[40px]">' +
          (item.kind === 'plan' ? 'workspace_premium' : 'school') + '</span>';
      }

      var details = document.createElement('div');
      details.className = 'flex flex-col justify-between flex-1 min-w-0';
      var heading = document.createElement('div');
      heading.className = 'flex items-start justify-between gap-space-sm';
      var title = document.createElement('h3');
      title.className = 'font-title-md text-title-md text-primary leading-tight';
      title.textContent = item.title;
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'text-on-surface-variant hover:text-primary p-1 rounded transition-colors shrink-0';
      remove.setAttribute('aria-label', 'Хасах');
      remove.setAttribute('data-cart-remove', item.id);
      remove.innerHTML = '<span class="material-symbols-outlined text-[20px]">delete_outline</span>';
      heading.appendChild(title);
      heading.appendChild(remove);

      var instructor = document.createElement('p');
      instructor.className = 'pt-2 font-body-sm text-body-sm text-on-surface-variant';
      instructor.textContent = item.instructor;
      var price = document.createElement('p');
      price.className = 'pt-space-sm font-headline-sm text-headline-sm text-primary font-bold';
      price.textContent = formatCartPrice(Number(item.price));
      details.appendChild(heading);
      if (item.instructor) details.appendChild(instructor);
      details.appendChild(price);
      row.appendChild(imageWrap);
      row.appendChild(details);
      container.appendChild(row);

      total += Number(item.price);
      originalTotal += Number(item.originalPrice) || Number(item.price);
    });

    var extras = root.querySelector('[data-ep-cart-extras]');
    if (!extras) {
      extras = document.createElement('div');
      extras.setAttribute('data-ep-cart-extras', '');
      extras.className = 'flex flex-wrap items-center gap-space-md pt-space-sm';
      extras.innerHTML =
        '<a class="inline-flex items-center gap-1 font-label-md text-label-md text-primary" href="#p03">' +
        '<span class="material-symbols-outlined text-[18px]">arrow_back</span>Сургалт нэмэх</a>' +
        '<a class="inline-flex items-center gap-1 font-label-md text-label-md text-primary" href="#p13">' +
        'Бүх сургалтад хандах гишүүнчлэл үзэх<span class="material-symbols-outlined text-[18px]">arrow_forward</span></a>';
      container.parentNode.insertBefore(extras, container.nextSibling);
    }

    var values = {
      '#cart-original-total': formatCartPrice(originalTotal),
      '#cart-discount-total': originalTotal > total ? '-' + formatCartPrice(originalTotal - total) : formatCartPrice(0),
      '#cart-current-total': formatCartPrice(total),
      '#cart-coupon-discount': formatCartPrice(0),
      '#cart-payable-total': formatCartPrice(total)
    };
    Object.keys(values).forEach(function (selector) {
      var element = root.querySelector(selector);
      if (element) element.textContent = values[selector];
    });

    var checkout = root.querySelector('[data-cart-checkout]');
    if (checkout) {
      checkout.disabled = !items.length;
      checkout.classList.toggle('opacity-50', !items.length);
      checkout.classList.toggle('cursor-not-allowed', !items.length);
    }
  }

  function applyTheme(isDark, persist) {
    epDarkMode = isDark;
    document.body.classList.toggle('ep-dark-mode', isDark);
    if (current) current.root.classList.toggle('ep-dark-mode', isDark);

    var toggle = document.getElementById('ep-theme-toggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(isDark));
      toggle.setAttribute('aria-label', isDark ? 'Цагаан горим асаах' : 'Хар горим асаах');
      toggle.title = isDark ? 'Цагаан горим руу шилжих' : 'Хар горим руу шилжих';
      toggle.querySelector('.material-symbols-outlined').textContent = isDark ? 'light_mode' : 'dark_mode';
    }

    if (persist) window.localStorage.setItem('ep-theme', isDark ? 'dark' : 'light');
  }

  function templateFor(id) {
    return document.querySelector('template[data-page-id="' + id + '"]');
  }

  function unmount() {
    if (!current) return;
    var sb = current.sandbox;
    sb.listeners.forEach(function (l) { epRealRemove.call(l[0], l[1], l[2], l[3]); });
    sb.timers.forEach(function (t) { epRealClearTimeout(t); epRealClearInterval(t); });
    sb.exposed.forEach(function (name) { delete window[name]; });
    if (current.root.parentNode) current.root.parentNode.removeChild(current.root);
    var infoDialog = document.getElementById('ep-info-dialog');
    if (infoDialog) infoDialog.remove();
    epActive = null;
    current = null;
  }

  function mount(id) {
    var tpl = templateFor(id);
    if (!tpl) return;
    var fromId = current ? current.id : null;
    unmount();
    if (fromId && fromId !== id && INFO_PAGES.indexOf(fromId) === -1) referrerPageId = fromId;
    closeAccountMenu();

    var root = document.createElement('div');
    root.setAttribute('data-page', id);
    root.classList.toggle('ep-dark-mode', epDarkMode);

    var body = document.createElement('div');          // carries the page's original <body> classes
    body.className = tpl.getAttribute('data-body-class') || '';
    body.appendChild(tpl.content.cloneNode(true));
    root.appendChild(body);
    app.appendChild(root);

    root.querySelectorAll('footer h2, footer h3, footer h4, footer span').forEach(function (heading) {
      if (heading.textContent.trim() === 'Сургалтын хөтөлбөр' && heading.parentElement) {
        heading.parentElement.remove();
      }
    });

    var sandbox = { listeners: [], timers: [], exposed: [] };
    epActive = sandbox;
    current = { id: id, root: root, sandbox: sandbox };

    document.title = tpl.getAttribute('data-title') || document.title;
    window.scrollTo(0, 0);

    var page = PAGES[id];
    if (page) {
      try {
        page.init.call(root, epScopedDocument(root));
        (page.expose || []).forEach(function (name) { sandbox.exposed.push(name); });
      } catch (err) {
        console.error('[EduPulse] page ' + id + ' failed to start:', err);
      }
    }
    try {
      runMountHooks(id, root);
    } catch (err) {
      console.error('[EduPulse] page ' + id + ' flow hooks failed:', err);
    }
    updateNavigation(id);
  }

  /* ---------------------------------------------------------------------
     4. Navigation
     --------------------------------------------------------------------- */
  /* ---------------------------------------------------------------------
     4a. Site flow: how the pages connect, like a real website.

     Journeys covered (each page has at least one way in and one way out):
       Discover -> buy : 01 -> 03 -> 04 -> 10 -> 11 -> 14 / 22 / 07
       Membership      : 13 -> 10 -> 11 -> 14        (Enterprise -> 28)
       Billing         : 14 <-> 19 (payment methods), 14 -> 13, 14 -> 28
       Learning        : 07 -> 22 / 05 -> 18 -> 08 -> 12 -> 29
       Teaching        : 17 -> 15 -> 04 (preview), 20 <- 04
       Help / legal    : any page -> 23 -> 28, footer -> 26 / 27 (back to the
                         page you came from)
       Account menu    : avatar / header button -> 09, 07, 12, 14, 19, 17, 24, 23, 02
     --------------------------------------------------------------------- */
  var PAGE_NAMES = {
    '01': 'Нүүр',
    '02': 'Нэвтрэх, бүртгүүлэх',
    '03': 'Сургалтын каталог',
    '04': 'Сургалтын дэлгэрэнгүй',
    '05': 'Хичээлийн материал',
    '07': 'Миний сургалт',
    '08': 'Даалгавар, код шалгах',
    '09': 'Оюутны профайл',
    '10': 'Сагс',
    '11': 'Захиалгын амжилт',
    '12': 'Сургалтын аналитик',
    '13': 'Үнийн багц',
    '14': 'Төлбөр, нэхэмжлэх',
    '15': 'Сургалт үүсгэх',
    '16': 'Оюутны нийгэмлэг',
    '17': 'Багшийн самбар',
    '18': 'Сорил',
    '19': 'Хэрэглэгчийн тохиргоо',
    '20': 'Багшийн профайл',
    '21': 'Төслийн сан',
    '22': 'Хичээл үзэх',
    '23': 'Тусламж',
    '24': 'Мэдэгдэл',
    '25': 'Бидний тухай',
    '26': 'Үйлчилгээний нөхцөл',
    '27': 'Нууцлалын бодлого',
    '28': 'Холбоо барих',
    '29': 'Жишээ сертификат',
    '30': 'Нууц үг сэргээх'
  };

  var referrerPageId = null;       // last "real" page before a legal/info page
  var pendingSettingsTab = '';     // tab to open when page 19 mounts
  var INFO_PAGES = ['26', '27', '28', '29'];

  /* "home Нүүр" -> "Нүүр", "Дэлгэрэнгүй arrow_forward" -> "Дэлгэрэнгүй" */
  function plainLabel(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/^[a-z]+(?:_[a-z]+)*(?=[^\u0000-\u007f])/, '');
    s = s.replace(/^[a-z]+(?:_[a-z]+)*\s+(?=[^\u0000-\u007f])/, '');
    s = s.replace(/([^\u0000-\u007f])\s+[a-z]+(?:_[a-z]+)*$/, '$1');
    return s.trim();
  }

  /* Icon-only links ("open_in_new") are named by their aria-label / title */
  function routeLabel(target) {
    var text = (target.textContent || '').replace(/\s+/g, ' ').trim();
    var named = target.getAttribute('aria-label') || target.getAttribute('title') || '';
    if (named && (!text || /^[a-z_]+(?: [a-z_]+)*$/.test(text))) return named;
    return text;
  }

  function openSettingsTab(tabText) {
    return function () {
      pendingSettingsTab = tabText;
      return '19';
    };
  }

  var BRAND_RE = /^(?:[a-z]\s?|code|school)?edupulse$/i;

  /* [pages it applies to (null = every page), label pattern, destination] */
  var FLOW_RULES = [
    // every page
    [null, BRAND_RE, '01'],
    [null, /^(сагс|миний сагс|cart)$/i, '10'],
    [null, /^(түгээмэл асуултууд|тусламжийн төв)$/i, '23'],
    [null, /багшлах хүсэлт/i, '17'],
    [null, /байгууллагын сургалт|байгууллагаар авах|байгууллагаа/i, '13'],
    [null, /^бүртгэл цуцлах$/i, '14'],
    [null, /ажлын байрны зуучлал|ажилд зуучлах/i, '21'],
    [null, /интерактив лаборатори|код шалгах автомат машин/i, '08'],
    [null, /шуурхай чат|шууд чат/i, '24'],
    [null, /discord/i, '16'],
    [null, /дэлгэрэнгүй журам/i, '26'],
    [null, /^гарах$/i, '02'],
    [null, /^forum$/i, '16'],
    [null, /^terminal$/i, '08'],
    [null, /^dataset$/i, '12'],
    // dashboard sidebar: links to the page you are already on
    [['07'], /^(хяналтын самбар|миний сургалтууд)$/i, '07'],
    // landing
    [['01'], /үнэгүй хичээл үзэх/i, '22'],
    [['01'], /^хичээл сонгох$/i, '03'],
    [['01'], /бүх ангиллыг харах/i, '03'],
    // course detail
    [['04'], /^видео танилцуулга үзэх$/i, '22'],
    [['04'], /^(программчлал|сургалтууд)$/i, '03'],
    // learning
    [['05', '22'], /ментортой холбогдох/i, '20'],
    [['08'], /full-stack web/i, '04'],
    [['08'], /^модуль \d+$/i, '22'],
    [['08'], /^api docs$/i, '23'],
    // student profile
    [['09'], /^холбогдох$/i, '24'],
    [['09'], /баталгаажуулалтын лавлагаа|^verify/i, '29'],
    [['09'], /docs & demo/i, '21'],
    // purchase done -> invoices
    [['11'], /нэхэмжлэх|и-баримт/i, '14'],
    // analytics
    [['12'], /бүх шалгалтыг үзэх/i, '18'],
    // instructor side
    [['15'], /урьдчилан харах/i, '04'],
    [['17'], /үргэлжлүүлэн засварлах/i, '15'],
    [['17'], /статистик харах/i, '12'],
    [['17'], /бүх \d+ асуултыг нээх/i, '16'],
    [['17'], /^хариулах$/i, '24'],
    // community / showcase
    [['16'], /бүрэн дүрэм журам/i, '26'],
    [['16'], /онооны самбар/i, '21'],
    [['21'], /тавигдах шаардлага унших/i, '23'],
    [['21'], /хуудас руу ор/i, '09'],
    // help center categories
    [['23'], /төлбөр, нэхэмжлэх/i, '14'],
    [['23'], /байгууллагын захиалга/i, '13'],
    [['23'], /хэрэглэгчийн эрх|нууц үг сэргээх/i, openSettingsTab('аюулгүй байдал')],
    [['23'], /кодын терминал|даалгавар илгээх/i, '08'],
    [['23'], /багш болох/i, '17'],
    [['23'], /сургалт эхлүүлэх/i, '22'],
    [['23'], /тикет үүсгэх/i, '28'],
    // notifications
    [['24'], /мэдэгдлийн тохиргоо/i, openSettingsTab('мэдэгдлийн тохиргоо')],
    [['24'], /сургалтын лавлагаа харах/i, '22']
  ];

  function flowRoute(target, label) {
    if (!current) return null;
    var plain = plainLabel(label);
    for (var i = 0; i < FLOW_RULES.length; i++) {
      var rule = FLOW_RULES[i];
      if (rule[0] && rule[0].indexOf(current.id) === -1) continue;
      if (rule[1].test(plain) || rule[1].test(label)) {
        var dest = typeof rule[2] === 'function' ? rule[2](target, plain) : rule[2];
        if (dest) return dest;
      }
    }
    return null;
  }

  /* ---- cart helpers -------------------------------------------------- */
  function syncCartBadge() {
    var count = readCart().length;
    document.querySelectorAll('[data-ep-cart-badge]').forEach(function (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('is-empty', !count);
    });
  }

  function cartHas(id) {
    return readCart().some(function (item) { return item.id === id; });
  }

  /* The course shown on the detail page (04) -> a cart item */
  function cartItemFromDetail(root) {
    const main = root.querySelector('main[data-course-title]');
    if (!main?.dataset.courseTitle) return null;
    const { courseTitle: title, instructor, price } = main.dataset;
    return { id: title, title, instructor, price: Number(price), originalPrice: Number(price), image: '' };
  }


  /* Once something is in the cart the button becomes "go to cart" */
  function markAdded(button) {
    button.setAttribute('data-ep-added', 'true');
    button.setAttribute('aria-label', 'Сагс руу очих');
    button.setAttribute('title', 'Сагс руу очих');
    if (button.hasAttribute('data-cart-detail')) {
      button.innerHTML = '<span class="material-symbols-outlined text-[20px] text-primary">shopping_cart_checkout</span> Сагс руу очих';
    } else {
      var icon = button.querySelector('.material-symbols-outlined');
      if (icon) icon.textContent = 'shopping_cart_checkout';
    }
  }

  function syncAddedButtons(root) {
    root.querySelectorAll('[data-cart-add]').forEach(function (button) {
      var item = cartItemFromButton(button);
      if (item && cartHas(item.id)) markAdded(button);
    });
    var detail = root.querySelector('[data-cart-detail="add"]');
    if (detail) {
      var item = cartItemFromDetail(root);
      if (item && cartHas(item.id)) markAdded(detail);
    }
  }

  function isCourseCard(card) {
    return !!(card && card.querySelector('h3') && card.querySelector('[data-cart-add]'));
  }

  /* ---- account menu (avatar / header button) ------------------------- */
  var ACCOUNT_LINKS = [
    ['person', 'Нийтийн профайл', '09'],
    ['school', 'Миний сургалт', '07'],
    ['insights', 'Суралцах аналитик', '12'],
    ['receipt_long', 'Төлбөр, нэхэмжлэх', '14'],
    ['settings', 'Тохиргоо', '19'],
    ['cast_for_education', 'Багшийн самбар', '17'],
    ['notifications', 'Мэдэгдэл, чат', '24'],
    ['help', 'Тусламж', '23'],
    ['logout', 'Системээс гарах', '02']
  ];
  var accountMenu = null;

  function buildAccountMenu() {
    accountMenu = document.createElement('div');
    accountMenu.id = 'ep-account-menu';
    accountMenu.setAttribute('role', 'menu');
    accountMenu.hidden = true;
    accountMenu.innerHTML = ACCOUNT_LINKS.map(function (row) {
      return '<a role="menuitem" href="#p' + row[2] + '" data-ep-menu-go="' + row[2] + '">' +
        '<span class="material-symbols-outlined" aria-hidden="true">' + row[0] + '</span>' + row[1] + '</a>';
    }).join('');
    document.body.appendChild(accountMenu);
    accountMenu.addEventListener('click', function (e) {
      var link = e.target.closest('[data-ep-menu-go]');
      if (!link) return;
      e.preventDefault();
      closeAccountMenu();
      if (link.getAttribute('data-ep-menu-go') === '02' && currentUser) {
        signOutCurrentUser().catch(function (error) {
          console.error('Unable to sign out.', error);
          notify(error.message);
        });
        return;
      }
      go(link.getAttribute('data-ep-menu-go'), true);
    });
  }

  function closeAccountMenu() {
    if (!accountMenu || accountMenu.hidden) return;
    accountMenu.hidden = true;
    var trigger = document.getElementById('ep-account-btn');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function toggleAccountMenu() {
    if (!accountMenu) return;
    accountMenu.hidden = !accountMenu.hidden;
    var trigger = document.getElementById('ep-account-btn');
    if (trigger) trigger.setAttribute('aria-expanded', String(!accountMenu.hidden));
  }

  /* ---- things that run right after a page is mounted ------------------ */
  function runMountHooks(id, root) {
    syncCartBadge();
    syncAddedButtons(root);
    if (id === '09') loadPublicProfilePage(root);
    if (id === '07') {
      const greeting = root.querySelector('#dashboard-greeting');
      if (greeting && currentUser) {
        const firstName = String(currentUser.fullName || '').trim().split(/\s+/)[0];
        greeting.textContent = 'Тавтай морил' + (firstName ? ', ' + firstName : '') + '! 👋';
      }
    }
    if (id === '01' || id === '03') {
      root.querySelectorAll('.group').forEach(function (card) {
        if (isCourseCard(card)) card.style.cursor = 'pointer';
      });
    }
    if (id === '13') {
      root.querySelectorAll('.faq-content').forEach(function (answer) {
        if (/и-баримт/i.test(answer.textContent) && !answer.querySelector('[data-ep-invoice-link]')) {
          var link = document.createElement('a');
          link.href = '#p14';
          link.setAttribute('data-ep-invoice-link', '');
          link.className = 'mt-space-sm inline-flex items-center gap-1 font-label-md text-label-md text-primary';
          link.innerHTML = 'Нэхэмжлэх, и-баримтуудаа харах <span class="material-symbols-outlined text-[18px]">arrow_forward</span>';
          answer.appendChild(link);
        }
      });
    }
    if (id === '19' && pendingSettingsTab) {
      var wanted = pendingSettingsTab.toLowerCase();
      pendingSettingsTab = '';
      var tab = Array.from(root.querySelectorAll('button')).find(function (button) {
        return buttonLabel(button).toLowerCase().indexOf(wanted) !== -1;
      });
      if (tab) tab.click();
    }
    if (id === '28') {
      const plan = new URLSearchParams(location.search).get('plan');
      const select = root.querySelector('#contact-plan');
      if (select && Array.from(select.options).some(option => option.value === plan)) select.value = plan;
      var intro = root.querySelector('.terms-content');
      if (intro && !intro.querySelector('[data-ep-faq-hint]')) {
        var hint = document.createElement('p');
        hint.setAttribute('data-ep-faq-hint', '');
        hint.className = 'font-body-md text-body-md text-on-surface-variant mt-space-md';
        hint.innerHTML = 'Түргэн хариулт хэрэгтэй бол эхлээд <a class="text-primary font-semibold" href="#p23">Түгээмэл асуултууд</a>-ыг үзээрэй.';
        var firstTitle = intro.querySelector('h2');
        if (firstTitle && firstTitle.nextElementSibling) firstTitle.nextElementSibling.insertAdjacentElement('afterend', hint);
        else intro.appendChild(hint);
      }
    }
    var back = root.querySelector('.terms-back-link');
    if (back && referrerPageId && referrerPageId !== id && PAGE_NAMES[referrerPageId]) {
      back.setAttribute('href', '#p' + referrerPageId);
      back.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">arrow_back</span> ' +
        PAGE_NAMES[referrerPageId] + ' руу буцах';
    }
    if (id === '01' || id === '03') loadCoursePrices(root);
    if (['04', '05', '18', '22'].includes(id)) loadLearningPage(id, root);
    if (id === '10' && currentUser) refreshServerCart(root);
    if (id === '11' && currentUser) renderPendingOrderPage(root);
    if (id === '14' && currentUser) loadPaymentHistoryPage(root);
    if (id === '19' && currentUser) loadProfilePage(root);
    enhanceControls(id, root);
  }

  /* ---------------------------------------------------------------------
     4c. Working controls
         Real behaviour for the buttons and links that used to end in a
         generic "done" toast: saved courses, the lesson player, catalog
         filter chips, share/copy links, project details, forum filters,
         the mentor calendar, chat tools, invoices and the code checker.
     --------------------------------------------------------------------- */
  var SAVED_COURSES_KEY = 'ep-saved-courses';
  var LIKED_LESSONS_KEY = 'ep-liked-lessons';

  function readJson(key, fallback) {
    try {
      var value = JSON.parse(window.localStorage.getItem(key));
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function iconText(el) {
    return Array.from(el.querySelectorAll('.material-symbols-outlined')).map(function (icon) {
      return icon.textContent.trim();
    }).join(' ');
  }

  function cleanText(el) {
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  /* Bind a handler that fully owns the click (no generic fallback after it). */
  function bindAction(el, handler) {
    if (!el || el.hasAttribute('data-ep-action')) return;
    el.setAttribute('data-ep-action', '');
    el.setAttribute('data-ep-bound', 'true');
    epRealElementAdd.call(el, 'click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      handler.call(el, event);
    });
  }

  /* Remember the original classes of an element and its descendants so a
     "selected" look can be moved between siblings without new styling. */
  function lookOf(el) {
    return [el.className].concat(Array.from(el.querySelectorAll('*')).map(function (child) {
      return child.getAttribute('class') || '';
    }));
  }

  function applyLook(el, look) {
    if (!look) return;
    el.className = look[0];
    Array.from(el.querySelectorAll('*')).forEach(function (child, i) {
      if (look[i + 1] != null && look[i + 1] !== '') child.setAttribute('class', look[i + 1]);
    });
  }

  function buttonsWithIcon(root, icon) {
    return Array.from(root.querySelectorAll('button, a')).filter(function (el) {
      return iconText(el).split(' ').indexOf(icon) !== -1;
    });
  }

  function byLabel(root, selector, re) {
    return Array.from(root.querySelectorAll(selector)).filter(function (el) {
      return re.test(routeLabel(el)) || re.test(cleanText(el));
    });
  }

  function pageUrl(page, params) {
    var url = new URL('p' + page + '.html', location.href);
    Object.keys(params || {}).forEach(function (key) {
      if (params[key]) url.searchParams.set(key, params[key]);
    });
    return url.href;
  }

  function copyText(text, message) {
    function legacyCopy() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (error) {}
      area.remove();
      notify(copied ? message : 'Холбоос: ' + text);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { notify(message); }, legacyCopy);
    } else {
      legacyCopy();
    }
  }

  function openInNewTab(url) {
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadFile(name, content, type) {
    var url = URL.createObjectURL(new Blob([content], { type: type || 'text/plain;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    epRealSetTimeout.call(window, function () { URL.revokeObjectURL(url); }, 1000);
  }

  /* A small modal used for project details and other read-only info. */
  function openInfoDialog(title, bodyHtml, actions) {
    var old = document.getElementById('ep-info-dialog');
    if (old) old.remove();
    var overlay = document.createElement('div');
    overlay.id = 'ep-info-dialog';
    overlay.className = 'ep-dialog-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'ep-info-dialog-title');
    overlay.innerHTML = '<div class="ep-dialog-card">' +
      '<div class="ep-dialog-head"><h2 id="ep-info-dialog-title"></h2>' +
      '<button type="button" class="ep-dialog-close" aria-label="Хаах"><span class="material-symbols-outlined" aria-hidden="true">close</span></button></div>' +
      '<div class="ep-dialog-body"></div><div class="ep-dialog-actions"></div></div>';
    overlay.querySelector('h2').textContent = title;
    overlay.querySelector('.ep-dialog-body').innerHTML = bodyHtml;
    var actionBox = overlay.querySelector('.ep-dialog-actions');
    (actions || []).forEach(function (action) {
      var el = document.createElement(action.href ? 'a' : 'button');
      el.className = action.primary ? 'ep-dialog-btn is-primary' : 'ep-dialog-btn';
      el.textContent = action.label;
      if (action.href) el.href = action.href;
      else el.type = 'button';
      el.addEventListener('click', function (event) {
        if (action.onClick) {
          event.preventDefault();
          action.onClick();
        }
        close();
      });
      actionBox.appendChild(el);
    });
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
    }
    function onKey(event) {
      if (event.key === 'Escape') close();
    }
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay || event.target.closest('.ep-dialog-close')) close();
    });
    epRealAdd.call(document, 'keydown', onKey);
    document.body.appendChild(overlay);
    var focusTarget = overlay.querySelector('.ep-dialog-close');
    if (focusTarget) focusTarget.focus();
    return overlay;
  }

  /* ---- saved courses (bookmark buttons on course cards) ---------------- */
  function courseTitleFor(button) {
    var card = button.closest('[data-course-slug], .group, article');
    return cleanText(card && card.querySelector('h3, h4'));
  }

  function paintSavedCourse(button, saved) {
    button.setAttribute('aria-pressed', String(saved));
    var icon = button.querySelector('.material-symbols-outlined');
    if (icon) {
      icon.textContent = saved ? 'bookmark' : 'bookmark_add';
      icon.style.fontVariationSettings = saved ? "'FILL' 1" : '';
    }
    button.setAttribute('aria-label', saved ? 'Хадгалснаас хасах' : 'Сургалтыг хадгалах');
    button.title = saved ? 'Хадгалснаас хасах' : 'Сургалтыг хадгалах';
  }

  function toggleSavedCourse(button) {
    var title = courseTitleFor(button);
    if (!title) return;
    var list = readJson(SAVED_COURSES_KEY, []);
    var saved = list.indexOf(title) === -1;
    list = saved ? list.concat(title) : list.filter(function (item) { return item !== title; });
    writeJson(SAVED_COURSES_KEY, list);
    paintSavedCourse(button, saved);
    notify(saved ? 'Сургалтыг хадгаллаа. «Миний сургалт» хуудаснаас харна.' : 'Хадгалсан жагсаалтаас хаслаа.');
  }

  function setupSavedCourses(root) {
    var list = readJson(SAVED_COURSES_KEY, []);
    buttonsWithIcon(root, 'bookmark_add').concat(buttonsWithIcon(root, 'bookmark')).forEach(function (button) {
      if (button.tagName !== 'BUTTON') return;
      var title = courseTitleFor(button);
      if (!title) return;
      paintSavedCourse(button, list.indexOf(title) !== -1);
      if (current && current.id === '01') return; // page 01 init already owns these clicks
      bindAction(button, function () { toggleSavedCourse(button); });
    });
  }

  /* "Миний сургалт" shows the courses saved with the bookmark buttons. */
  function renderSavedCoursesPanel(root) {
    var list = readJson(SAVED_COURSES_KEY, []);
    var main = root.querySelector('main') || root;
    var panel = root.querySelector('[data-ep-saved-courses]');
    if (!list.length) {
      if (panel) panel.remove();
      return;
    }
    if (!panel) {
      var courseList = root.querySelector('[data-study="courses"]');
      panel = document.createElement('section');
      panel.setAttribute('data-ep-saved-courses', '');
      panel.className = 'bg-surface-container-lowest border border-outline-variant/50 rounded-xl p-5 shadow-sm ep-saved-panel';
      if (courseList && courseList.parentElement) courseList.parentElement.appendChild(panel);
      else main.appendChild(panel);
    }
    panel.innerHTML = '<h3 class="text-xl font-bold font-headline-sm text-on-surface">Хадгалсан сургалтууд</h3><ul></ul>';
    var ul = panel.querySelector('ul');
    list.forEach(function (title) {
      var li = document.createElement('li');
      var link = document.createElement('a');
      link.href = 'p03.html?q=' + encodeURIComponent(title);
      link.textContent = title;
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', title + ' хадгалснаас хасах');
      remove.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">close</span>';
      bindAction(remove, function () {
        writeJson(SAVED_COURSES_KEY, readJson(SAVED_COURSES_KEY, []).filter(function (item) { return item !== title; }));
        renderSavedCoursesPanel(root);
        notify('Хадгалсан жагсаалтаас хаслаа.');
      });
      li.append(link, remove);
      ul.appendChild(li);
    });
  }

  /* ---- like buttons (favorite + counter) -------------------------------- */
  function setupLikeButtons(root, pageId) {
    var liked = readJson(LIKED_LESSONS_KEY, {});
    buttonsWithIcon(root, 'favorite').forEach(function (button, index) {
      var counter = Array.from(button.querySelectorAll('span')).find(function (span) {
        return /^\d[\d,]*$/.test(span.textContent.trim());
      });
      if (!counter) return;
      var key = pageId + (new URLSearchParams(location.search).get('lesson') || '') + ':' + index;
      var base = Number(counter.textContent.replace(/,/g, ''));
      function paint() {
        var on = !!liked[key];
        counter.textContent = String(base + (on ? 1 : 0));
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', on ? 'Таалагдсанаа болих' : 'Таалагдлаа');
      }
      paint();
      bindAction(button, function () {
        liked = readJson(LIKED_LESSONS_KEY, {});
        if (liked[key]) delete liked[key];
        else liked[key] = true;
        writeJson(LIKED_LESSONS_KEY, liked);
        paint();
        notify(liked[key] ? 'Хичээл таалагдсан жагсаалтад нэмэгдлээ.' : 'Таалагдсанаа буцаалаа.');
      });
    });
  }

  /* Q&A "thumb_up N" buttons on lesson pages: one vote per user, kept locally. */
  var THUMB_VOTES_KEY = 'ep-thumb-votes';
  function setupThumbVotes(root, pageId) {
    var votes = readJson(THUMB_VOTES_KEY, {});
    buttonsWithIcon(root, 'thumb_up').forEach(function (button, index) {
      var icon = Array.from(button.querySelectorAll('.material-symbols-outlined')).find(function (span) {
        return span.textContent.trim() === 'thumb_up';
      });
      var countNode = Array.from(button.childNodes).find(function (node) {
        return node.nodeType === 3 && /\d/.test(node.textContent);
      });
      if (!icon || !countNode) return;
      var base = Number(countNode.textContent.replace(/[^\d]/g, '')) || 0;
      var key = pageId + (new URLSearchParams(location.search).get('lesson') || '') + ':' + index;
      function paint() {
        var on = !!votes[key];
        var count = base + (on ? 1 : 0);
        countNode.textContent = ' ' + count + ' ';
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', (on ? 'Хэрэгтэй гэснээ болих' : 'Хэрэгтэй') + ' (' + count + ')');
        icon.style.fontVariationSettings = on ? "'FILL' 1" : '';
      }
      paint();
      bindAction(button, function () {
        votes = readJson(THUMB_VOTES_KEY, {});
        if (votes[key]) delete votes[key];
        else votes[key] = true;
        writeJson(THUMB_VOTES_KEY, votes);
        paint();
        notify(votes[key] ? 'Энэ асуултыг хэрэгтэй гэж тэмдэглэлээ.' : 'Тэмдэглэгээг буцаалаа.');
      });
    });
  }

  /* ---- lesson player (page 05) ------------------------------------------ */
  function formatClock(seconds) {
    seconds = Math.max(0, Math.round(seconds));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function setupLessonPlayer(root) {
    var rewind = root.querySelector('button[aria-label="10 секунд ухраах"]');
    if (!rewind) return;
    var overlay = rewind.closest('.absolute');
    var player = overlay && overlay.parentElement;
    if (!player) return;
    var scrubber = overlay.firstElementChild;
    var progress = scrubber && scrubber.firstElementChild;
    var buffered = scrubber && scrubber.children[1];
    var clock = overlay.querySelector('.font-mono');
    var playButton = overlay.querySelector('button[aria-label="Play/Pause"]');
    var forward = overlay.querySelector('button[aria-label="10 секунд урагшлуулах"]');
    var volume = overlay.querySelector('button[aria-label="Дуу хаах/нээх"]');
    var speedButton = Array.from(overlay.querySelectorAll('button')).find(function (b) { return /^\d(\.\d+)?x$/.test(cleanText(b)); });
    var qualityButton = buttonsWithIcon(overlay, 'settings')[0];
    var subtitleButton = overlay.querySelector('button[title="Монгол хадмал"]');
    var fullscreenButton = overlay.querySelector('button[aria-label="Бүтэн дэлгэц"]');
    var bigPlay = Array.from(player.querySelectorAll('.pointer-events-none')).find(function (el) { return /play_arrow/.test(el.textContent); });

    var times = (clock ? clock.textContent : '0:00 / 28:40').split('/').map(function (part) {
      var bits = part.trim().split(':').map(Number);
      return bits[0] * 60 + (bits[1] || 0);
    });
    var duration = times[1] || 1720;
    var position = Math.min(times[0] || 0, duration);
    var playing = false;
    var speeds = [1, 1.25, 1.5, 2, 0.75];
    var speed = Number((speedButton ? cleanText(speedButton) : '1x').replace('x', '')) || 1;
    var qualities = ['1080p', '720p', '480p', 'Авто'];
    var quality = qualityButton ? cleanText(qualityButton).replace('settings', '').trim() || '1080p' : '1080p';
    var muted = false;
    var caption = null;
    player.style.position = player.style.position || 'relative';

    function render() {
      var pct = duration ? (position / duration) * 100 : 0;
      if (progress) progress.style.width = pct.toFixed(1) + '%';
      if (buffered) buffered.style.width = Math.min(100, pct + 20).toFixed(1) + '%';
      if (clock) clock.textContent = formatClock(position) + ' / ' + formatClock(duration);
      if (playButton) {
        playButton.querySelector('.material-symbols-outlined').textContent = playing ? 'pause' : 'play_arrow';
        playButton.setAttribute('aria-pressed', String(playing));
        playButton.setAttribute('aria-label', playing ? 'Түр зогсоох' : 'Тоглуулах');
      }
      if (bigPlay) bigPlay.style.opacity = playing ? '0' : '1';
      if (scrubber) {
        scrubber.setAttribute('role', 'slider');
        scrubber.setAttribute('aria-label', 'Видеоны байрлал');
        scrubber.setAttribute('aria-valuemin', '0');
        scrubber.setAttribute('aria-valuemax', String(duration));
        scrubber.setAttribute('aria-valuenow', String(Math.round(position)));
        scrubber.setAttribute('aria-valuetext', formatClock(position));
      }
    }

    function seek(seconds) {
      position = Math.max(0, Math.min(duration, seconds));
      render();
    }

    function setPlaying(next) {
      playing = next;
      if (playing && position >= duration) position = 0;
      render();
    }

    window.setInterval(function () {
      if (!playing || !player.isConnected) return;
      position = Math.min(duration, position + 0.5 * speed);
      if (position >= duration) {
        playing = false;
        notify('Видео дууслаа. Хичээлээ «Дуусгасан» гэж тэмдэглэж болно.');
      }
      render();
    }, 500);

    if (playButton) bindAction(playButton, function () { setPlaying(!playing); });
    bindAction(rewind, function () { seek(position - 10); notify('10 секунд ухраалаа.'); });
    if (forward) bindAction(forward, function () { seek(position + 10); notify('10 секунд урагшлууллаа.'); });
    if (volume) {
      bindAction(volume, function () {
        muted = !muted;
        volume.querySelector('.material-symbols-outlined').textContent = muted ? 'volume_off' : 'volume_up';
        volume.setAttribute('aria-pressed', String(muted));
        var bar = volume.nextElementSibling && volume.nextElementSibling.firstElementChild;
        if (bar) bar.style.width = muted ? '0%' : '';
        notify(muted ? 'Дууг хаалаа.' : 'Дууг нээлээ.');
      });
    }
    if (speedButton) {
      speedButton.setAttribute('aria-label', 'Тоглуулах хурд ' + speed + 'x');
      bindAction(speedButton, function () {
        speed = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
        speedButton.textContent = speed + 'x';
        speedButton.setAttribute('aria-label', 'Тоглуулах хурд ' + speed + 'x');
        notify('Тоглуулах хурд: ' + speed + 'x');
      });
    }
    if (qualityButton) {
      qualityButton.setAttribute('aria-label', 'Видеоны чанар ' + quality);
      bindAction(qualityButton, function () {
        quality = qualities[(qualities.indexOf(quality) + 1) % qualities.length];
        var label = qualityButton.querySelector('span:not(.material-symbols-outlined)');
        if (label) label.textContent = quality;
        qualityButton.setAttribute('aria-label', 'Видеоны чанар ' + quality);
        notify('Видеоны чанар: ' + quality);
      });
    }
    if (subtitleButton) {
      bindAction(subtitleButton, function () {
        var on = subtitleButton.getAttribute('aria-pressed') !== 'true';
        subtitleButton.setAttribute('aria-pressed', String(on));
        subtitleButton.classList.toggle('text-blue-400', on);
        if (on) {
          caption = document.createElement('div');
          caption.className = 'ep-player-caption';
          var lessonTitle = root.querySelector('[data-study="lesson-title"]');
          caption.textContent = 'Хадмал: ' + (lessonTitle ? cleanText(lessonTitle) : 'Хичээлийн тайлбар');
          player.appendChild(caption);
        } else if (caption) {
          caption.remove();
          caption = null;
        }
        notify(on ? 'Монгол хадмалыг асаалаа.' : 'Хадмалыг унтраалаа.');
      });
    }
    if (fullscreenButton) {
      bindAction(fullscreenButton, function () {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(function () {});
        } else if (player.requestFullscreen) {
          player.requestFullscreen().catch(function () { notify('Энэ хөтөч бүтэн дэлгэцийг зөвшөөрсөнгүй.'); });
        }
      });
    }
    if (scrubber) {
      scrubber.tabIndex = 0;
      epRealElementAdd.call(scrubber, 'click', function (event) {
        var box = scrubber.getBoundingClientRect();
        if (box.width) seek(((event.clientX - box.left) / box.width) * duration);
      });
      epRealElementAdd.call(scrubber, 'keydown', function (event) {
        if (event.key === 'ArrowRight') { event.preventDefault(); seek(position + 5); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); seek(position - 5); }
      });
    }
    render();
  }

  /* ---- catalog filter chips (page 03) ----------------------------------- */
  function renderCatalogChips(root, query) {
    var heading = Array.from(root.querySelectorAll('span')).find(function (span) {
      return cleanText(span) === 'Идэвхтэй шүүлтүүрүүд:';
    });
    var bar = heading && heading.parentElement;
    if (!bar) return;
    if (!bar.dataset.chipClass) {
      var sample = Array.from(bar.children).find(function (child) {
        return child.tagName === 'DIV' && child.querySelector('button');
      });
      bar.dataset.chipClass = sample ? sample.className : 'flex items-center gap-1.5 rounded-full px-3 py-1';
    }
    Array.from(bar.children).forEach(function (child) {
      if (child.tagName === 'DIV' || child.hasAttribute('data-ep-chip-empty')) child.remove();
    });
    var clearButton = Array.from(bar.querySelectorAll('button')).find(function (b) { return /цэвэрлэх/i.test(cleanText(b)); });
    var chips = [];
    var groups = { 'course-category': 'Ангилал', 'course-level': 'Түвшин', 'course-format': 'Хэлбэр', duration: 'Хугацаа', rating_filter: 'Үнэлгээ' };
    Object.keys(groups).forEach(function (name) {
      root.querySelectorAll('input[name="' + name + '"]:checked').forEach(function (input) {
        var label = input.closest('label');
        var text = label ? cleanText(label).replace(/\(?\b\d+\b\)?$/, '').trim() : input.value;
        chips.push({ label: groups[name] + ': ' + text, clear: function () { input.checked = false; } });
      });
    });
    var price = root.querySelector('#filter-sidebar [data-price-filter][aria-pressed="true"]');
    if (price && price.dataset.priceFilter !== 'all') {
      chips.push({ label: 'Үнэ: ' + cleanText(price), clear: function () { setCatalogPriceFilter(root, 'all'); } });
    }
    if (query) {
      chips.push({ label: 'Хайлт: ' + query, clear: function () {
        var search = root.querySelector('input[placeholder*="Хичээлийн нэр"]');
        if (search) search.value = '';
        selectedCourseQuery = '';
        selectedCourseCategory = '';
      } });
    }
    if (!chips.length) {
      var empty = document.createElement('span');
      empty.setAttribute('data-ep-chip-empty', '');
      empty.className = 'text-on-surface-variant text-sm';
      empty.textContent = 'Шүүлтүүр сонгоогүй — бүх сургалт харагдаж байна';
      bar.insertBefore(empty, clearButton || null);
    }
    chips.forEach(function (chip) {
      var div = document.createElement('div');
      div.className = bar.dataset.chipClass;
      var span = document.createElement('span');
      span.textContent = chip.label;
      var close = document.createElement('button');
      close.type = 'button';
      close.setAttribute('aria-label', chip.label + ' шүүлтүүрийг арилгах');
      close.innerHTML = '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>';
      bindAction(close, function () {
        chip.clear();
        var search = root.querySelector('input[placeholder*="Хичээлийн нэр"]');
        applyCatalogFilters(search ? search.value : '');
        notify(chip.label + ' шүүлтүүрийг арилгалаа.');
      });
      div.append(span, close);
      bar.insertBefore(div, clearButton || null);
    });
  }

  /* ---- tag editor (page 15) --------------------------------------------- */
  function setupTagEditor(root) {
    var input = root.querySelector('input[placeholder="+ Шошго нэмэх"]');
    if (!input) return;
    var box = input.parentElement;
    var sample = box.querySelector('span');
    var tagClass = sample ? sample.className : 'inline-flex items-center gap-1 rounded px-2 py-1';
    function wire(tag) {
      var close = tag.querySelector('button');
      if (!close) return;
      close.setAttribute('aria-label', cleanText(tag).replace(/close$/, '').trim() + ' шошгыг хасах');
      bindAction(close, function () {
        var name = cleanText(tag).replace(/close$/, '').trim();
        tag.remove();
        notify('«' + name + '» шошгыг хаслаа.');
      });
    }
    Array.from(box.querySelectorAll(':scope > span')).forEach(wire);
    epRealElementAdd.call(input, 'keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ',') return;
      event.preventDefault();
      var name = input.value.replace(/,/g, '').trim();
      if (!name) return;
      var exists = Array.from(box.querySelectorAll(':scope > span')).some(function (tag) {
        return cleanText(tag).replace(/close$/, '').trim().toLowerCase() === name.toLowerCase();
      });
      if (exists) { notify('Энэ шошго аль хэдийн байна.'); return; }
      var tag = document.createElement('span');
      tag.className = tagClass;
      tag.append(document.createTextNode(' ' + name + ' '));
      var close = document.createElement('button');
      close.type = 'button';
      close.innerHTML = '<span class="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>';
      tag.appendChild(close);
      box.insertBefore(tag, input);
      wire(tag);
      input.value = '';
      notify('«' + name + '» шошго нэмэгдлээ.');
    });
  }

  /* ---- project details (pages 09, 21) ----------------------------------- */
  function openProjectDialog(card, kind) {
    var title = cleanText(card.querySelector('h3, h4')) || 'Төсөл';
    var description = Array.from(card.querySelectorAll('p')).map(cleanText).find(function (text) { return text.length > 30; }) || '';
    var tagsBox = null;
    var descEl = Array.from(card.querySelectorAll('p')).find(function (p) { return cleanText(p) === description; });
    if (descEl && descEl.parentElement) tagsBox = descEl.parentElement.nextElementSibling;
    var tags = tagsBox ? Array.from(tagsBox.querySelectorAll('span')).map(cleanText).filter(function (t) { return t && t.length < 24; }) : [];
    var kindText = {
      repo: 'Эх кодын (GitHub) холбоос',
      demo: 'Шууд үзэх (demo) холбоос',
      design: 'Дизайны (Figma) холбоос',
      study: 'Кейс судалгаа'
    }[kind] || 'Төслийн холбоос';
    var html = '<p>' + escapeHtml(description) + '</p>' +
      (tags.length ? '<ul class="ep-dialog-tags">' + tags.map(function (t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="ep-dialog-note"><strong>' + escapeHtml(kindText) + ':</strong> энэ бол EduPulse-ийн жишээ портфолио төсөл тул нийтэд нээлттэй холбоос оруулаагүй. ' +
      'Өөрийн төслөө бодит GitHub болон demo холбоостой нь «Төслийн сан»-д бүртгүүлж болно.</p>';
    openInfoDialog(title, html, [
      { label: 'Өөрийн төслөө бүртгүүлэх', href: 'p21.html?submit=1', primary: true },
      { label: 'Зохиогчид зурвас бичих', href: 'p24.html?tab=chat' },
      { label: 'Хаах' }
    ]);
  }

  function setupProjectLinks(root) {
    root.querySelectorAll('a[href="#"]').forEach(function (link) {
      var label = (link.getAttribute('aria-label') || link.getAttribute('title') || cleanText(link)).toLowerCase();
      var kind = /github|repo|source|code/.test(label) ? 'repo'
        : /шууд үзэх|live demo|demo|open_in_new/.test(label + ' ' + iconText(link)) ? 'demo'
        : /figma/.test(label) ? 'design'
        : /кейс|case/.test(label) ? 'study' : '';
      if (!kind) return;
      var card = link.closest('article, .project-card') || link.closest('div[class*="rounded"]');
      if (!card || !card.querySelector('h3, h4')) return;
      link.setAttribute('role', 'button');
      bindAction(link, function () { openProjectDialog(card, kind); });
    });
  }

  /* ---- forum (page 16) -------------------------------------------------- */
  function setupForum(root) {
    var topicList = root.querySelector('main main');
    if (!topicList) return;
    var state = { category: '', tab: '', page: 1 };
    var search = root.querySelector('#forum-search-input');
    var PAGE_SIZE = 4;
    var pagerButtons = Array.from(topicList.querySelectorAll('button')).filter(function (b) {
      return !b.closest('article') && /^(өмнөх|дараах|\d+)$/i.test(cleanText(b));
    });
    var pageButtons = pagerButtons.filter(function (b) { return /^\d+$/.test(cleanText(b)); });
    var prevPage = pagerButtons.find(function (b) { return /^өмнөх$/i.test(cleanText(b)); });
    var nextPage = pagerButtons.find(function (b) { return /^дараах$/i.test(cleanText(b)); });
    var pageInfo = pageButtons[0] && pageButtons[0].parentElement.previousElementSibling;
    var activePageClass = pageButtons[0] && pageButtons[0].className;
    var idlePageClass = pageButtons[1] && pageButtons[1].className;

    function setEnabled(button, enabled) {
      button.disabled = !enabled;
      button.style.opacity = enabled ? '' : '0.5';
      button.style.cursor = enabled ? '' : 'not-allowed';
    }

    function paintPager(total, pages) {
      if (pageInfo && pageInfo.tagName === 'SPAN') {
        pageInfo.textContent = 'Хуудас ' + state.page + ' / ' + pages + ' (Нийт ' + total + ' хэлэлцүүлэг)';
      }
      var start = Math.max(1, Math.min(state.page - 1, pages - pageButtons.length + 1));
      pageButtons.forEach(function (button, index) {
        var number = start + index;
        button.textContent = String(number);
        button.dataset.page = String(number);
        if (activePageClass && idlePageClass) button.className = number === state.page ? activePageClass : idlePageClass;
        if (number === state.page) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
        setEnabled(button, number <= pages);
      });
      if (prevPage) setEnabled(prevPage, state.page > 1);
      if (nextPage) setEnabled(nextPage, state.page < pages);
    }
    root.querySelectorAll('aside input[type="checkbox"]').forEach(function (box) { box.checked = false; });

    function articles() { return Array.from(topicList.querySelectorAll('article')); }

    function apply(page) {
      state.page = page || 1;
      var query = (search ? search.value : '').trim().toLowerCase();
      var checks = Array.from(root.querySelectorAll('aside input[type="checkbox"]')).map(function (box) {
        return box.checked ? cleanText(box.closest('label')) : '';
      });
      var matches = [];
      articles().forEach(function (article) {
        var text = article.textContent.toLowerCase();
        var ok = (!state.category || text.indexOf(state.category.toLowerCase()) !== -1) &&
          (!query || text.indexOf(query) !== -1) &&
          (!checks[0] || /шилдэг хариулттай|шийдэгдсэн/i.test(article.textContent)) &&
          (!checks[1] || /багш|ментор/i.test(article.textContent)) &&
          (!checks[2] || !!article.querySelector('pre, code')) &&
          (state.tab !== 'unanswered' || !/шилдэг хариулттай/i.test(article.textContent));
        article.hidden = !ok;
        if (ok) matches.push(article);
      });
      var shown = matches.length;
      var pages = Math.max(1, Math.ceil(shown / PAGE_SIZE));
      state.page = Math.min(Math.max(1, state.page), pages);
      matches.forEach(function (article, index) {
        article.hidden = Math.floor(index / PAGE_SIZE) + 1 !== state.page;
      });
      paintPager(shown, pages);
      var empty = topicList.querySelector('[data-ep-forum-empty]');
      if (!shown) {
        if (!empty) {
          empty = document.createElement('p');
          empty.setAttribute('data-ep-forum-empty', '');
          empty.className = 'p-space-md text-on-surface-variant';
          topicList.appendChild(empty);
        }
        empty.textContent = 'Энэ шүүлтүүрт тохирох хэлэлцүүлэг олдсонгүй. «Шинэ сэдэв нээх» товчоор асуултаа нийтлээрэй.';
      } else if (empty) {
        empty.remove();
      }
      return shown;
    }

    var categoryLinks = Array.from(root.querySelectorAll('aside nav a[href="#"]'));
    var activeLink = categoryLinks[0] && lookOf(categoryLinks[0]);
    var idleLink = categoryLinks[1] && lookOf(categoryLinks[1]);
    categoryLinks.forEach(function (link) {
      var name = cleanText(link.querySelector('div') || link).replace(/^[a-z_]+\s*/, '');
      var key = /бүх сэдэв/i.test(name) ? '' : name.split(' ')[0];
      bindAction(link, function () {
        state.category = key;
        categoryLinks.forEach(function (other) {
          if (other === link) other.setAttribute('aria-current', 'true');
          else other.removeAttribute('aria-current');
          applyLook(other, other === link ? activeLink : idleLink);
        });
        var shown = apply();
        notify(key ? name + ': ' + shown + ' хэлэлцүүлэг' : 'Бүх сэдвийг харуулж байна.');
      });
    });

    Array.from(root.querySelectorAll('aside ul li a[href="#"]')).filter(function (link) {
      return !link.closest('footer');
    }).forEach(function (link) {
      var titleEl = link.children[1] || link;
      bindAction(link, function () {
        var topic = cleanText(titleEl);
        if (search) search.value = topic;
        state.category = '';
        if (apply()) {
          notify('«' + topic + '» сэдвийн хэлэлцүүлэг.');
          topicList.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          if (search) search.value = '';
          apply();
          var open = root.querySelector('#open-new-topic-btn');
          var titleInput = root.querySelector('#new-topic-modal input[type="text"]');
          if (open) open.click();
          if (titleInput) titleInput.value = topic;
          notify('Энэ сэдвээр хэлэлцүүлэг алга — анхны асуултыг та нээгээрэй.');
        }
      });
    });

    var tabButtons = Array.from(topicList.querySelectorAll('button')).filter(function (b) {
      return /^(шилдэг|шинэ|хариулаагүй)$/i.test(cleanText(b));
    });
    var activeTab = tabButtons[0] && tabButtons[0].className;
    var idleTab = tabButtons[1] && tabButtons[1].className;
    tabButtons.forEach(function (button) {
      bindAction(button, function () {
        var label = cleanText(button).toLowerCase();
        tabButtons.forEach(function (other) {
          var extra = /\bflex\b/.test(other.className) ? ' flex items-center gap-1' : '';
          other.className = (other === button ? activeTab : idleTab).replace(' flex items-center gap-1', '') + extra;
          other.setAttribute('aria-pressed', String(other === button));
        });
        state.tab = label === 'хариулаагүй' ? 'unanswered' : '';
        var list = articles();
        var anchor = list[0] && list[0].previousElementSibling;
        if (label === 'шилдэг') {
          list.sort(function (a, b) {
            var va = Number(cleanText(a.querySelector('.vote-btn + span, span.font-title-md')) || 0);
            var vb = Number(cleanText(b.querySelector('.vote-btn + span, span.font-title-md')) || 0);
            return vb - va;
          });
        } else if (label === 'шинэ') {
          list.sort(function (a, b) { return Number(b.hasAttribute('data-forum-post')) - Number(a.hasAttribute('data-forum-post')); });
        }
        if (anchor) list.slice().reverse().forEach(function (article) { anchor.after(article); });
        var shown = apply();
        notify(cleanText(button) + ': ' + shown + ' хэлэлцүүлэг');
      });
    });

    root.querySelectorAll('aside input[type="checkbox"]').forEach(function (box) {
      epRealElementAdd.call(box, 'change', function (event) {
        event.stopPropagation();
        var shown = apply();
        notify('Шүүлтүүрийг шинэчиллээ: ' + shown + ' хэлэлцүүлэг');
      });
    });
    if (search) {
      epRealElementAdd.call(search, 'input', function (event) {
        event.stopPropagation();
        apply();
      });
    }
    var sort = topicList.querySelector('select');
    if (sort) {
      epRealElementAdd.call(sort, 'change', function (event) {
        event.stopPropagation();
        notify(sort.options[sort.selectedIndex].textContent + ' хугацааны хэлэлцүүлгийг харуулж байна.');
      });
    }
    pagerButtons.forEach(function (button) {
      bindAction(button, function () {
        var label = cleanText(button).toLowerCase();
        var target = label === 'өмнөх' ? state.page - 1 : label === 'дараах' ? state.page + 1 : Number(button.dataset.page || label);
        apply(target);
        notify('Хуудас ' + state.page + ' руу шилжлээ.');
        topicList.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    apply(1);
    root.__epForumApply = function () { return apply(1); };
  }

  /* ---- mentor profile (page 20) ----------------------------------------- */
  var MN_WEEKDAYS = ['НЯМ', 'ДАВ', 'МЯГ', 'ЛХА', 'ПҮР', 'БАА', 'БЯМ'];

  function localDate(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }

  function setupMentorCalendar(root) {
    var heading = Array.from(root.querySelectorAll('p')).find(function (p) { return cleanText(p) === 'Боломжит цагууд'; });
    if (!heading) return;
    var head = heading.parentElement.parentElement;
    var monthLabel = heading.nextElementSibling;
    var arrows = head.querySelectorAll('button');
    var strip = head.nextElementSibling;
    if (!strip || arrows.length < 2) return;
    var days = Array.from(strip.children);
    var selectedClass = days.find(function (d) { return /bg-primary|ring/.test(d.className); });
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var start = new Date(today);
    start.setDate(start.getDate() + ((8 - start.getDay()) % 7 || 7)); // next Monday
    var weekOffset = 0;
    var firstSelected = Math.max(0, days.indexOf(selectedClass));
    var selected = firstSelected;
    var activeLook = lookOf(selectedClass || days[0]);
    var idleDay = days.find(function (d) { return d !== selectedClass; }) || days[0];
    var idleLook = lookOf(idleDay);
    var dots = days.map(function (d) { var spans = d.querySelectorAll('span'); return spans[2] ? spans[2].className : ''; });
    var idleDot = dots.find(function (c, i) { return days[i] !== selectedClass && /bg-primary/.test(c); }) || (idleLook[3] || '');

    function render() {
      var first = new Date(start);
      first.setDate(first.getDate() + weekOffset * 7);
      monthLabel.textContent = first.getFullYear() + ' оны ' + (first.getMonth() + 1) + '-р сар';
      days.forEach(function (day, i) {
        var date = new Date(first);
        date.setDate(first.getDate() + i);
        var spans = day.querySelectorAll('span');
        if (spans[0]) spans[0].textContent = MN_WEEKDAYS[date.getDay()];
        if (spans[1]) spans[1].textContent = String(date.getDate());
        applyLook(day, i === selected ? activeLook : idleLook);
        var dot = day.querySelectorAll('span')[2];
        if (dot && i !== selected) dot.className = idleDot;
        day.setAttribute('aria-pressed', String(i === selected));
        day.dataset.date = localDate(date);
      });
      arrows[0].disabled = weekOffset === 0;
      paintSlots();
    }

    /* Time slots and the "Цаг захиалах" button */
    var slotLabel = Array.from(root.querySelectorAll('label')).find(function (l) { return /сонгосон өдрийн цагууд/i.test(cleanText(l)); });
    var slotGrid = slotLabel && slotLabel.nextElementSibling;
    var slots = slotGrid ? Array.from(slotGrid.querySelectorAll('button')) : [];
    var bookedModel = slots.find(function (b) { return /захиалсан/i.test(cleanText(b)); });
    var freeModel = slots.find(function (b) { return b !== bookedModel; });
    var bookedLook = bookedModel && lookOf(bookedModel);
    var freeLook = freeModel && lookOf(freeModel);
    var freeHtml = freeModel ? freeModel.innerHTML : '';
    var bookedHtml = bookedModel ? bookedModel.innerHTML : '';
    var fixedBooked = bookedModel ? cleanText(bookedModel.querySelector('span')) : '';
    var chosenSlot = '';
    var bookButton = byLabel(root, 'button', /^цаг захиалах$/i)[0] || buttonsWithIcon(root, 'event_available')[0];

    function slotTime(button) { return cleanText(button.querySelector('span')); }
    function bookings() { return readJson('ep-mentor-bookings', []); }
    function isBooked(date, time) {
      return (time === fixedBooked && weekOffset === 0 && selected === firstSelected) ||
        bookings().some(function (b) { return b.date === date && b.time === time; });
    }
    function paintSlots() {
      var date = days[selected] && days[selected].dataset.date;
      slots.forEach(function (button) {
        var time = button.dataset.slot || slotTime(button);
        button.dataset.slot = time;
        var booked = isBooked(date, time);
        button.innerHTML = booked ? bookedHtml : freeHtml;
        var label = button.querySelector('span');
        if (label) label.textContent = time;
        applyLook(button, booked ? bookedLook : freeLook);
        button.disabled = booked;
        button.classList.toggle('is-active', !booked && time === chosenSlot);
        button.setAttribute('aria-pressed', String(!booked && time === chosenSlot));
      });
    }
    slots.forEach(function (button) {
      bindAction(button, function () {
        if (button.disabled) return;
        chosenSlot = button.dataset.slot;
        paintSlots();
        notify(days[selected].dataset.date + ' · ' + chosenSlot + ' цагийг сонголоо. «Цаг захиалах»-ыг дарна уу.');
      });
    });
    if (bookButton) {
      bindAction(bookButton, async function () {
        var date = days[selected].dataset.date;
        if (!chosenSlot) { notify('Эхлээд өдөр болон цагаа сонгоно уу.'); return; }
        if (!currentUser) {
          notify('Цаг захиалахын тулд эхлээд нэвтэрнэ үү.');
          location.href = 'p02.html?returnTo=' + encodeURIComponent(location.pathname + location.search);
          return;
        }
        bookButton.disabled = true;
        try {
          await apiRequest('/api/mentor-requests', {
            method: 'POST',
            body: JSON.stringify({
              name: currentUser.fullName,
              email: currentUser.email,
              profile: 'Ментор: ' + cleanText(root.querySelector('h1')),
              message: 'Уулзалтын цаг: ' + date + ' ' + chosenSlot
            })
          });
          writeJson('ep-mentor-bookings', bookings().concat({ date: date, time: chosenSlot }));
          notify(date + ' ' + chosenSlot + ' цаг захиалагдлаа. Захиалга серверт хадгалагдсан.');
          chosenSlot = '';
          paintSlots();
        } catch (error) {
          notify(error.message);
        } finally {
          bookButton.disabled = false;
        }
      });
    }

    days.forEach(function (day, i) {
      day.setAttribute('role', 'button');
      day.tabIndex = 0;
      function choose() {
        selected = i;
        render();
        notify(day.dataset.date + ' өдрийг сонголоо. Цагаа сонгоно уу.');
      }
      epRealElementAdd.call(day, 'click', choose);
      epRealElementAdd.call(day, 'keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); }
      });
    });
    arrows[0].setAttribute('aria-label', 'Өмнөх 7 хоног');
    arrows[1].setAttribute('aria-label', 'Дараагийн 7 хоног');
    bindAction(arrows[0], function () { if (weekOffset > 0) { weekOffset--; render(); } });
    bindAction(arrows[1], function () { weekOffset++; render(); });
    root.__epMentorDate = function () { return days[selected] && days[selected].dataset.date; };
    render();
  }

  var EXTRA_REVIEWS = [
    ['Г. Энхжин', 'Frontend Developer, Unitel', 'Код review бүр дээр яагаад тэгж бичих ёстойг тайлбарладаг нь хамгийн их тус болсон. 3 сарын дотор React дээр бие даан төсөл хийдэг боллоо.'],
    ['Д. Тэмүүжин', 'Backend Engineer, Golomt Bank', 'Системийн дизайны ярилцлагад бэлтгэхэд ментор цагууд маш үр дүнтэй байсан. Бодит кейсүүдээр дасгал хийсэн.'],
    ['С. Номин', 'Data Analyst, Khan Bank', 'Python болон SQL дээрх даалгавруудын санал хүсэлт тодорхой, хурдан ирдэг. Ажилд ороход портфолио маань шийдвэрлэх үүрэг гүйцэтгэсэн.']
  ];

  function setupMentorReviews(root) {
    var button = byLabel(root, 'button', /сэтгэгдлийг харах/i)[0];
    if (!button) return;
    var section = button.closest('section');
    var model = section && Array.from(section.querySelectorAll('p')).find(function (p) { return /^"/.test(cleanText(p)); });
    var card = model && model.parentElement;
    while (card && card.parentElement && card.parentElement.children.length < 2) card = card.parentElement;
    var grid = card && card.parentElement;
    if (!grid) return;
    var added = [];
    bindAction(button, function () {
      if (added.length) {
        added.forEach(function (el) { el.remove(); });
        added = [];
        button.textContent = 'Бүх 2,400+ сэтгэгдлийг харах';
        return;
      }
      EXTRA_REVIEWS.forEach(function (review) {
        var copy = card.cloneNode(true);
        var quote = Array.from(copy.querySelectorAll('p')).find(function (p) { return /^"/.test(cleanText(p)); });
        if (quote) quote.textContent = '"' + review[2] + '"';
        var names = Array.from(copy.querySelectorAll('p')).filter(function (p) { return p !== quote; });
        if (names[0]) names[0].textContent = review[0];
        if (names[1]) names[1].textContent = review[1];
        var initial = Array.from(copy.querySelectorAll('div')).find(function (d) { return /^[А-ЯӨҮЁ]$/.test(cleanText(d)); });
        if (initial) initial.textContent = review[0].replace(/^[^ ]+ /, '').charAt(0);
        var when = Array.from(copy.querySelectorAll('span')).find(function (s) { return /өмнө$/.test(cleanText(s)); });
        if (when) when.textContent = 'Сүүлийн сард';
        grid.appendChild(copy);
        added.push(copy);
      });
      button.textContent = 'Сэтгэгдлийг хураах';
      added[0].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      notify(added.length + ' нэмэлт сэтгэгдэл харууллаа.');
    });
  }

  /* Social links of the mentor open the platform in a new tab. */
  var SOCIAL_SITES = [
    [/github/i, 'https://github.com/'],
    [/linkedin/i, 'https://www.linkedin.com/'],
    [/twitter|^x\b|x \//i, 'https://x.com/'],
    [/blog/i, 'p16.html']
  ];

  function setupMentorSocial(root) {
    root.querySelectorAll('a[href="#"][title]').forEach(function (link) {
      var title = link.getAttribute('title');
      var site = SOCIAL_SITES.find(function (row) { return row[0].test(title); });
      if (!site) return;
      link.href = site[1];
      if (/^https:/.test(site[1])) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
    });
  }

  /* ---- teacher revenue chart periods (page 17) -------------------------- */
  var REVENUE_SERIES = {
    '6 сар': { labels: ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар'], values: [1.2, 1.6, 1.4, 2.2, 1.9, 2.8], total: '2.8M ₮' },
    '1 жил': { labels: ['7-р сар', '9-р сар', '11-р сар', '1-р сар', '3-р сар', '5-р сар'], values: [0.6, 0.9, 1.3, 1.2, 1.4, 1.9], total: '14.6M ₮' },
    'Бүгд': { labels: ['2022', '2023 I', '2023 II', '2024 I', '2024 II', '2025'], values: [0.4, 0.8, 1.1, 1.7, 2.1, 2.8], total: '31.2M ₮' }
  };

  function setupRevenueChart(root) {
    var buttons = byLabel(root, 'button', /^(6 сар|1 жил|бүгд)$/i);
    if (!buttons.length) return;
    var box = buttons[0].closest('div').parentElement.parentElement;
    var svg = box && box.querySelector('svg[viewBox="0 0 700 220"], svg');
    if (!svg) return;
    var line = svg.querySelector('polyline');
    var area = svg.querySelector('polygon');
    var bars = svg.querySelectorAll('rect');
    var markers = svg.querySelectorAll('circle');
    var total = Array.from(box.querySelectorAll('span')).find(function (s) { return /M ₮$/.test(cleanText(s)); });
    var labelRow = svg.parentElement && svg.parentElement.nextElementSibling;
    var activeButton = buttons[0].className;
    var idleButton = (buttons[1] || buttons[0]).className;
    function draw(name) {
      var series = REVENUE_SERIES[name];
      if (!series) return;
      var xs = [30, 140, 250, 360, 480, 590];
      var points = series.values.map(function (v, i) { return xs[i] + ',' + Math.round(195 - (v / 3) * 165); });
      if (line) line.setAttribute('points', points.join(' '));
      if (area) area.setAttribute('points', '30,195 ' + points.join(' ') + ' 590,195');
      bars.forEach(function (bar, i) {
        var v = series.values[i + 1] || series.values[i];
        var h = Math.round((v / 3) * 140);
        bar.setAttribute('height', String(h));
        bar.setAttribute('y', String(195 - h));
      });
      var peak = series.values.indexOf(Math.max.apply(null, series.values));
      if (markers[1]) { markers[1].setAttribute('cx', String(xs[peak])); markers[1].setAttribute('cy', String(Math.round(195 - (series.values[peak] / 3) * 165))); }
      if (markers[0]) { markers[0].setAttribute('cx', xs[3]); markers[0].setAttribute('cy', String(Math.round(195 - (series.values[3] / 3) * 165))); }
      if (total) total.textContent = series.total;
      if (labelRow) Array.from(labelRow.children).forEach(function (span, i) { span.textContent = series.labels[i] || ''; });
      buttons.forEach(function (b) {
        var on = cleanText(b).toLowerCase() === name.toLowerCase();
        b.setAttribute('aria-pressed', String(on));
        b.className = on ? activeButton : idleButton;
      });
    }
    buttons.forEach(function (button) {
      bindAction(button, function () {
        var name = Object.keys(REVENUE_SERIES).find(function (k) { return k.toLowerCase() === cleanText(button).toLowerCase(); });
        draw(name);
        notify(name + ' хугацааны орлогын тойм.');
      });
    });
  }

  /* ---- chat composer tools (page 24) ------------------------------------ */
  function setupChatTools(root) {
    var input = root.querySelector('#messageInput');
    if (!input) return;
    var attach = root.querySelector('button[aria-label="Файл хавсаргах"]');
    var code = root.querySelector('button[aria-label="Код блок оруулах"]');
    var more = root.querySelector('button[aria-label="Дэлгэрэнгүй сонголт"]');
    function insert(text, caretBack) {
      var startPos = input.selectionStart == null ? input.value.length : input.selectionStart;
      input.value = input.value.slice(0, startPos) + text + input.value.slice(input.selectionEnd || startPos);
      input.focus();
      var caret = startPos + text.length - (caretBack || 0);
      input.setSelectionRange(caret, caret);
    }
    if (attach) {
      bindAction(attach, function () {
        var picker = document.createElement('input');
        picker.type = 'file';
        picker.hidden = true;
        picker.addEventListener('change', function () {
          var file = picker.files && picker.files[0];
          if (file) {
            insert('[Хавсралт: ' + file.name + ', ' + Math.max(1, Math.round(file.size / 1024)) + ' KB] ');
            notify(file.name + ' файлыг зурваст хавсаргалаа.');
          }
          picker.remove();
        });
        root.appendChild(picker);
        picker.click();
      });
    }
    if (code) {
      bindAction(code, function () {
        insert('```\n\n```', 4);
        notify('Кодын блок нэмэгдлээ. Кодоо ``` тэмдгүүдийн хооронд бичнэ үү.');
      });
    }
    if (more) {
      bindAction(more, function () {
        openInfoDialog('Чатын сонголт', '<p>Энэ харилцан яриатай холбоотой үйлдлээ сонгоно уу.</p>', [
          { label: 'Чатын түүхийг татах', primary: true, onClick: function () {
            var lines = Array.from(root.querySelectorAll('#chatStream > *')).map(cleanText).filter(Boolean);
            downloadFile('edupulse-chat.txt', lines.join('\n\n') || 'Зурвас алга.');
          } },
          { label: 'Мэдэгдлийн тохиргоо', href: 'p19.html?tab=notifications' },
          { label: 'Хаах' }
        ]);
      });
    }
  }

  /* ---- share / copy links (pages 09, 12) -------------------------------- */
  function setupShareButtons(root, id) {
    if (id === '12') {
      var certificateUrl = pageUrl('29');
      var profileUrl = pageUrl('09');
      bindAction(root.querySelector('#shareLinkBtn'), function () {
        copyText(certificateUrl, 'Сертификат баталгаажуулах холбоосыг хууллаа.');
      });
      bindAction(root.querySelector('#copyPublicLinkBtn'), function () {
        copyText(profileUrl, 'Нийтийн профайлын холбоосыг хууллаа.');
      });
      bindAction(root.querySelector('#linkedinShareBtn'), function () {
        openInNewTab('https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(certificateUrl));
      });
    }
    if (id === '09') {
      byLabel(root, 'button', /cv татах/i).forEach(function (button) {
        bindAction(button, function () {
          notify('Хэвлэх цонхноос «Save as PDF»-ийг сонгож CV-гээ хадгална уу.');
          epRealSetTimeout.call(window, function () { window.print(); }, 300);
        });
      });
      Array.from(root.querySelectorAll('button[title="Share profile"]')).forEach(function (button) {
        bindAction(button, function () { copyText(pageUrl('09'), 'Профайлын холбоосыг хууллаа.'); });
      });
      Array.from(root.querySelectorAll('button[title="Personal website"]')).forEach(function (button) {
        bindAction(button, function () {
          var portfolio = root.querySelector('#public-profile-portfolio');
          if (portfolio && /^https?:/.test(portfolio.getAttribute('href') || '')) openInNewTab(portfolio.href);
          else { notify('Хувийн вэб сайтаа тохиргооноос нэмнэ үү.'); location.assign('p19.html?focus=portfolio'); }
        });
      });
    }
  }

  /* ---- assignment checker (page 08) ------------------------------------- */
  var PR_URL_RE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+\/?$/;

  function setupAssignmentChecker(root) {
    var terminal = root.querySelector('#terminalConsole');
    if (!terminal) return;
    var timeLabel = root.querySelector('#terminalTime');
    var uploadedText = '';
    function log(lines) {
      terminal.replaceChildren.apply(terminal, lines.map(function (line) {
        var p = document.createElement('p');
        p.textContent = line[1];
        p.className = line[0] === 'ok' ? 'text-emerald-500' : line[0] === 'fail' ? 'text-error' : '';
        return p;
      }));
      if (timeLabel) timeLabel.textContent = new Date().toLocaleTimeString('mn-MN');
    }
    function checkPr() {
      var input = root.querySelector('#pr-url');
      var value = input ? input.value.trim() : '';
      return PR_URL_RE.test(value);
    }
    function runChecks() {
      var code = (root.querySelector('#code-snippet') || {}).value || '';
      code += '\n' + uploadedText;
      var checks = [
        ['PR холбоос (github.com/…/pull/N)', checkPr()],
        ['Worker concurrency: 5', /concurrency\s*:\s*5\b/.test(code)],
        ['Exponential backoff (2^n · 1000ms)', /Math\.pow\(\s*2|2\s*\*\*|exponential/i.test(code) && /1000/.test(code)],
        ['Retry дээд тал нь 5 удаа', /(attempts|retries|maxRetries|retry)\s*[:=]\s*5\b/i.test(code)],
        ['Unit test (describe / it / expect)', /\b(describe|it|test)\s*\(/.test(code) && /expect\s*\(/.test(code)]
      ];
      var passed = checks.filter(function (c) { return c[1]; }).length;
      var score = Math.round((passed / checks.length) * 100);
      var lines = [['', '$ edupulse check task-queue-worker'], ['', 'Статик шалгалт (кодыг ажиллуулахгүйгээр хөтөч дээр шалгав):']];
      checks.forEach(function (c) { lines.push([c[1] ? 'ok' : 'fail', (c[1] ? '✔ ' : '✘ ') + c[0]]); });
      lines.push(['', 'Оноо: ' + score + ' / 100 · Босго: 80']);
      if (!code.trim()) lines.push(['fail', 'Кодоо «Түргэн кодын өөрчлөлт» талбарт paste хийх эсвэл .ts/.js файл оруулна уу.']);
      log(lines);
      var scoreCard = Array.from(root.querySelectorAll('span')).find(function (s) { return cleanText(s) === 'Шалгалтын нийт оноо'; });
      var card = scoreCard && scoreCard.closest('div').parentElement;
      if (card) {
        var big = Array.from(card.querySelectorAll('span')).find(function (s) { return /^\d+$/.test(cleanText(s)); });
        if (big) big.textContent = String(score);
        var status = Array.from(card.querySelectorAll('span')).find(function (s) { return /ТЭНЦСЭН|ТЭНЦЭЭГҮЙ/.test(cleanText(s)); });
        if (status) status.lastChild.textContent = score >= 80 ? ' ТЭНЦСЭН (PASSED)' : ' ТЭНЦЭЭГҮЙ (FAILED)';
        var bar = card.querySelector('[style*="width"]');
        if (bar) bar.style.width = score + '%';
        var when = Array.from(card.querySelectorAll('p')).find(function (p) { return /сүүлийн тест/i.test(cleanText(p)); });
        if (when) when.textContent = 'Хамгийн сүүлийн шалгалт: ' + new Date().toLocaleString('mn-MN');
      }
      terminal.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      notify('Шалгалт дууслаа: ' + passed + '/' + checks.length + ' шалгуур хангасан.');
    }
    ['#runTestsBtn', '#testRunnerBtn'].forEach(function (selector) {
      var button = root.querySelector(selector);
      if (!button) return;
      button.removeAttribute('onclick');
      bindAction(button, runChecks);
    });
    byLabel(root, 'button', /^verify pr$/i).forEach(function (button) {
      bindAction(button, function () {
        var ok = checkPr();
        log([[ok ? 'ok' : 'fail', ok ? '✔ PR холбоосын формат зөв байна.' : '✘ PR холбоос https://github.com/<owner>/<repo>/pull/<дугаар> хэлбэртэй байх ёстой.']]);
        notify(ok ? 'PR холбоосын формат зөв.' : 'PR холбоос буруу хэлбэртэй байна.');
      });
    });
    var fileInput = root.querySelector('#file-upload');
    if (fileInput) {
      epRealElementAdd.call(fileInput, 'change', function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        var name = Array.from(root.querySelectorAll('strong')).find(function (s) { return /\.(patch|zip|ts|js|gz)$/.test(cleanText(s)); });
        if (name) {
          name.textContent = file.name;
          if (name.nextSibling) name.nextSibling.textContent = ' (' + (file.size / 1024).toFixed(1) + ' KB)';
        }
        uploadedText = '';
        if (/\.(ts|js|patch)$/i.test(file.name) && file.size < 512 * 1024) {
          file.text().then(function (text) { uploadedText = text; });
        }
        notify(file.name + ' файлыг сонголоо.');
      });
    }
    var copy = buttonsWithIcon(root, 'content_copy')[0];
    var spec = copy && copy.closest('div').parentElement.querySelector('pre');
    if (copy && spec) {
      copy.removeAttribute('onclick');
      bindAction(copy, function () { copyText(spec.textContent, 'Жишээ кодыг хууллаа.'); });
    }
    var terminalButton = root.querySelector('button[title="Терминал"], button[aria-label="Терминал"]');
    if (terminalButton) bindAction(terminalButton, function () { terminal.scrollIntoView({ behavior: 'smooth', block: 'center' }); terminal.focus(); });
    terminal.tabIndex = -1;
    byLabel(root, 'a[href="#"]', /^sandbox$/i).forEach(function (link) {
      bindAction(link, function () { root.querySelector('#runTestsBtn').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    });
    byLabel(root, 'a[href="#"]', /test runner cli/i).forEach(function (link) {
      link.href = 'p23.html?q=' + encodeURIComponent('Терминал');
    });
  }

  /* ---- invoices (page 14) ----------------------------------------------- */
  function invoiceHtml(order) {
    var number = '#ORD-' + String(order.id).padStart(6, '0');
    return '<!DOCTYPE html><html lang="mn"><head><meta charset="utf-8"><title>Нэхэмжлэх ' + number + '</title>' +
      '<style>body{font-family:Arial,sans-serif;max-width:720px;margin:40px auto;color:#111}h1{margin:0}table{width:100%;border-collapse:collapse;margin-top:24px}' +
      'td,th{border:1px solid #ccc;padding:10px;text-align:left}.right{text-align:right}.muted{color:#555}</style></head><body>' +
      '<h1>EduPulse</h1><p class="muted">Сургалтын төлбөрийн нэхэмжлэх</p>' +
      '<p><b>Дугаар:</b> ' + number + '<br><b>Огноо:</b> ' + escapeHtml(formatOrderDate(order.createdAt)) +
      '<br><b>Төлөв:</b> ' + (order.status === 'paid' ? 'Төлөгдсөн' : 'Хүлээгдэж байна') +
      '<br><b>Төлбөрийн хэлбэр:</b> ' + escapeHtml(formatPaymentMethod(order.paymentMethod)) + '</p>' +
      '<table><tr><th>Сургалт</th><th class="right">Дүн</th></tr><tr><td>' + escapeHtml(order.courses || 'Сургалтын захиалга') + '</td>' +
      '<td class="right">' + formatCartPrice(Number(order.total || 0)) + '</td></tr>' +
      '<tr><th>Нийт</th><th class="right">' + formatCartPrice(Number(order.total || 0)) + '</th></tr></table>' +
      '<p class="muted">Энэ баримтыг development simulator үүсгэсэн; И-Баримтын баталгаажуулалт биш.</p></body></html>';
  }

  function setupInvoices(root) {
    var tune = root.querySelector('button[title="Шүүлтүүр"]');
    if (tune) {
      bindAction(tune, function () {
        var filters = Array.from(root.querySelectorAll('.filter-btn'));
        if (!filters.length) return;
        var index = filters.findIndex(function (b) { return b.getAttribute('aria-pressed') === 'true'; });
        var next = filters[(index + 1) % filters.length];
        next.click();
        notify('Төлөвийн шүүлтүүр: ' + cleanText(next));
      });
    }
  }

  function addInvoiceButtons(root, orders) {
    var rows = root.querySelectorAll('#transactionTableBody tr[data-status]');
    rows.forEach(function (row, i) {
      var order = orders[i];
      var cell = row.lastElementChild;
      if (!order || !cell) return;
      cell.textContent = '';
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'inline-flex items-center gap-1 text-primary font-semibold hover:underline';
      button.innerHTML = '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>Нэхэмжлэх';
      button.setAttribute('aria-label', 'Захиалга #' + order.id + '-ийн нэхэмжлэх татах');
      bindAction(button, function () {
        downloadFile('edupulse-nehemjleh-' + order.id + '.html', invoiceHtml(order), 'text/html;charset=utf-8');
        notify('Нэхэмжлэх #' + order.id + ' татагдлаа.');
      });
      cell.appendChild(button);
    });
  }

  /* ---- settings extras (page 19) ---------------------------------------- */
  function setupSettingsExtras(root) {
    var email = root.querySelector('#profile-email');
    var change = email && email.parentElement.querySelector('button');
    if (change) {
      bindAction(change, function () {
        notify('Имэйл хаяг нь нэвтрэх нэр тул өөрчлөхийн тулд дэмжлэгийн багт хүсэлт илгээнэ үү.');
        go('28', true);
      });
      change.title = 'Имэйл солих хүсэлт илгээх';
    }
    var form = root.querySelector('#profile-form');
    var cancel = form && byLabel(form, 'button', /^болих$/i)[0];
    if (cancel) {
      bindAction(cancel, function () {
        loadProfilePage(root);
        var status = form.querySelector('[data-profile-status]');
        if (status) status.classList.add('hidden');
        notify('Хадгалаагүй өөрчлөлтийг буцаалаа.');
      });
    }
    var params = new URLSearchParams(location.search);
    var tab = params.get('tab');
    if (tab) {
      var tabButton = root.querySelector('button[data-settings-section="' + CSS.escape(tab) + '"]');
      if (tabButton) activateSettingsTab(root, tabButton);
    }
    var focus = params.get('focus');
    var field = focus && root.querySelector('#profile-' + CSS.escape(focus));
    if (field) {
      field.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field.focus();
    }
  }

  /* ---- help center (page 23) -------------------------------------------- */
  function setupHelpCenter(root) {
    var query = new URLSearchParams(location.search).get('q');
    var input = root.querySelector('input[type="search"], input[type="text"]');
    if (query && input) {
      input.value = query;
      handleSearchInput(input);
    }
  }

  /* ---- page entry point -------------------------------------------------- */
  function enhanceControls(id, root) {
    var tasks = {
      '01': function () { setupSavedCourses(root); },
      '03': function () { setupSavedCourses(root); },
      '05': function () {
        setupLessonPlayer(root);
        setupLikeButtons(root, id);
        setupThumbVotes(root, id);
        bindAction(root.querySelector('#themeToggleBtn'), function () {
          applyTheme(!epDarkMode, true);
          notify(epDarkMode ? 'Хар горимыг идэвхжүүллээ.' : 'Цагаан горимыг идэвхжүүллээ.');
        });
      },
      '07': function () { renderSavedCoursesPanel(root); },
      '08': function () { setupAssignmentChecker(root); },
      '09': function () { setupShareButtons(root, id); setupProjectLinks(root); },
      '12': function () { setupShareButtons(root, id); },
      '14': function () { setupInvoices(root); },
      '15': function () { setupTagEditor(root); },
      '16': function () { setupForum(root); },
      '17': function () { setupRevenueChart(root); },
      '18': function () {
        var copyCode = root.querySelector('[onclick*="code-sample"]');
        if (!copyCode) return;
        copyCode.removeAttribute('onclick');
        bindAction(copyCode, function () {
          var sample = root.querySelector('#code-sample');
          copyText(sample ? sample.innerText : '', 'Кодыг хууллаа.');
        });
      },
      '19': function () { setupSettingsExtras(root); },
      '20': function () { setupMentorCalendar(root); setupMentorReviews(root); setupMentorSocial(root); },
      '21': function () {
        setupProjectLinks(root);
        if (new URLSearchParams(location.search).get('submit')) {
          var open = root.querySelector('#project-submit-open');
          if (open) open.click();
        }
      },
      '22': function () { setupLikeButtons(root, id); setupThumbVotes(root, id); },
      '23': function () { setupHelpCenter(root); },
      '24': function () {
        setupChatTools(root);
        if (new URLSearchParams(location.search).get('tab') === 'chat') {
          var pill = Array.from(root.querySelectorAll('.tab-pill')).find(function (p) { return /зурвас/i.test(p.textContent); });
          if (pill) pill.click();
        }
      }
    };
    if (tasks[id]) {
      try { tasks[id](); } catch (error) { console.error('[EduPulse] page ' + id + ' controls failed:', error); }
    }
  }

  async function loadCoursePrices(root) {
    try {
      const { courses } = await apiRequest('/api/courses');
      const isCatalog = root.dataset.page === '03';
      const grid = root.querySelector('[data-course-slug]')?.parentElement;
      if (!grid) return;
      for (const course of courses) {
        let card = grid.querySelector('[data-course-slug="' + CSS.escape(course.slug) + '"]');
        if (!card && isCatalog) {
          card = grid.firstElementChild.cloneNode(true);
          card.classList.remove('hidden');
          card.removeAttribute('data-ep-original-hidden');
          card.dataset.courseSlug = course.slug;
          card.dataset.courseCategories = course.category;
          card.dataset.courseLevels = course.level;
          card.dataset.courseFormats = 'practical';
          card.dataset.coursePrice = course.price ? 'paid' : 'free';
          delete card.dataset.courseDuration;
          delete card.dataset.courseRating;
          const add = card.querySelector('[data-cart-add]');
          add.removeAttribute('data-ep-added');
          add.setAttribute('aria-label', 'Сагсанд нэмэх');
          add.querySelector('span').textContent = 'add_shopping_cart';
          card.querySelector('.absolute.top-3')?.remove();
          card.querySelector('.absolute.bottom-3').textContent = 'Нээлттэй хичээлүүд';
          card.querySelector('.text-amber-500')?.remove();
          card.querySelector('.line-through')?.remove();
          card.querySelector('.rounded-md.text-primary').textContent = 'Сургалт';
          const author = card.querySelector('h3 + div');
          author.querySelector('img')?.remove();
          author.querySelector('.text-outline')?.remove();
          grid.appendChild(card);
        }
        if (!card) continue;
        const title = card.querySelector('h3');
        const detail = document.createElement('a');
        detail.href = 'p04.html?course=' + encodeURIComponent(course.slug);
        detail.dataset.courseLink = '';
        detail.textContent = course.title;
        title.replaceChildren(detail);
        const price = card.querySelector('.font-headline-sm.text-headline-sm.text-primary.font-bold');
        if (price) price.textContent = formatCartPrice(course.price);
        const teacher = card.querySelector('[data-teacher], h3 + div .font-medium, .font-label-md.text-label-md.text-on-surface.font-semibold');
        if (teacher) teacher.textContent = course.instructor;
        const description = card.querySelector('[data-description], h3 + p');
        if (description) description.textContent = course.description;
      }
      if (isCatalog) {
        const total = root.querySelector('#catalog-total');
        if (total) total.textContent = String(courses.length);
        applyCatalogFilters(root.querySelector('input[placeholder*="Хичээлийн нэр"]')?.value || '');
      }
      syncAddedButtons(root);
    } catch (error) { notify(error.message); }
  }

  function loadLearningPage(id, root) {
    import('./pages/learning.js').then(module => module.renderLearningPage(id, root, {
      apiRequest, formatCartPrice, syncAddedButtons, notify, downloadCsv
    })).catch(error => {
      notify('Хичээлийн хэсгийг нээж чадсангүй. Хуудсаа дахин ачаална уу.');
      console.error(error);
    });
  }

  async function renderPendingOrderPage(root) {
    var main = root.querySelector('main');
    if (!main) return;
    var order = null;
    var recentOrderId = null;
    try {
      var recentOrder = JSON.parse(window.sessionStorage.getItem('ep-last-order') || 'null');
      recentOrderId = recentOrder && (recentOrder.orderId || recentOrder.id);
    } catch (error) {
      console.error('Unable to read the recent order.', error);
    }
    try {
      var response = await apiRequest('/api/me/orders');
      order = recentOrderId
        ? response.orders.find(function (item) { return Number(item.id) === Number(recentOrderId); })
        : null;
      if (!order) order = response.orders[0] || null;
    } catch (error) {
      console.error('Unable to load order status.', error);
      notify(error.message);
    }

    main.replaceChildren();
    var section = document.createElement('section');
    section.className = 'ep-order-status';
    var status = document.createElement('p');
    status.className = 'ep-order-status__label';
    var paid = order && order.status === 'paid';
    status.textContent = paid ? 'ТӨЛБӨР ТӨЛӨГДСӨН' : 'Төлбөр хүлээгдэж байна';
    var heading = document.createElement('h1');
    heading.textContent = paid
      ? 'Төлбөр амжилттай'
      : (order ? 'Захиалга бүртгэгдлээ' : 'Захиалгын мэдээлэл олдсонгүй');
    var description = document.createElement('p');
    description.textContent = paid
      ? 'Таны захиалга баталгаажиж, сонгосон сургалтын эрх идэвхжлээ.'
      : (order
        ? 'Төлбөр баталгаажаагүй байна. Төлбөр баталгаажсаны дараа сургалтын эрх идэвхжинэ.'
        : 'Захиалга харахын тулд нэвтэрч, сагснаасаа захиалга үүсгэнэ үү.');
    section.append(status, heading, description);
    if (order) {
      var details = document.createElement('p');
      details.textContent = 'Захиалгын дугаар: #' + (order.orderId || order.id) + ' · Нийт: ' +
        formatCartPrice(Number(order.total)) + ' · Төлөв: ' + (order.status || 'pending') +
        (order.courses ? ' · Сургалт: ' + order.courses : '');
      section.appendChild(details);
    }
    var link = document.createElement('a');
    link.href = paid ? 'p07.html' : 'p10.html';
    link.textContent = paid ? 'Миний сургалтууд руу очих' : 'Сагс руу буцах';
    section.appendChild(link);
    main.appendChild(section);
  }

  async function loadPaymentHistoryPage(root) {
    var tableBody = root.querySelector('#transactionTableBody');
    if (!tableBody) return;

    try {
      var responses = await Promise.all([
        apiRequest('/api/me/orders'),
        apiRequest('/api/me/enrollments')
      ]);
      var orders = responses[0].orders || [];
      var enrollments = responses[1].enrollments || [];
      tableBody.replaceChildren();
      tableBody.hidden = false;

      if (!orders.length) {
        var emptyRow = document.createElement('tr');
        var emptyCell = document.createElement('td');
        emptyCell.colSpan = 7;
        emptyCell.className = 'py-8 px-4 text-center text-on-surface-variant';
        emptyCell.textContent = 'Одоогоор захиалгын түүх алга.';
        emptyRow.appendChild(emptyCell);
        tableBody.appendChild(emptyRow);
      }

      var paidOrders = orders.filter(function (order) { return order.status === 'paid'; });
      var totalPaid = paidOrders.reduce(function (sum, order) { return sum + Number(order.total || 0); }, 0);
      var totalElement = root.querySelector('#payment-total-spent');
      var countElement = root.querySelector('#payment-order-count');
      var dateElement = root.querySelector('#payment-last-date');
      var methodElement = root.querySelector('#payment-last-method');
      var enrollmentCount = root.querySelector('#payment-enrollment-count');
      var enrollmentTotal = root.querySelector('#payment-enrollment-total');
      var enrollmentProgress = root.querySelector('#payment-enrollment-progress');

      if (totalElement) totalElement.textContent = formatCartPrice(totalPaid);
      if (countElement) countElement.textContent = String(paidOrders.length);
      if (dateElement) {
        dateElement.textContent = paidOrders.length
          ? 'Сүүлийн гүйлгээ: ' + formatOrderDate(paidOrders[0].createdAt)
          : 'Одоогоор амжилттай гүйлгээ алга';
      }
      if (methodElement) {
        methodElement.textContent = orders.length
          ? formatPaymentMethod(orders[0].paymentMethod)
          : 'Сонголт хийгдээгүй';
      }
      if (enrollmentCount) enrollmentCount.textContent = enrollments.length + ' сургалт';
      if (enrollmentTotal) enrollmentTotal.textContent = String(enrollments.length);
      if (enrollmentProgress) enrollmentProgress.style.width = enrollments.length ? '100%' : '0%';

      orders.forEach(function (order) {
        var row = document.createElement('tr');
        row.dataset.status = order.status;
        row.className = 'hover:bg-surface-container/50 transition-colors';
        var idCell = document.createElement('td');
        idCell.className = 'py-4 px-4 whitespace-nowrap';
        var idLabel = document.createElement('div');
        idLabel.className = 'font-title-md text-[14px] font-bold text-primary font-mono';
        idLabel.textContent = '#ORD-' + String(order.id).padStart(6, '0');
        var dateLabel = document.createElement('div');
        dateLabel.className = 'text-on-surface-variant font-label-md text-[11px] mt-0.5';
        dateLabel.textContent = formatOrderDate(order.createdAt);
        idCell.append(idLabel, dateLabel);

        var courseCell = document.createElement('td');
        courseCell.className = 'py-4 px-4';
        var courseLabel = document.createElement('div');
        courseLabel.className = 'font-medium text-primary line-clamp-1 max-w-[210px]';
        courseLabel.textContent = order.courses || 'Сургалтын захиалга';
        var courseMeta = document.createElement('div');
        courseMeta.className = 'text-on-surface-variant font-label-md text-[11px]';
        courseMeta.textContent = 'Захиалга #' + order.id;
        courseCell.append(courseLabel, courseMeta);

        var methodCell = document.createElement('td');
        methodCell.className = 'py-4 px-4 whitespace-nowrap';
        methodCell.textContent = formatPaymentMethod(order.paymentMethod);

        var statusCell = document.createElement('td');
        statusCell.className = 'py-4 px-4 whitespace-nowrap';
        var statusLabel = document.createElement('span');
        statusLabel.className = 'inline-flex items-center gap-1 bg-surface-container px-2 py-0.5 rounded text-primary font-label-caps text-[11px] font-semibold';
        statusLabel.textContent = order.status === 'paid' ? 'Төлөгдсөн' : 'Хүлээгдэж байна';
        statusCell.appendChild(statusLabel);

        var totalCell = document.createElement('td');
        totalCell.className = 'py-4 px-4 text-right whitespace-nowrap font-mono font-bold text-primary';
        totalCell.textContent = formatCartPrice(Number(order.total || 0));

        var receiptCell = document.createElement('td');
        receiptCell.className = 'py-4 px-4 text-center whitespace-nowrap text-on-surface-variant';
        receiptCell.textContent = '—';

        var actionCell = document.createElement('td');
        actionCell.className = 'py-4 px-4 text-right whitespace-nowrap text-on-surface-variant';
        actionCell.textContent = '—';
        row.append(idCell, courseCell, methodCell, statusCell, totalCell, receiptCell, actionCell);
        tableBody.appendChild(row);
      });
      addInvoiceButtons(root, orders);
    } catch (error) {
      console.error('Unable to load payment history.', error);
      notify(error.message);
    }
  }

  function formatPaymentMethod(method) {
    var labels = { qpay: 'QPay', card: 'Банкны карт', bnpl: 'StorePay / PocketZero', wire: 'Дансаар шилжүүлэх' };
    return labels[method] || 'Тодорхойгүй';
  }

  function formatOrderDate(value) {
    var date = new Date(String(value || '').replace(' ', 'T') + 'Z');
    return Number.isNaN(date.getTime()) ? String(value || '') : new Intl.DateTimeFormat('mn-MN', {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(date);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  async function loadPublicProfilePage(root) {
    if (!currentUser) return;
    try {
      var response = await apiRequest('/api/profile');
      var profile = response.profile;
      var name = String(profile.fullName || currentUser.fullName || '').trim();
      var statusName = root.querySelector('#public-profile-status-name');
      var statusHelp = root.querySelector('#public-profile-status-help');
      var profileName = root.querySelector('#public-profile-name');
      var role = root.querySelector('#public-profile-role');
      var bio = root.querySelector('#public-profile-bio');
      var saveButton = root.querySelector('#public-profile-save');
      var github = root.querySelector('#public-profile-github');
      var linkedin = root.querySelector('#public-profile-linkedin');
      var portfolio = root.querySelector('#public-profile-portfolio');

      if (statusName) statusName.textContent = 'Таны профайл: ' + (name || 'Unknown');
      document.title = name ? name + ' | EduPulse Public Student Portfolio' : 'EduPulse Public Student Portfolio';
      if (statusHelp) statusHelp.textContent = 'Профайл нэвтрэлтийн бүртгэлтэй холбогдсон.';
      if (profileName) profileName.textContent = name || 'Unknown';
      if (role) {
        role.innerHTML = '<span>' + escapeHtml(profile.title || 'EduPulse суралцагч') + '</span>' +
          '<span class="text-outline">•</span>' +
          '<span class="text-on-surface-variant flex items-center gap-1"><span class="material-symbols-outlined text-xs">location_on</span>Улаанбаатар</span>';
      }
      if (bio) bio.textContent = profile.bio || 'EduPulse платформын сургалтын хөтөлбөрүүдийг идэвхитэй судалж буй суралцагч.';

      function setProfileLink(link, value, label) {
        if (!link) return;
        if (value) {
          link.href = value;
          link.target = '_blank';
          link.textContent = label ? label + ' ' + value.replace(/^https?:\/\//, '') : value.replace(/^https?:\/\//, '');
        } else {
          // Nothing saved yet: send the visitor to settings to add it.
          link.removeAttribute('target');
          link.href = 'p19.html?focus=' + String(label || '').toLowerCase();
          link.textContent = (label || 'Холбоос') + ' холбоос нэмэх';
          link.title = (label || 'Холбоос') + ' холбоосоо тохиргоонд нэмэх';
        }
      }
      setProfileLink(github, profile.github, 'GitHub');
      setProfileLink(linkedin, profile.linkedin, 'LinkedIn');
      setProfileLink(portfolio, profile.portfolio, 'Portfolio');

      if (saveButton) {
        saveButton.removeAttribute('data-ep-auth-required');
        saveButton.innerHTML = '<span class="material-symbols-outlined text-base" aria-hidden="true">edit</span>Профайл засах';
        saveButton.addEventListener('click', function () { go('19', true); });
      }
    } catch (error) {
      console.error('Unable to load the public profile.', error);
    }
  }

  async function loadProfilePage(root) {
    var form = root.querySelector('#profile-form');
    if (!form || !currentUser) return;
    try {
      var response = await apiRequest('/api/profile');
      var profile = response.profile;
      var textInputs = form.querySelectorAll('input[type="text"]');
      var emailInput = form.querySelector('input[type="email"]');
      var phoneInput = form.querySelector('input[type="tel"]');
      var bioInput = form.querySelector('textarea');
      var languageInput = form.querySelector('select');
      var names = String(profile.fullName || '').trim().split(/\s+/);
      var sidebar = root.querySelector('aside');
      var sidebarName = sidebar && sidebar.querySelector('h2');
      var sidebarEmail = sidebar && sidebar.querySelector('p');
      if (sidebarName) sidebarName.textContent = profile.fullName;
      if (sidebarEmail) sidebarEmail.textContent = profile.email;
      var headerName = root.querySelector('.text-xs.font-semibold.text-on-surface');
      if (headerName) headerName.textContent = profile.fullName;
      if (textInputs[0]) textInputs[0].value = names.shift() || '';
      if (textInputs[1]) textInputs[1].value = names.join(' ');
      if (emailInput) {
        emailInput.value = profile.email || '';
        emailInput.readOnly = true;
      }

      if (phoneInput) phoneInput.value = profile.phone || '';
      if (textInputs[2]) textInputs[2].value = profile.title || '';
      if (bioInput) bioInput.value = profile.bio || '';
      if (textInputs[3]) textInputs[3].value = profile.github || '';
      if (textInputs[4]) textInputs[4].value = profile.portfolio || '';
      if (textInputs[5]) textInputs[5].value = profile.linkedin || '';
      if (languageInput) languageInput.value = profile.language || 'mn';

      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        var saveButton = form.querySelector('button[type="submit"]');
        if (saveButton) saveButton.disabled = true;
        try {
          var saved = await apiRequest('/api/profile', {
            method: 'PATCH',
            body: JSON.stringify({
              fullName: [textInputs[0] && textInputs[0].value, textInputs[1] && textInputs[1].value]
                .filter(Boolean).join(' ').trim(),
              phone: phoneInput ? phoneInput.value : '',
              title: textInputs[2] ? textInputs[2].value : '',
              bio: bioInput ? bioInput.value : '',
              github: textInputs[3] ? textInputs[3].value : '',
              portfolio: textInputs[4] ? textInputs[4].value : '',
              linkedin: textInputs[5] ? textInputs[5].value : '',
              language: languageInput ? languageInput.value : 'mn'
            })
          });
          currentUser.fullName = saved.profile.fullName;
          notify('Профайлын мэдээлэл хадгалагдлаа.');
        } catch (error) {
          notify(error.message);
        } finally {
          if (saveButton) saveButton.disabled = false;
        }
      });
    } catch (error) {
      console.error('Unable to load the profile.', error);
      notify(error.message);
    }
  }


  var PATHS = {
    nuur: '01',
    surgaltuud: '03',
    'minii-surgalt': '07',
    'hicheel-uzeh': '22',
    sambar: '12',
    tosluud: '21',
    une: '13',
    'khamt-olon': '25',
    nuutslal: '27',
    'uilchilgeenii-nohtsol': '26',
    daalgavar: '08',
    'amjilt-sertefikat': '29',
    tohirgoo: '19',
    nuhtsul: '26'
  };

  function idFromHash() {
    var match = /^#p(\d{2})$/.exec(location.hash);
    return match && templateFor(match[1]) ? match[1] : null;
  }

  function go(id, push) {
    if (!templateFor(id)) {
      const destination = new URL('p' + id + '.html', location.href);
      if (id === '03' && current?.id === '01') {
        if (selectedCourseQuery) destination.searchParams.set('q', selectedCourseQuery);
        if (selectedCourseCategory) destination.searchParams.set('category', selectedCourseCategory);
      }
      window.location.href = destination.href;
      return;
    }
    if (current && current.id === id && push) window.scrollTo(0, 0);
    if (!current || current.id !== id) mount(id);
    var hash = '#p' + id;
    if (location.hash !== hash) {
      if (push) history.pushState(null, '', hash);
      else history.replaceState(null, '', hash);
    }
  }

  function updateNavigation(id) {
    document.querySelectorAll('[data-ep-nav]').forEach(function (link) {
      if (!link.textContent.trim()) link.textContent = PAGE_NAMES[link.dataset.epNav];
      if (link.getAttribute('data-ep-nav') === id) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
    if (pagePicker) pagePicker.value = id;
  }

  function initPagePicker() {
    if (!pagePicker) return;

    Object.keys(PAGE_NAMES).sort().forEach(function (id) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = PAGE_NAMES[id];
      pagePicker.appendChild(option);
    });

    pagePicker.addEventListener('change', function () {
      if (this.value) go(this.value, true);
    });
  }

  initPagePicker();

  function contextualRoute(target, label) {
    if (!current) return null;
    // Accordion toggles (FAQ questions, <summary>) open in place instead of navigating.
    if (target && target.closest && (target.tagName === 'SUMMARY' ||
        (target.tagName === 'BUTTON' && target.closest('.faq-item')))) return null;
    var flowDestination = flowRoute(target, label);
    if (flowDestination) return flowDestination;
    label = plainLabel(label);
    if (/^нүүр$/i.test(label)) return '01';
    if (/мэдэгдэл|notifications/i.test(label)) return '24';
    if (/^(нэвтрэх|бүртгүүлэх|анкет оруулах|системээс гарах)$/i.test(label)) return '02';
    if (/тусламж|help center|шууд чат эхлүүлэх/i.test(label)) return '23';
    if (/багц.*(авах|сонгох)|гишүүн болох|membership/i.test(label)) return '13';
    if (/^(нийгэмлэг|хэлэлцүүлэг|community)$/i.test(label)) return '16';
    if (/^(үнэ|үнийн багц|үнийн санал|pricing)$/i.test(label)) return '13';
    if (/^(төлбөр|нэхэмжлэх|и-баримт)$/i.test(label)) return '14';
    if (/^(профайл|тохиргоо|хувийн мэдээлэл)$/i.test(label)) return '19';
    if (/нууцлал/i.test(label)) return '27';
    if (/холбоо барих/i.test(label)) return '28';
    if (/үйлчилгээний нөхцөл|^нөхцөл$/i.test(label)) return '26';
    if (/^(даалгавар|даалгаврууд|assignment)$/i.test(label)) return '08';
    if (/сертификат/i.test(label)) return '29';
    if (/^(хичээлүүд|хичээл үзэх|хичээл эхлүүлэх)$/i.test(label)) return '22';
    if (/^(хөтөлбөрүүд|сургалтууд|сургалтын каталог)$/i.test(label)) return '03';
    if (/^(түншүүд|бидний тухай|хамт олон)$/i.test(label)) return '25';
    if (/менторшип/i.test(label)) return '20';
    if (current.id === '07' && /бүгдийг харах/i.test(label)) return '03';
    if (current.id === '01' && /(ангилал|сургалт|хичээл хайх)/i.test(label)) return '03';
    if (/(сургалтууд руу буцах|сургалтын каталог)/i.test(label)) return '03';
    if (current.id === '03' && (
      target.closest('article, [data-course-card], .course-card') ||
      /(дэлгэрэнгүй|course details)/i.test(label)
    )) return '04';
    if (current.id === '04' && /(сагс|элсэх|бүртгүүлэх|худалдан авах|enroll|checkout)/i.test(label)) return '10';
    if (current.id === '10' && /(төлөх|захиалах|баталгаажуулах|pay|place order)/i.test(label)) return '11';
    if (current.id === '11' && /(classroom player|суралцаж эхлэх)/i.test(label)) return '22';
    if (current.id === '11' && /(dashboard|суралцах самбар)/i.test(label)) return '07';
    if (current.id === '11' && /(хичээл|сургалтаа эхлүүлэх|үргэлжлүүлэх|эхлэх)/i.test(label)) return '07';
    if (current.id === '07' && /(хичээл|үргэлжлүүлэн суралцах|сургалтаа үргэлжлүүлэх|continue learning)/i.test(label)) return '22';
    if ((current.id === '05' || current.id === '22') && /(сорил|quiz)/i.test(label)) return '18';
    if ((current.id === '05' || current.id === '22') && /(даалгавар|илгээх|assignment)/i.test(label)) return '08';
    if (current.id === '18' && /(суралцах самбар|dashboard)/i.test(label)) return '07';
    if (current.id === '17' && /(шинэ сургалт нэмэх|сургалт үүсгэх)/i.test(label)) return '15';
    if (current.id === '20' && /(дэлгэрэнгүй|сургалт үзэх)/i.test(label)) return '04';
    return null;
  }

  var toastTimer = null;
  function notify(message) {
    var toast = document.getElementById('ep-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    if (toastTimer) epRealClearTimeout(toastTimer);
    toastTimer = epRealSetTimeout.call(window, function () {
      toast.classList.remove('is-visible');
    }, 2600);
  }

  function buttonLabel(button) {
    var explicit = button.getAttribute('aria-label') || button.getAttribute('title');
    if (explicit) return explicit.replace(/\s+/g, ' ').trim();
    var clone = button.cloneNode(true);
    clone.querySelectorAll('.material-symbols-outlined, svg').forEach(function (icon) { icon.remove(); });
    var textSpan = clone.querySelector('.text-sm');
    if (textSpan) return (textSpan.textContent || '').replace(/\s+/g, ' ').trim();
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function setPressed(button, pressed) {
    button.setAttribute('aria-pressed', String(pressed));
    button.classList.toggle('bg-primary', pressed);
    button.classList.toggle('text-on-primary', pressed);
    button.classList.toggle('is-active', pressed);
  }

  function getCatalogCards(root) {
    return Array.from(root.querySelectorAll('[data-course-slug]'));
  }

  function setCatalogPriceFilter(root, value) {
    root.querySelectorAll('#filter-sidebar [data-price-filter]').forEach(function (button) {
      var selected = button.getAttribute('data-price-filter') === value;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('bg-surface-container-high', selected);
      button.classList.toggle('text-primary', selected);
      button.classList.toggle('bg-surface-container-low', !selected);
      button.classList.toggle('text-on-surface-variant', !selected);
    });
  }

  function applyCatalogFilters(query, requestedPage = 1) {
    if (!current || current.id !== '03') return;
    var root = current.root;
    var categories = Array.from(root.querySelectorAll('input[name="course-category"]:checked')).map(function (input) { return input.value; });
    var levels = Array.from(root.querySelectorAll('input[name="course-level"]:checked')).map(function (input) { return input.value; });
    var formats = Array.from(root.querySelectorAll('input[name="course-format"]:checked')).map(function (input) { return input.value; });
    var duration = root.querySelector('input[name="duration"]:checked');
    var minimumRating = root.querySelector('input[name="rating_filter"]:checked');
    var priceFilter = root.querySelector('#filter-sidebar [data-price-filter][aria-pressed="true"]');
    const matchesFilter = [];
    var normalizedQuery = (query || '').trim().toLowerCase();

    getCatalogCards(root).forEach(function (card) {
      if (!card.hasAttribute('data-ep-original-hidden')) {
        card.setAttribute('data-ep-original-hidden', String(card.classList.contains('hidden')));
      }
      var categoriesOnCard = (card.dataset.courseCategories || '').split(/\s+/);
      var levelsOnCard = (card.dataset.courseLevels || '').split(/\s+/);
      var formatsOnCard = (card.dataset.courseFormats || '').split(/\s+/);
      var hours = Number(card.dataset.courseDuration);
      var rating = Number(card.dataset.courseRating);
      var cardPrice = card.dataset.coursePrice;
      var matchesDuration = !duration ||
        (duration.value === 'short' && hours <= 2) ||
        (duration.value === 'standard' && hours >= 3 && hours <= 6) ||
        (duration.value === 'long' && hours >= 10);
      var matchesPrice = !priceFilter || priceFilter.dataset.priceFilter === 'all' ||
        (priceFilter.dataset.priceFilter === 'free' && cardPrice === 'free') ||
        (priceFilter.dataset.priceFilter === 'discounted' && cardPrice === 'discounted') ||
        (priceFilter.dataset.priceFilter === 'paid' && cardPrice !== 'free');
      var matches = (!categories.length || categories.some(function (value) { return categoriesOnCard.includes(value); })) &&
        (!levels.length || levels.some(function (value) { return levelsOnCard.includes(value); })) &&
        matchesDuration &&
        (!formats.length || formats.some(function (value) { return formatsOnCard.includes(value); })) &&
        (!minimumRating || rating >= Number(minimumRating.value)) &&
        matchesPrice &&
        (!normalizedQuery || card.textContent.toLowerCase().includes(normalizedQuery));
      var originallyHidden = card.getAttribute('data-ep-original-hidden') === 'true';
      card.classList.add('hidden');
      if (!originallyHidden && matches) matchesFilter.push(card);
    });

    var visibleRange = root.querySelector('#catalog-visible-range');
    const pages = Math.max(1, Math.ceil(matchesFilter.length / 9));
    const page = Math.min(pages, Math.max(1, requestedPage));
    const start = (page - 1) * 9;
    matchesFilter.slice(start, start + 9).forEach(card => card.classList.remove('hidden'));
    if (visibleRange) visibleRange.textContent = matchesFilter.length ? (start + 1) + ' - ' + Math.min(start + 9, matchesFilter.length) : '0';
    renderCatalogChips(root, (query || '').trim());
    const nav = root.querySelector('#catalog-pagination');
    if (!nav) return;
    function pageButton(n, label, icon) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.studyControl = '';
      btn.className = 'w-9 h-9 flex items-center justify-center rounded-lg font-label-md text-label-md ' +
        (n === page && !icon ? 'bg-primary-container text-on-primary font-bold shadow-sm' : 'text-on-surface hover:bg-surface-container transition-colors');
      btn.setAttribute('aria-label', label);
      if (!icon && n === page) btn.setAttribute('aria-current', 'page');
      if (icon) {
        const span = document.createElement('span');
        span.className = 'material-symbols-outlined text-[18px]';
        span.textContent = icon;
        btn.append(span);
      } else btn.textContent = String(n);
      btn.disabled = n < 1 || n > pages;
      btn.addEventListener('click', () => applyCatalogFilters(query, n));
      return btn;
    }
    nav.replaceChildren(pageButton(page - 1, 'Өмнөх хуудас', 'chevron_left'),
      ...Array.from({length: pages}, (_, i) => pageButton(i + 1, (i + 1) + '-р хуудас')),
      pageButton(page + 1, 'Дараагийн хуудас', 'chevron_right'));
  }

  function filterVisibleItems(query) {
    if (!current) return;
    if (current.id === '03') {
      applyCatalogFilters(query);
      return;
    }
    var root = current.root;
    var items = [];
    if (current.id === '03') {
      var detailButtons = Array.from(root.querySelectorAll('button')).filter(function (button) {
        return /дэлгэрэнгүй/i.test(buttonLabel(button));
      });
      items = detailButtons.map(function (button) {
        return button.closest('.group') || button.closest('article') || button.parentElement;
      });
    } else if (current.id === '21') {
      items = Array.from(root.querySelectorAll('.project-card'));
    } else if (current.id === '23') {
      items = Array.from(root.querySelectorAll('.faq-item'));
    } else if (current.id === '24') {
      items = Array.from(root.querySelectorAll('#notificationList > *'));
    }

    items = Array.from(new Set(items.filter(Boolean)));
    if (!items.length) return;
    items.forEach(function (item) {
      if (!item.hasAttribute('data-ep-original-hidden')) {
        item.setAttribute('data-ep-original-hidden', String(item.classList.contains('hidden')));
      }
      var originallyHidden = item.getAttribute('data-ep-original-hidden') === 'true';
      item.classList.toggle('hidden', originallyHidden || (!!query && !item.textContent.toLowerCase().includes(query)));
    });
  }

  function applyCheckedFilters() {
    if (!current) return;
    var root = current.root;
    if (current.id === '03') {
      var searchInput = root.querySelector('input[placeholder*="Хичээлийн нэр"]');
      applyCatalogFilters(searchInput ? searchInput.value : '');
      notify('Сонгосон шүүлтүүрээр үр дүнг шинэчиллээ.');
      return;
    }
    var items = [];
    var choices = [];
    var checked = Array.from(root.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked'));
    checked.forEach(function (input) {
      var label = input.closest('label');
      if (!label && input.id) label = root.querySelector('label[for="' + CSS.escape(input.id) + '"]');
      if (label) choices.push(label.textContent.replace(/\b\d+\b/g, '').trim().toLowerCase());
    });

    if (current.id === '03') {
      var detailButtons = Array.from(root.querySelectorAll('button')).filter(function (button) {
        return /дэлгэрэнгүй/i.test(buttonLabel(button));
      });
      items = detailButtons.map(function (button) {
        return button.closest('.group') || button.closest('article');
      });
    }

    items = Array.from(new Set(items.filter(Boolean)));
    if (!items.length) return;
    items.forEach(function (item) {
      if (!item.hasAttribute('data-ep-original-hidden')) {
        item.setAttribute('data-ep-original-hidden', String(item.classList.contains('hidden')));
      }
      var originalHidden = item.getAttribute('data-ep-original-hidden') === 'true';
      var itemText = item.textContent.toLowerCase();
      var matches = !choices.length || choices.some(function (choice) { return !choice || itemText.includes(choice); });
      item.classList.toggle('hidden', originalHidden || !matches);
    });
    notify('Сонгосон шүүлтүүрээр үр дүнг шинэчиллээ.');
  }

  function handleSearchInput(input) {
    var query = input.value.trim().toLowerCase();
    filterVisibleItems(query);
  }

  function activateSettingsTab(root, button) {
    var section = button.getAttribute('data-settings-section');
    var label = buttonLabel(button);
    var sectionMap = {
      profile: ['Хувийн мэдээлэл', 'Платформ дээр харагдах профайл болон сертификат дээр бичигдэх албан ёсны нэр'],
      security: ['Аюулгүй байдал & Нууц үг', 'Нууц үг, нэвтрэх сесс болон аюулгүй байдлын сонголтууд'],
      payments: ['Төлбөрийн хэрэгсэл & Түүх', 'Төлбөрийн хэлбэр, нэхэмжлэх болон захиалгын түүх'],
      notifications: ['Мэдэгдлийн тохиргоо', 'Мэдэгдэл авах сувгууд болон давтамжийг удирдана'],
      learning: ['Суралцах зорилго & Сонголт', 'Өдөр тутмын зорилго, сургалтын чиглэл болон хөтөлбөрийн сонголтууд'],
      links: ['Холбогдсон хаягууд', 'GitHub, Portfolio болон LinkedIn холболтууд']
    };
    var settingsColumn = root.querySelector('section[class*="lg:col-span-8"], section[class*="lg:col-span"]');
    if (!settingsColumn) return;
    var profilePanel = settingsColumn.querySelector('[data-settings-panel="profile"]');
    var dynamicPanel = settingsColumn.querySelector('[data-settings-dynamic-panel]');
    if (section === 'profile') {
      if (profilePanel) profilePanel.classList.remove('hidden');
      if (dynamicPanel) dynamicPanel.classList.add('hidden');
    } else {
      if (profilePanel) profilePanel.classList.add('hidden');
      if (!dynamicPanel) {
        dynamicPanel = document.createElement('div');
        dynamicPanel.setAttribute('data-settings-dynamic-panel', '');
        dynamicPanel.className = 'bg-surface-container-low border border-outline-variant/40 rounded-xl p-6 sm:p-8 shadow-sm';
        settingsColumn.appendChild(dynamicPanel);
      }
      dynamicPanel.classList.remove('hidden');
      var copy = sectionMap[section] || [label, 'Тохиргооны хэсэг'];
      dynamicPanel.innerHTML = '<div class="pb-6 border-b border-outline-variant/20">' +
        '<h2 class="text-xl sm:text-2xl font-headline-sm font-bold text-primary">' + escapeHtml(copy[0]) + '</h2>' +
        '<p class="text-outline text-sm mt-1">' + escapeHtml(copy[1]) + '</p>' +
        '</div>';
      if (section === 'security') {
        dynamicPanel.innerHTML += '<div class="mt-6 grid gap-4">' +
          '<div class="rounded-lg border border-outline-variant/20 p-5 bg-surface-container/60">' +
          '<p class="text-sm font-semibold text-on-surface">Нууц үг шинэчлэх</p>' +
          '<p class="mt-1 text-sm text-on-surface-variant">Нэвтрэлтийн нууц үгээ өөрийн бүртгэлтэй имэйлээр сэргээнэ.</p>' +
          '<a class="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-surface-container-lowest" href="p30.html"><span class="material-symbols-outlined text-[18px]">lock_reset</span>Нууц үг сэргээх</a>' +
          '</div>' +
          '<button type="button" data-settings-action="logout" class="rounded-lg border border-red-500/30 px-4 py-3 text-sm font-semibold text-red-600 text-left">Бүх төхөөрөмжөөс гарах</button>' +
          '</div>';
      } else if (section === 'payments') {
        dynamicPanel.innerHTML += '<div class="mt-6" data-settings-orders><p class="text-sm text-on-surface-variant">Захиалгын түүх уншиж байна...</p></div>' +
          '<div class="mt-5"><button type="button" data-settings-action="add-card" class="rounded-lg border border-primary/30 px-4 py-2.5 text-sm font-semibold text-primary">Карт холбох</button></div>';
        apiRequest('/api/me/orders').then(function (result) {
          var host = dynamicPanel.querySelector('[data-settings-orders]');
          if (!host) return;
          if (!result.orders || !result.orders.length) {
            host.innerHTML = '<div class="rounded-lg border border-outline-variant/20 p-5 text-sm text-on-surface-variant bg-surface-container/60">Захиалгын түүх хоосон байна.</div>';
            return;
          }
          host.innerHTML = result.orders.map(function (order) {
            return '<div class="mb-3 rounded-lg border border-outline-variant/20 p-4 bg-surface-container/60">' +
              '<p class="font-semibold text-on-surface">Захиалга #' + order.id + '</p>' +
              '<p class="mt-1 text-sm text-on-surface-variant">' + escapeHtml(order.courses || '') + '</p>' +
              '<p class="mt-2 text-sm text-primary">' + Number(order.total).toLocaleString() + '₮ · ' + escapeHtml(order.status) + '</p>' +
              '</div>';
          }).join('');
        }).catch(function (error) {
          var host = dynamicPanel.querySelector('[data-settings-orders]');
          if (host) host.innerHTML = '<p class="text-sm text-red-600">' + escapeHtml(error.message) + '</p>';
        });
      } else if (section === 'notifications') {
        dynamicPanel.innerHTML += '<div class="mt-6 grid gap-3">' +
          '<label class="flex items-center justify-between rounded-lg border border-outline-variant/20 p-4"><span><b class="text-sm text-on-surface">Сургалтын мэдэгдэл</b><small class="block mt-1 text-on-surface-variant">Даалгавар, хичээлийн шинэчлэл</small></span><input type="checkbox" data-setting-key="course" checked></label>' +
          '<label class="flex items-center justify-between rounded-lg border border-outline-variant/20 p-4"><span><b class="text-sm text-on-surface">Захиалга & төлбөр</b><small class="block mt-1 text-on-surface-variant">Захиалга, төлбөрийн төлөв</small></span><input type="checkbox" data-setting-key="payment" checked></label>' +
          '<button type="button" data-settings-action="save-notifications" class="mt-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-surface-container-lowest">Хадгалах</button>' +
          '</div>';
      } else if (section === 'learning') {
        dynamicPanel.innerHTML += '<div class="mt-6 grid gap-4">' +
          '<label class="grid gap-2 text-sm font-semibold text-on-surface">Өдрийн сургалтын зорилго<input id="learning-daily" class="rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-4 py-3" type="number" min="15" max="480" value="60"></label>' +
          '<label class="grid gap-2 text-sm font-semibold text-on-surface">Сургалтын чиглэл<select id="learning-focus" class="rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-4 py-3"><option value="development">Хөгжүүлэлт</option><option value="design">Дизайн</option><option value="data">Өгөгдлийн шинжилгээ</option><option value="business">Бизнес</option></select></label>' +
          '<button type="button" data-settings-action="save-learning" class="rounded-lg bg-primary px-5 py-3 text-sm font-bold text-surface-container-lowest">Хадгалах</button>' +
          '</div>';
      } else if (section === 'links') {
        dynamicPanel.innerHTML += '<div class="mt-6 grid gap-3">' +
          '<a class="rounded-lg border border-outline-variant/20 p-4 text-on-surface" href="#profile-form" data-settings-action="edit-profile">GitHub, Portfolio, LinkedIn холбоосыг Хувийн мэдээлэл хэсэгт засах</a>' +
          '</div>';
      }
    }
    root.querySelectorAll('nav button[data-settings-section]').forEach(function (tab) {
      var active = tab === button;
      tab.classList.toggle('bg-primary', active);
      tab.classList.toggle('text-surface-container-lowest', active);
      tab.classList.toggle('text-on-surface-variant', !active);
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
    });
  }

  function fallbackButton(button) {
    if (!current || button.disabled || button.getAttribute('type') === 'submit') return;
    var label = buttonLabel(button);
    var lower = label.toLowerCase();
    var pageId = current.id;

    if (/мэдэгдэл|notifications/i.test(label)) {
      go('24', true);
      return;
    }

    if (/^(хайх|search)$/i.test(label)) {
      var search = button.parentElement && button.parentElement.querySelector('input[type="search"], input[type="text"]');
      if (search) {
        handleSearchInput(search);
        search.focus();
        notify(search.value ? 'Хайлтын үр дүн шинэчлэгдлээ.' : 'Хайх үгээ оруулна уу.');
      }
      return;
    }

    if (pageId === '03') {
      if (/^бүгд$/i.test(label)) {
        selectedCourseCategory = '';
        selectedCourseQuery = '';
        current.root.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach(function (input) { input.checked = false; });
        current.root.querySelectorAll('input[type="text"], input[type="search"]').forEach(function (input) { input.value = ''; });
        setCatalogPriceFilter(current.root, 'all');
        filterVisibleItems('');
        notify('Бүх сургалтыг харуулж байна.');
        return;
      }
      if (/^(үнэгүй|хөнгөлөлттэй|төлбөртэй)$/i.test(label)) {
        setCatalogPriceFilter(current.root, button.getAttribute('data-price-filter'));
        var catalogSearch = current.root.querySelector('input[placeholder*="Хичээлийн нэр"]');
        applyCatalogFilters(catalogSearch ? catalogSearch.value : '');
        notify(label + ' сургалтуудыг шүүж байна.');
        return;
      }
      if (/дэлгэрэнгүй/i.test(label)) {
        go('04', true);
        return;
      }
      if (/бүгдийг арилгах|хайлтыг арилгах|цэвэрлэх|refresh/i.test(label)) {
        selectedCourseCategory = '';
        selectedCourseQuery = '';
        current.root.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach(function (input) { input.checked = false; });
        current.root.querySelectorAll('input[type="text"], input[type="search"]').forEach(function (input) { input.value = ''; });
        setCatalogPriceFilter(current.root, 'all');
        filterVisibleItems('');
        notify('Сургалтын хайлт, шүүлтүүрийг цэвэрлэлээ.');
        return;
      }
      if (/шүүлтүүр/i.test(label)) {
        var sidebar = current.root.querySelector('#filter-sidebar');
        if (sidebar) {
          sidebar.classList.toggle('hidden');
          notify(sidebar.classList.contains('hidden') ? 'Шүүлтүүрийг хаалаа.' : 'Шүүлтүүр нээгдлээ.');
          return;
        }
      }
    }

    if (pageId === '10') {
      if (/сагсыг цэвэрлэх/i.test(label)) {
        var cart = current.root.querySelector('#cart-items-container');
        if (cart) cart.innerHTML = '<p class="ep-empty-state">Таны сагс хоосон байна. Сургалт сонгож нэмнэ үү.</p>';
        notify('Сагсыг цэвэрлэлээ.');
        return;
      }
      if (/delete|устгах/i.test(lower)) {
        var cart = current.root.querySelector('#cart-items-container');
        var item = button.closest('[id^="item-course-"]');
        if (!item && cart) {
          item = button;
          while (item.parentElement && item.parentElement !== cart) item = item.parentElement;
        }
        if (item && item !== cart && item.parentElement) item.remove();
        notify('Сургалтыг сагснаас хаслаа.');
        return;
      }
      if (/ашиглах|купон/i.test(lower)) {
        var coupon = current.root.querySelector('input[placeholder*="Купон"], input[name*="coupon" i]');
        if (!coupon || !coupon.value.trim()) {
          notify('Купон кодоо эхлээд оруулна уу.');
        } else {
          button.disabled = true;
          button.setAttribute('aria-pressed', 'true');
          notify('Купон кодыг шалгаж, хөнгөлөлтийг тооцлоо.');
        }
        return;
      }
    }


    if (pageId === '19') {
      if (/системээс гарах|logout/i.test(lower)) {
        go('02', true);
        return;
      }
      if (/хадгалах|өөрчлөлтийг хадгалах/i.test(lower)) {
        return null;
      }
      if (/хувийн мэдээлэл|аюулгүй байдал|төлбөрийн хэрэгсэл|мэдэгдлийн тохиргоо|суралцах зорилго|холбогдсон хаягууд/i.test(lower)) {
        activateSettingsTab(current.root, button);
        return;
      }
      if (/хар горим|цагаан/i.test(lower)) {
        var darkMode = /хар горим/i.test(lower);
        applyTheme(darkMode, true);
        notify(darkMode ? 'Хар горимыг идэвхжүүллээ.' : 'Цагаан горимыг идэвхжүүллээ.');
        return;
      }
    }

    if (pageId === '09' && button.getAttribute('data-ep-auth-required') === 'profile-save') {
      notify('Нэвтрэлтийн төлөв Unknown тул профайл хадгалах боломжгүй. Эхлээд нэвтэрч профайл үүсгэнэ үү.');
      return;
    }

    if (pageId === '20' && /захиалах|цаг захиалах|18:00|19:00|20:00|21:00/i.test(lower)) {
      button.setAttribute('aria-pressed', 'true');
      button.classList.add('is-active');
      notify('Уулзалтын цаг сонгогдлоо. Захиалгаа баталгаажуулна уу.');
      return;
    }

    if (pageId === '07' && /даалгаврын хуваарь/i.test(lower)) {
      go('12', true);
      return;
    }


    if (/bookmark|favorite|хүслийн жагсаалт|хадгалах/i.test(lower)) {
      var pressed = button.getAttribute('aria-pressed') !== 'true';
      setPressed(button, pressed);
      notify(pressed ? 'Хадгалсан жагсаалтад нэмлээ.' : 'Хадгалсан жагсаалтаас хаслаа.');
      return;
    }

    if (/upload|зураг солих/i.test(lower) || (pageId === '15' && /^солих$/i.test(label))) {
      var fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = pageId === '19' ? 'image/*' : '*/*';
      fileInput.hidden = true;
      fileInput.addEventListener('change', function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        var image = button.closest('section, article, .group')?.querySelector('img') ||
          (pageId === '19' && current.root.querySelector('img[alt*="Profile"], img[alt*="профайл"]'));
        if (image && file.type.indexOf('image/') === 0) {
          if (image.dataset.epObjectUrl) URL.revokeObjectURL(image.dataset.epObjectUrl);
          image.dataset.epObjectUrl = URL.createObjectURL(file);
          image.src = image.dataset.epObjectUrl;
        }
        notify(file.name + ' файлыг сонголоо.');
        fileInput.remove();
      });
      current.root.appendChild(fileInput);
      fileInput.click();
      return;
    }

    if (/edit|засах/i.test(lower)) {
      var editable = button.closest('article, li, .group') || button.parentElement;
      if (editable) {
        editable.contentEditable = editable.contentEditable === 'true' ? 'false' : 'true';
        editable.focus();
        notify(editable.contentEditable === 'true' ? 'Талбарыг засах горим нээгдлээ.' : 'Засварыг дуусгалаа.');
      }
      return;
    }

    if (/delete|устгах/i.test(lower)) {
      if (pageId === '19') {
        var profileImage = button.closest('section, article, .group')?.querySelector('img') ||
          current.root.querySelector('img[alt*="Profile"], img[alt*="профайл"]');
        if (profileImage) {
          profileImage.removeAttribute('src');
          notify('Профайл зургийг арилгалаа.');
          return;
        }
      }
      var removable = button.closest('[data-ep-removable], article, li, .group');
      if (!removable) {
        removable = button.parentElement && button.parentElement.parentElement;
      }
      if (removable && removable !== current.root && removable.contains(button)) {
        removable.remove();
        notify('Сонгосон зүйлийг устгалаа.');
      } else {
        notify('Устгах зүйл олдсонгүй.');
      }
      return;
    }

    if (/share|хуваалцах/i.test(lower)) {
      var linkToShare = location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(linkToShare).then(function () {
          notify('Хуваалцах холбоосыг хууллаа.');
        }).catch(function () {
          notify('Холбоос: ' + linkToShare);
        });
      } else {
        notify('Холбоос: ' + linkToShare);
      }
      return;
    }

    if (/play_arrow|play_circle|pause|тоглуулах/i.test(lower)) {
      var playing = button.getAttribute('aria-pressed') !== 'true';
      setPressed(button, playing);
      notify(playing ? 'Хичээлийг тоглуулж байна.' : 'Хичээлийг түр зогсоолоо.');
      return;
    }

    if (/copy|хуулах/i.test(lower)) {
      notify('Хуулах зүйл бэлэн боллоо.');
      return;
    }

    if (/download|татах|pdf|csv/i.test(lower)) {
      notify('Татаж авах хүсэлтийг боловсрууллаа.');
      return;
    }

    if (/^(бүгд|шинэ|шилдэг|хариулаагүй|үнэгүй|хөнгөлөлттэй|төлбөртэй)$/i.test(label)) {
      var group = button.parentElement;
      if (group) {
        group.querySelectorAll('button').forEach(function (tab) {
          setPressed(tab, tab === button);
        });
      }
      notify(label + ' сонголтыг харуулж байна.');
      return;
    }

    if (/^(өмнөх|дараах|дараагийн|өмнөх асуулт|дараагийн асуулт|chevron_left|chevron_right|1|2|3|12)$/i.test(label)) {
      var active = button.parentElement && button.parentElement.querySelector('.is-active, [aria-current="page"]');
      button.parentElement && button.parentElement.querySelectorAll('button').forEach(function (tab) {
        tab.classList.remove('is-active');
        tab.removeAttribute('aria-current');
      });
      button.classList.add('is-active');
      button.setAttribute('aria-current', 'page');
      notify(active ? 'Хуудас шинэчлэгдлээ.' : 'Сонголт шинэчлэгдлээ.');
      return;
    }

    if (/expand|unfold|дэлгэх|нээх|chevron/i.test(lower)) {
      var content = button.nextElementSibling;
      if (content) content.classList.toggle('hidden');
      var expanded = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(expanded));
      notify(expanded ? 'Дэлгэрэнгүй мэдээллийг нээлээ.' : 'Мэдээллийг хураалаа.');
      return;
    }

    var destination = contextualRoute(button, label);
    if (destination) {
      go(destination, true);
      return;
    }
    if (current && current.id === '19' && button.type === 'submit') {
      return;
    }
    notify(label ? label + ' үйлдлийг хийлээ.' : 'Үйлдэл амжилттай.');
  }

  /* ---------------------------------------------------------------------
     5. Boot
     --------------------------------------------------------------------- */
  function afterLogin() {
    const returnTo = new URLSearchParams(location.search).get('returnTo');
    if (returnTo) {
      try {
        const destination = new URL(returnTo, location.href);
        const match = /\/p(\d{2})\.html$/.exec(destination.pathname);
        if (match && PAGE_NAMES[match[1]] && match[1] !== '02' &&
            destination.origin === location.origin && new URL('.', destination).href === new URL('.', location.href).href) {
          location.replace(destination.href);
          return;
        }
      } catch {}
    }
    go('07', true);
  }

  function boot() {
    applyTheme(epDarkMode, false);
    buildAccountMenu();
    syncCartBadge();
    var accountButton = document.getElementById('ep-account-btn');
    if (accountButton) {
      accountButton.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleAccountMenu();
      });
    }
    var loginLink = document.querySelector('#ep-site-header .ep-login');
    if (loginLink) {
      loginLink.addEventListener('click', function (event) {
        if (!currentUser) return;
        event.preventDefault();
        signOutCurrentUser().catch(function (error) {
          console.error('Unable to sign out.', error);
          notify(error.message);
        });
      });
    }
    document.addEventListener('click', function (e) {
      if (accountMenu && !accountMenu.hidden &&
          !e.target.closest('#ep-account-menu, #ep-account-btn, header img[alt="Profile"]')) {
        closeAccountMenu();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAccountMenu();
    });
    window.addEventListener('storage', syncCartBadge);
    document.getElementById('ep-theme-toggle').addEventListener('click', function () {
      applyTheme(!epDarkMode, true);
    });
    syncAuthHeader().then(function (user) {
      if (!current) return;
      if (!user && ['07', '08', '09', '11', '12', '14', '15', '17', '19', '24'].includes(current.id)) {
        notify('Энэ хуудсыг үзэхийн тулд эхлээд нэвтэрнэ үү.');
        location.replace('p02.html?returnTo=' + encodeURIComponent(location.pathname + location.search));
        return;
      }
      if (!user) return;
      if (current.id === '15' || current.id === '17') {
        const id = current.id;
        const main = current.root.querySelector('main') || current.root;
        import('./pages/teaching.js').then(module => module.renderTeachingPage(id, main, {
          apiRequest, formatCartPrice, downloadCsv, notify
        })).catch(error => { notify(error.message); console.error(error); });
      }
      if (current.id === '02') {
        afterLogin();
        return;
      }
      if (current.id === '07' || current.id === '12') {
        const greeting = current.root.querySelector('#dashboard-greeting');
        if (greeting) greeting.textContent = 'Тавтай морил, ' + user.fullName + '!';
        loadLearningPage(current.id, current.root);
      }
      if (current.id === '10') refreshServerCart(current.root);
      if (current.id === '09') loadPublicProfilePage(current.root);
      if (current.id === '19') loadProfilePage(current.root);
      if (current.id === '11') renderPendingOrderPage(current.root);
      if (current.id === '14') loadPaymentHistoryPage(current.root);
    });

    app.addEventListener('click', async function (e) {
      const card = e.target.closest('[data-course-slug]');
      if (card && !e.target.closest('a, [data-cart-add], input, select')) {
        const control = e.target.closest('button');
        if (!control || /дэлгэрэнгүй/i.test(control.textContent)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          location.href = 'p04.html?course=' + encodeURIComponent(card.dataset.courseSlug);
          return;
        }
      }

      var detailButton = e.target.closest ? e.target.closest('[data-cart-detail]') : null;
      if (detailButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (detailButton.getAttribute('data-ep-added') === 'true') {
          go('10', true);
          return;
        }
        var detailItem = cartItemFromDetail(current.root);
        if (!detailItem) {
          notify('Сургалтын мэдээллийг уншиж чадсангүй.');
          return;
        }
        var detailCart = readCart();
        var alreadyThere = detailCart.some(function (saved) { return saved.id === detailItem.id; });
        if (!alreadyThere) {
          detailCart.push(detailItem);
          if (!writeCart(detailCart)) return;
        }
        if (detailButton.getAttribute('data-cart-detail') === 'now') {
          try { await cartSyncQueue; } catch { return; }
          go('10', true);
        } else {
          markAdded(detailButton);
          updateCartCount(current.root, readCart().length);
          notify(alreadyThere ? 'Энэ сургалт сагсанд аль хэдийн байна.' : 'Сургалтыг сагсанд нэмлээ.');
        }
        return;
      }

      var featureButton = e.target.closest ? e.target.closest('[data-feature-route]') : null;
      if (featureButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        go(featureButton.getAttribute('data-feature-route'), true);
        return;
      }


      var addButton = e.target.closest ? e.target.closest('[data-cart-add]') : null;
      if (addButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (addButton.getAttribute('data-ep-added') === 'true') {
          go('10', true);
          return;
        }
        var item = cartItemFromButton(addButton);
        if (!item) {
          notify('Сургалтын мэдээллийг уншиж чадсангүй.');
          return;
        }
        var items = readCart();
        if (items.some(function (savedItem) { return savedItem.id === item.id; })) {
          notify('Энэ сургалт сагсанд аль хэдийн байна.');
          return;
        }
        items.push(item);
        if (writeCart(items)) {
          updateCartCount(current && current.root, items.length);
          markAdded(addButton);
          notify('Сургалтыг сагсанд нэмлээ.');
        }
        return;
      }

      var removeButton = e.target.closest ? e.target.closest('[data-cart-remove]') : null;
      if (removeButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var itemId = removeButton.getAttribute('data-cart-remove');
        var remainingItems = readCart().filter(function (item) { return item.id !== itemId; });
        if (writeCart(remainingItems)) {
          renderCartPage(current.root);
          notify('Сургалтыг сагснаас хаслаа.');
        }
        return;
      }

      var clearButton = e.target.closest ? e.target.closest('[data-cart-clear]') : null;
      if (clearButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (writeCart([])) {
          renderCartPage(current.root);
          notify('Сагсыг цэвэрлэлээ.');
        }
        return;
      }

      var checkoutButton = e.target.closest ? e.target.closest('[data-cart-checkout]') : null;
      if (checkoutButton && !readCart().length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        notify('Төлбөр төлөхөөс өмнө сургалт сагсандаа нэмнэ үү.');
        return;
      }
      if (checkoutButton) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!currentUser) {
          notify('Захиалгаа баталгаажуулж, сургалтын эрхээ нээхийн тулд эхлээд нэвтэрнэ үү.');
          location.href = 'p02.html?returnTo=' + encodeURIComponent(location.pathname + location.search);
          return;
        }
        checkoutButton.disabled = true;
        try {
          await cartSyncQueue;
          var selectedMethod = current.root.querySelector('input[name="payment_method"]:checked');
          var order = await apiRequest('/api/orders', {
            method: 'POST',
            body: JSON.stringify({ paymentMethod: selectedMethod ? selectedMethod.value : 'qpay' })
          });
          window.sessionStorage.setItem('ep-last-order', JSON.stringify({ orderId: order.orderId }));
          if (order.status === 'paid') writeCart([]);
          notify(order.status === 'paid' ? 'Төлбөр амжилттай. Сургалтын эрх идэвхжлээ.' : 'Захиалга хадгалагдлаа. Төлбөр баталгаажихыг хүлээнэ үү.');
          go('11', true);
        } catch (error) {
          notify(error.message);
        } finally {
          checkoutButton.disabled = false;
        }
        return;
      }
    }, true);

    app.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.target.closest('[data-study-control], [data-course-link], [data-contact-plan]')) return;
      var avatar = e.target.closest ? e.target.closest('header img[alt="Profile"]') : null;
      if (avatar) {
        e.preventDefault();
        toggleAccountMenu();
        return;
      }

      if (current && (current.id === '01' || current.id === '03') &&
          !e.target.closest('button, a, input, select, textarea, label')) {
        var courseCard = e.target.closest('.group');
        if (isCourseCard(courseCard)) {
          go('04', true);
          return;
        }
      }

      var target = e.target.closest ? e.target.closest('a, button') : null;
      if (!target) return;
      if (target.hasAttribute('data-settings-action')) {
        e.preventDefault();
        return;
      }


      var termsLink = target.closest('a[data-terms-nav]');
      if (termsLink && current && (current.id === '26' || current.id === '27')) {
        e.preventDefault();
        current.root.querySelectorAll('[data-terms-nav]').forEach(function (link) {
          link.classList.toggle('is-active', link === termsLink);
          if (link === termsLink) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
        var termsSection = current.root.querySelector(termsLink.getAttribute('href'));
        if (termsSection) termsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }

      if (target.hasAttribute('data-cart-menu')) {
        e.preventDefault();
        go('10', true);
        return;
      }


      var path = target.getAttribute('data-path');
      if (path && PATHS[path]) {
        e.preventDefault();
        go(PATHS[path], true);
        return;
      }

      var href = target.getAttribute('href');
      var pageLink = href && /^#p(\d{2})$/.exec(href);
      if (pageLink && PAGE_NAMES[pageLink[1]]) {
        e.preventDefault();
        go(pageLink[1], true);
        return;
      }

      var destination = contextualRoute(target, routeLabel(target));
      if (destination) {
        e.preventDefault();
        go(destination, true);
      } else if (target.tagName === 'A' && href === '#') {
        e.preventDefault();
        notify((routeLabel(target) || 'Холбоос') + ' хэсгийг нээхэд бэлэн.');
      } else if (target.tagName === 'BUTTON' &&
                 target.getAttribute('data-ep-bound') !== 'true' &&
                 !target.hasAttribute('onclick')) {
        if (target.type === 'submit' && target.form) {
          if (target.hasAttribute('type') || /илгээх|submit|төлөх|order/i.test(buttonLabel(target))) return;
          e.preventDefault();
        }
        fallbackButton(target);
      }
    });
    app.addEventListener('input', function (e) {
      if (e.target.matches('input[type="search"], input[id*="search" i], input[placeholder*="хайх" i], input[placeholder="Search"]')) {
        handleSearchInput(e.target);
      }
    });
    app.addEventListener('change', function (e) {
      if (e.target.matches('select')) {
        if (current && current.id === '03') {
          var cards = Array.from(current.root.querySelectorAll('button')).filter(function (button) {
            return /дэлгэрэнгүй/i.test(buttonLabel(button));
          }).map(function (button) {
            return button.closest('.group') || button.closest('article');
          }).filter(Boolean);
          cards = Array.from(new Set(cards));
          var parent = cards[0] && cards[0].parentElement;
          if (parent && cards.every(function (card) { return card.parentElement === parent; })) {
            var mode = e.target.options[e.target.selectedIndex].textContent.toLowerCase();
            cards.sort(function (a, b) {
              if (/эрэлт|үнэлгээ|popular|rating/i.test(mode)) {
                var ratingA = Number((a.textContent.match(/4\.\d+/) || ['0'])[0]);
                var ratingB = Number((b.textContent.match(/4\.\d+/) || ['0'])[0]);
                return ratingB - ratingA;
              }
              return a.textContent.localeCompare(b.textContent, 'mn');
            }).forEach(function (card) { parent.appendChild(card); });
            applyCatalogFilters(current.root.querySelector('input[placeholder*="Хичээлийн нэр"]')?.value || '');
          }
          notify('Сургалтуудыг сонгосон дарааллаар эрэмбэллээ.');
        } else {
          notify('Сонголтыг шинэчиллээ.');
        }
      } else if (e.target.matches('input[type="checkbox"], input[type="radio"]')) {
        applyCheckedFilters();
      }
    });
    app.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('input[type="search"], input[id*="search" i], input[placeholder*="хайх" i], input[placeholder="Search"]')) {
        e.preventDefault();
        if (current && current.id === '01') {
          selectedCourseQuery = e.target.value.trim();
          go('03', true);
        }
        else handleSearchInput(e.target);
      }
    });
    app.addEventListener('submit', function (e) {
      e.preventDefault();
      if (current && current.id === '02') {
        return;
      } else if (current && current.id === '10') {
        go('11', true);
      } else {
        notify('Маягтыг амжилттай илгээлээ.');
      }
    });

    window.addEventListener('hashchange', route);
    window.addEventListener('popstate', route);

    route();
    if (!current) go('01', false);
  }

  function route() {
    var id = idFromHash();
    if (id) go(id, false);
  }

  boot();
})();
