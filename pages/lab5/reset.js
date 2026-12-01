const resetForm = document.getElementById('forgot-password-form');
const password = document.getElementById('forgot-password');
const repeatPassword = document.getElementById('forgot-password-confirm');
const resetStatus = document.getElementById('forgot-alert');
resetForm.querySelector('button[type="submit"]').hidden = false;
resetForm.addEventListener('input', () => {
  resetStatus.hidden = true;
  repeatPassword.removeAttribute('aria-invalid');
});
resetForm.addEventListener('submit', event => {
  event.preventDefault();
  const match = password.value === repeatPassword.value;
  resetStatus.hidden = false;
  resetStatus.textContent = match ? 'Талбарууд зөв бөглөгдлөө.' : 'Давтан оруулсан нууц үг таарахгүй байна.';
  if (match) {
    repeatPassword.removeAttribute('aria-invalid');
    resetForm.reset();
  }
  else {
    repeatPassword.setAttribute('aria-invalid', 'true');
    repeatPassword.focus();
  }
});
