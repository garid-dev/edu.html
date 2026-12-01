const inquiry = document.getElementById('contact-inquiry-form');
const plan = inquiry.elements.plan;
const requestedPlan = new URLSearchParams(location.search).get('plan');
if ([...plan.options].some(option => option.value === requestedPlan)) plan.value = requestedPlan;

async function useEduPulseContact() {
  if (location.protocol === 'file:') return;
  try {
    const response = await fetch('/api/health');
    if (!response.ok || !(await response.json()).ok) return;
  } catch {
    return;
  }
  const submit = inquiry.querySelector('button');
  const status = document.getElementById('contact-status');
  submit.lastChild.textContent = 'Хүсэлт илгээх';
  inquiry.previousElementSibling.textContent = 'Үнийн санал авах хүсэлтээ сургалтын багт илгээнэ үү.';
  inquiry.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = '';
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(inquiry)))
      });
      const data = await response.json();
      status.textContent = response.ok ? data.message : (data.error || 'Хүсэлт илгээж чадсангүй.');
      if (response.ok) inquiry.reset();
    } catch {
      status.textContent = 'Хүсэлт илгээж чадсангүй. Холболтоо шалгаад дахин оролдоно уу.';
    } finally {
      submit.disabled = false;
    }
  });
}
useEduPulseContact();
