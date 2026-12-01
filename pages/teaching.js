const field = (root, key) => root.querySelector('[data-study="' + key + '"]');
const detailUrl = slug => 'p04.html?course=' + encodeURIComponent(slug);

function onClick(button, callback) {
  button.dataset.studyControl = '';
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    callback();
  });
}

function teachingDashboard(main, teaching, draft, services) {
  const rows = field(main, 'teaching-rows');
  const model = rows.rows[0].cloneNode(true);
  const table = rows.closest('table');
  table.tHead.rows[0].cells[3].textContent = 'Үнэ';
  const list = teaching.courses.map(course => ({...course, href: detailUrl(course.slug)}));
  if (draft.title && !list.some(c => c.slug.endsWith('-' + draft.id))) {
    list.push({...draft, href: 'p15.html', isDraft: true});
  }
  const counter = table.parentElement.previousElementSibling?.lastElementChild?.querySelector('span');
  if (counter) counter.textContent = 'НИЙТ ' + list.length + ' СУРГАЛТ';
  rows.replaceChildren(...list.map(course => {
    const row = model.cloneNode(true);
    const [name, learners, rating, price, state, controls] = Array.from(row.cells);
    const a = document.createElement('a');
    a.href = course.href;
    a.dataset.studyControl = '';
    a.textContent = course.title;
    name.querySelector('.font-title-md').replaceChildren(a);
    name.querySelector('.text-on-surface-variant').textContent = course.isDraft ? 'Багшийн студи' : 'Нээлттэй хичээлүүд';
    learners.textContent = String(course.learners || 0);
    rating.textContent = '—';
    price.textContent = services.formatCartPrice(Number(course.price) || 0);
    state.firstElementChild.lastChild.textContent = course.isDraft ? ' Ноорог' : ' Нийтэлсэн';
    const open = controls.querySelector('button');
    open.setAttribute('aria-label', course.isDraft ? 'Ноорог засах' : 'Сургалт нээх');
    open.firstElementChild.textContent = course.isDraft ? 'edit' : 'open_in_new';
    onClick(open, () => location.assign(course.href));
    controls.firstElementChild.replaceChildren(open);
    return row;
  }));
  if (!list.length) {
    const cell = rows.insertRow().insertCell();
    cell.colSpan = model.cells.length;
    cell.className = 'p-space-lg text-center text-on-surface-variant';
    cell.textContent = 'Одоогоор нийтэлсэн сургалт, хадгалсан ноорог алга.';
  }
  main.querySelector('h1 + p').textContent = 'Таны сургалтууд хүснэгтэд харагдана. Дээд талын статистик, графикууд жишээ өгөгдөлтэй.';
  onClick(field(main, 'report'), () => services.downloadCsv('edupulse-courses.csv',
    [['Сургалт', 'Үнэ', 'Элссэн суралцагчид'], ...teaching.courses.map(c => [c.title, c.price, c.learners])]));
  onClick(field(main, 'new-course'), () => location.assign('p15.html?new=1'));
}

async function teachingStudio(main, teaching, storedDraft, catalog, services) {
  const draft = new URLSearchParams(location.search).has('new') ? {} : storedDraft;
  const draftId = draft.id || crypto.randomUUID();
  const title = main.querySelector('#courseTitleInput');
  const description = field(main, 'description');
  const price = field(main, 'price'), discount = field(main, 'discount');
  title.name = 'title';
  title.maxLength = 180;
  title.nextElementSibling.textContent = 'Сургалтын нэр 180 хүртэл тэмдэгт байна.';
  description.name = 'description';
  description.maxLength = 3000;
  price.name = 'price';
  title.value = draft.title || '';
  description.value = draft.description || '';
  price.value = draft.basePrice ?? draft.price ?? 0;
  discount.value = draft.discount ?? '';
  for (const input of [price, discount]) { input.min = 0; input.max = 100000000; input.step = 1; }
  const selects = main.querySelectorAll('#step-content-1 select');
  if (draft.category) selects[0].value = draft.category;
  if (draft.level) selects[1].value = draft.level;
  const models = Array.from(main.querySelectorAll('[name=pricingModel]'));
  models[draft.pricingModel ?? 0].checked = true;
  const durations = Array.from(main.querySelectorAll('[name=duration]'));
  if (durations[draft.duration]) durations[draft.duration].checked = true;

  const mod = main.querySelector('#moduleContainer');
  const moduleModel = mod.firstElementChild.cloneNode(true);
  const source = document.createElement('select');
  source.name = 'source';
  source.className = selects[0].className;
  source.add(new Option('Хичээлийн багц сонгох', ''));
  for (const course of catalog.courses.filter(c => teaching.sources.includes(c.slug))) source.add(new Option(course.title, course.slug));
  source.value = draft.source || '';
  const label = document.createElement('label');
  label.className = 'flex flex-col gap-2 font-label-md text-label-md text-primary';
  label.append('Хөтөлбөрт оруулах хичээлийн багц', source);
  mod.before(label);
  const choose = main.querySelector('#addNewSectionBtn');
  choose.lastChild.textContent = ' Багц сонгох';
  onClick(choose, () => source.focus());
  const status = main.querySelector('h1').previousElementSibling.lastElementChild;
  status.setAttribute('role','status');
  status.textContent = draft.id ? 'Хадгалсан ноорог' : 'Шинэ ноорог';
  const statusText = message => {status.textContent = message; services.notify(message);};
  let lessonCount = 0;
  function currentPrice() { return models[2].checked ? 0 : Number(discount.value || price.value); }
  function review() {
    field(main,'review-price').textContent = services.formatCartPrice(currentPrice());
    field(main,'review-price').nextElementSibling.textContent = 'Үндсэн үнэ ' + services.formatCartPrice(Number(price.value));
    field(main,'review-count').textContent = lessonCount + ' хичээл';
    field(main,'review-count').nextElementSibling.textContent = source.selectedOptions[0]?.text || '';
  }
  async function showLessons() {
    const slug = source.value;
    lessonCount = 0;
    mod.replaceChildren();
    review();
    if (!slug) return;
    try {
      const data = await services.apiRequest('/api/courses/' + encodeURIComponent(slug));
      if (source.value !== slug) return;
      const block = moduleModel.cloneNode(true);
      const heading = block.querySelector('input');
      heading.value = data.course.title;
      heading.readOnly = true;
      heading.nextElementSibling.textContent = data.lessons.length + ' хичээл';
      const content = block.children[1];
      const template = content.firstElementChild;
      const toggle = block.querySelector('button');
      onClick(toggle, () => { content.classList.toggle('hidden'); toggle.setAttribute('aria-expanded', String(!content.classList.contains('hidden'))); });
      toggle.parentElement.replaceChildren(toggle);
      content.replaceChildren(...data.lessons.map((lesson, index) => {
        const row = template.cloneNode(true);
        const name = row.querySelector('.font-title-md');
        name.textContent = (index + 1) + '. ' + lesson.title;
        name.nextElementSibling.textContent = 'Унших';
        name.parentElement.nextElementSibling.textContent = lesson.publisher;
        const open = row.querySelector('button');
        open.lastChild.textContent = ' Үзэх';
        onClick(open, () => window.open('p22.html?course=' + encodeURIComponent(slug) + '&lesson=' + encodeURIComponent(lesson.id),'_blank','noopener'));
        open.parentElement.replaceChildren(open);
        return row;
      }));
      mod.append(block);
      lessonCount = data.lessons.length;
      review();
    } catch (error) { if (source.value === slug) statusText(error.message); }
  }
  source.addEventListener('change', showLessons);
  main.querySelector('#step-content-3').addEventListener('input', review);
  onClick(field(main,'preview'), () => {
    if (source.value) window.open(detailUrl(source.value),'_blank','noopener');
    else {main.querySelector('[data-step="2"]').click(); source.focus();}
  });
  for (const btn of main.querySelectorAll('.step-btn, #nextStepBtn, #prevStepBtn, #topPublishBtn')) btn.dataset.studyControl = '';
  const saveButton = main.querySelector('#saveDraftBtn'), publishButton = main.querySelector('#finalPublishBtn');
  saveButton.dataset.save = '';
  const publishNotice = publishButton.previousElementSibling.lastElementChild;
  if (!teaching.canPublish) publishNotice.textContent = 'Нийтлэхэд багшийн эрх хэрэгтэй. Та нооргоо хадгалж болно.';
  publishButton.disabled = !teaching.canPublish;
  let saving = false;
  async function save(publish) {
    if (saving || (publish && !teaching.canPublish)) return;
    const value = {id: draftId, title: title.value.trim(), description: description.value.trim(), source: source.value,
      price: currentPrice(), basePrice: price.value, discount: discount.value, pricingModel: models.findIndex(m => m.checked),
      category: selects[0].value, level: selects[1].value, duration: durations.findIndex(d => d.checked)};
    if (publish && (!value.title || !value.description || !value.source || !price.validity.valid || !discount.validity.valid)) {
      statusText('Нэр, тайлбар, хичээлийн багц болон үнээ шалгана уу.');
      return;
    }
    saving = true;
    saveButton.disabled = publishButton.disabled = true;
    try {
      await services.apiRequest('/api/state/courseDrafts', {method:'PUT', body:JSON.stringify({value})});
      if (new URLSearchParams(location.search).has('new')) history.replaceState(null, '', location.pathname);
      if (publish) {
        const result = await services.apiRequest('/api/me/teaching/' + encodeURIComponent(draftId), {method:'PUT',body:JSON.stringify(value)});
        statusText('Сургалт нийтлэгдлээ.');
        const open = document.createElement('a');
        open.href = detailUrl(result.slug);
        open.dataset.studyControl = '';
        open.textContent = 'Сургалтаа нээх';
        open.className = 'font-semibold text-primary underline';
        status.append(' ', open);
        publishNotice.replaceChildren(open.cloneNode(true));
      } else statusText('Ноорог хадгалагдлаа.');
    } catch (error) { statusText(error.message); }
    finally { saving = false; saveButton.disabled = false; publishButton.disabled = !teaching.canPublish; }
  }
  onClick(saveButton, () => save(false));
  onClick(publishButton, () => save(true));
  await showLessons();
}

export async function renderTeachingPage(id, main, services) {
  try {
    const [teaching, stored, catalog] = await Promise.all([
      services.apiRequest('/api/me/teaching'), services.apiRequest('/api/state/courseDrafts'),
      id === '15' ? services.apiRequest('/api/courses') : null
    ]);
    if (id === '17') teachingDashboard(main, teaching, stored.value || {}, services);
    else await teachingStudio(main, teaching, stored.value || {}, catalog, services);
    main.dataset.studyReady = 'true';
  } catch (error) {services.notify(error.message); console.error(error);}
}
