const field = (root, name) => root.querySelector('[data-study="' + name + '"]');

function pageUrl(page, course, lesson) {
  const params = new URLSearchParams({ course });
  if (lesson) params.set('lesson', lesson);
  return 'p' + page + '.html?' + params;
}

function action(button, handler) {
  button.removeAttribute('onclick');
  button.dataset.studyControl = '';
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    handler();
  });
}

function link(anchor, url) {
  anchor.href = url;
  anchor.dataset.studyControl = '';
}

function makeLink(label, url, classes = 'font-semibold text-primary underline') {
  const anchor = document.createElement('a');
  anchor.className = classes;
  anchor.textContent = label;
  link(anchor, url);
  return anchor;
}

function courseDetail(main, course, lessons, { formatCartPrice, syncAddedButtons }, root) {
  const url = lesson => pageUrl('22', course.slug, lesson?.id);
  Object.assign(main.dataset, {courseTitle: course.title, instructor: course.instructor, price: course.price});
  const title = field(main, 'course-title');
  title.textContent = course.title;
  const sources = [...new Set(lessons.map(lesson => lesson.publisher))].join(' · ');
  const categories = {development:'Хөгжүүлэлт', design:'Дизайн', data:'Өгөгдөл', ai:'Хиймэл оюун', business:'Бизнес'};
  const category = categories[course.category] || course.category;
  const crumbs = main.querySelector('nav');
  crumbs.lastElementChild.textContent = course.title;
  const crumbLinks = crumbs.querySelectorAll('a');
  link(crumbLinks[0], 'p01.html');
  link(crumbLinks[1], 'p03.html');
  link(crumbLinks[2], 'p03.html');
  crumbLinks[2].textContent = category;
  const badges = title.previousElementSibling.children;
  badges[0].lastChild.textContent = 'Нээлттэй хичээлүүд';
  badges[1].lastChild.textContent = 'Эх материалтай';
  badges[2].textContent = {beginner:'Анхан шат', intermediate:'Дунд шат', advanced:'Ахисан шат'}[course.level] || course.level;
  field(main, 'description').textContent = course.description;
  const metadata = field(main, 'description').nextElementSibling;
  metadata.children[0].children[0].textContent = 'menu_book';
  metadata.children[0].children[1].textContent = String(lessons.length);
  metadata.children[0].children[2].textContent = 'хичээл';
  metadata.children[1].lastElementChild.textContent = 'Эх материал · ' + sources;
  metadata.children[3].lastElementChild.textContent = 'Унших хичээл';
  const stats = title.parentElement.nextElementSibling;
  const values = [['ХИЧЭЭЛ', lessons.length + ' хичээл', 'Монгол хэлээр'], ['ЖИШЭЭ', lessons.length + ' жишээ', 'Хичээл бүрд'], ['СОРИЛ', lessons.length + ' асуулт', 'Тайлбартай хариу'], ['ЭХ МАТЕРИАЛ', sources, 'Нээлттэй эх сурвалж']];
  Array.from(stats.children).forEach((card,i) => {
    const [label, value, note] = values[i];
    card.firstElementChild.lastElementChild.textContent = label;
    card.children[1].textContent = value;
    card.children[2].textContent = note;
  });
  field(main, 'teacher').textContent = course.instructor;
  const price = field(main, 'price');
  price.textContent = formatCartPrice(course.price);
  price.nextElementSibling.hidden = true;
  price.parentElement.nextElementSibling.hidden = true;
  const banner = main.querySelector('#countdown-timer').parentElement;
  banner.firstElementChild.lastChild.textContent = 'Нээлттэй хичээлүүд';
  banner.lastElementChild.textContent = String(lessons.length);
  const start = field(main, 'start');
  start.setAttribute('aria-label', 'Нээлттэй хичээл эхлүүлэх');
  const caption = start.parentElement.nextElementSibling;
  caption.dataset.study = 'cover-caption';
  caption.firstElementChild.lastChild.textContent = 'Хичээлийн танилцуулга';
  caption.lastElementChild.textContent = 'Унших';
  action(start, () => location.assign(url(lessons[0])));
  const enroll = main.querySelector('[data-cart-detail="now"]').parentElement;
  enroll.nextElementSibling.lastElementChild.textContent = 'Бүртгэлээрээ нэвтэрч явцаа хадгална';
  const included = enroll.parentElement.querySelectorAll('li');
  const benefits = ['Монгол хэлээр унших ' + lessons.length + ' хичээл', 'Хичээл бүрд жишээ ба дасгал',
    'Эх материалын холбоос', 'Гар утас, таблет, компьютер дээр үзэх', 'Хувийн тэмдэглэл хадгалах', 'Бүлгийн төгсгөлийн сорил'];
  included.forEach((item, i) => { if (benefits[i]) item.lastElementChild.textContent = benefits[i]; });
  field(main, 'syllabus-count').textContent = lessons.length + ' нээлттэй хичээл · Дасгал ба сорил';
  const modules = field(main, 'modules');
  const module = modules.firstElementChild;
  const body = module.querySelector('.module-content > div');
  const row = body.firstElementChild.cloneNode(true);
  field(module, 'module-name').textContent = 'Монгол хичээл ба эх материал';
  field(module, 'module-stats').textContent = course.description;
  body.replaceChildren(...lessons.map((lesson, i) => {
    const item = row.cloneNode(true);
    item.querySelector('.font-body-sm').textContent = (i + 1) + '. ' + lesson.title;
    const preview = item.querySelector('[data-lesson-preview]');
    preview.replaceWith(makeLink('Хичээл нээх', url(lesson), preview.className));
    item.querySelector('.text-outline').textContent = lesson.publisher;
    return item;
  }));
  // Keep the original accordion card, enrollment card and two-column course layout.
  modules.replaceChildren(module);
  {
    const objectives = main.querySelectorAll('h3.font-label-lg + p');
    lessons.forEach((lesson, i) => {
      if (objectives[i]) {
        objectives[i].previousElementSibling.textContent = lesson.title;
        objectives[i].textContent = lesson.body;
      }
    });
    const topics = [
      ['Эх материал', sources],
      ['Жишээ', 'Хичээл бүрийн жишээг нээж алхам бүрийг дагаж үзээрэй.'],
      ['Дасгал', 'Хичээлээ уншсаны дараа асуултад хариулж тайлбартай нь тулгана.'],
      ['Сорил', 'Бүлгийн төгсгөлд сурсан зүйлээ сорилоор шалгана.']
    ];
    Array.from(objectives).slice(lessons.length, 6).forEach((el, i) => {
      if (!topics[i]) return;
      el.previousElementSibling.textContent = topics[i][0];
      el.textContent = topics[i][1];
    });
  }
  syncAddedButtons(root);
}

function renderReader(main, id, data, services) {
  const { course, lessons, activity, signedIn } = data;
  const requested = new URLSearchParams(location.search).get('lesson');
  const index = requested ? lessons.findIndex(lesson => lesson.id === requested) : 0;
  const lesson = lessons[index];
  if (!lesson) throw new Error('Энэ холбоос дахь хичээл олдсонгүй.');
  const record = activity.find(row => row.id === lesson.id) || {id: lesson.id, completed: false, note: ''};
  if (!activity.includes(record)) activity.push(record);
  const url = (page, item) => pageUrl(page, course.slug, item?.id);
  const save = change => services.apiRequest('/api/courses/' + encodeURIComponent(course.slug) + '/lessons/' + encodeURIComponent(lesson.id),
    {method: 'PATCH', body: JSON.stringify(change)});
  const login = () => location.assign('p02.html?returnTo=' + encodeURIComponent(location.pathname + location.search));
  document.title = lesson.title + ' | EduPulse';
  const courseTitle = field(main, 'course-title'), lessonTitle = field(main, 'lesson-title');
  courseTitle.textContent = course.title;
  courseTitle.previousElementSibling.textContent = 'Хөтөлбөр';
  const back = courseTitle.parentElement.parentElement.parentElement.querySelector('a');
  link(back, url('04'));
  back.lastElementChild.textContent = 'Сургалт руу буцах';
  lessonTitle.textContent = lesson.title;
  const info = lessonTitle.previousElementSibling;
  info.firstElementChild.textContent = 'Хичээл ' + (index + 1) + ' / ' + lessons.length;
  info.children[2].lastChild.textContent = ' Унших хичээл';
  const teacher = lessonTitle.parentElement.parentElement.nextElementSibling;
  teacher.querySelector('p').textContent = course.instructor;
  teacher.querySelectorAll('p')[1].textContent = 'Эх материал · ' + lesson.publisher;
  field(main, 'content-title').textContent = lesson.title;
  field(main, 'reading').textContent = lesson.body;
  field(main, 'example').textContent = lesson.example;
  field(main, 'hint-title').textContent = 'Эх материал';
  field(main, 'hint').replaceChildren(makeLink(lesson.publisher + ' · Эх материалыг унших', lesson.source));
  const copy = main.querySelector('#tabContent-notes [onclick*="alert"]');
  const copyFallback = text => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;left:-9999px;opacity:0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
    area.remove();
    return ok;
  };
  if (copy) action(copy, () => (navigator.clipboard ? navigator.clipboard.writeText(lesson.example) : Promise.reject(new Error('no clipboard')))
    .then(() => services.notify('Жишээг хууллаа.'))
    .catch(() => services.notify(copyFallback(lesson.example) ? 'Жишээг хууллаа.' : 'Жишээг сонгож хуулна уу.')));
  if (id === '22') {
    const title = field(main, 'preview-title');
    title.textContent = lesson.title;
    title.previousElementSibling.textContent = 'menu_book';
    field(main, 'preview-desc').replaceChildren(makeLink(lesson.publisher + ' · Эх материал нээх', lesson.source, 'underline'));
  } else {
    field(main, 'player-example').textContent = lesson.example;
  }
  const previous = field(main, 'previous');
  const next = field(main, 'next');
  link(previous, index ? url(id, lessons[index - 1]) : url('04'));
  previous.lastElementChild.textContent = index ? 'Өмнөх хичээл' : 'Сургалтын дэлгэрэнгүй';
  link(next, index + 1 < lessons.length ? url(id, lessons[index + 1]) : url('18'));
  next.firstElementChild.textContent = index + 1 < lessons.length ? 'Дараагийн хичээл' : 'Сорил өгөх';
  const forward = field(main, 'forward');
  forward.firstElementChild.textContent = next.firstElementChild.textContent;
  action(forward, () => location.assign(next.href));
  const tree = field(main, 'tree');
  const chapter = tree.querySelector('details[open]');
  const summary = chapter.querySelector('summary');
  summary.querySelector('p').textContent = 'Нээлттэй хичээлүүд';
  summary.querySelectorAll('p')[1].textContent = course.instructor;
  const rows = chapter.querySelector('a').parentElement;
  const rowModel = rows.querySelector('a').cloneNode(true);
  rows.replaceChildren(...lessons.map((item, i) => {
    const row = rowModel.cloneNode(true);
    row.querySelector('span.truncate').textContent = (i + 1) + '. ' + item.title;
    row.querySelector('.material-symbols-outlined').textContent = i === index ? 'menu_book' : 'article';
    row.lastElementChild.textContent = item.publisher;
    link(row, url(id, item));
    if (i === index) row.setAttribute('aria-current', 'page');
    return row;
  }), makeLink('Бүлгийн сорил', url('18'), rowModel.className));
  tree.replaceChildren(chapter);
  field(main, 'count').textContent = 'Нийт ' + lessons.length + ' хичээл';
  const complete = main.querySelector('#markCompleteBtn');
  function progress() {
    const count = activity.filter(row => row.completed && lessons.some(item => item.id === row.id)).length;
    const pct = Math.round(count * 100 / lessons.length);
    field(main, 'counter').textContent = count + '/' + lessons.length;
    field(main, 'remaining').textContent = (lessons.length - count) + ' хичээл үлдсэн';
    field(main, 'percent').textContent = pct + '% гүйцэтгэлтэй';
    field(main, 'bar').style.width = pct + '%';
    complete.lastElementChild.textContent = record.completed ? 'Дуусгасан ✓' : 'Хичээл дуусгаснаар тэмдэглэх';
    complete.setAttribute('aria-pressed', String(Boolean(record.completed)));
  }
  progress();
  action(complete, async () => {
    if (!signedIn) return login();
    complete.disabled = true;
    try {
      await save({completed: !record.completed});
      record.completed = !record.completed;
      progress();
      services.notify('Явц хадгалагдлаа.');
    } catch (error) { services.notify(error.message); }
    finally { complete.disabled = false; }
  });
  const assignment = main.querySelector('#tabContent-assignment');
  const top = assignment.firstElementChild;
  top.querySelector('h3').textContent = lesson.title;
  top.querySelector('p').textContent = lesson.question;
  const exercise = document.createElement('details');
  exercise.className = assignment.children[1].firstElementChild.className;
  const reveal = document.createElement('summary');
  reveal.textContent = 'Хариугаа тулгах';
  const answer = document.createElement('p');
  answer.textContent = lesson.choices[lesson.correct] + '. ' + lesson.explanation;
  exercise.append(reveal, answer);
  assignment.replaceChildren(top, exercise, makeLink('Сорил өгөх', url('18')));
  const privateNotes = main.querySelector('#tabContent-privatenotes');
  const noteButton = privateNotes.querySelector('button');
  const intro = privateNotes.firstElementChild;
  intro.querySelector('p').textContent = 'Энэ тэмдэглэл таны дансанд хадгалагдана.';
  const area = document.createElement('textarea');
  area.id = 'lesson-note';
  area.setAttribute('aria-label', 'Миний хувийн тэмдэглэл');
  area.className = main.querySelector('#tabContent-qa textarea')?.className || 'w-full rounded-lg p-3';
  area.rows = 4;
  area.maxLength = 5000;
  area.value = record.note;
  noteButton.textContent = signedIn ? 'Тэмдэглэл хадгалах' : 'Нэвтрэх';
  action(noteButton, async () => {
    if (!signedIn) return login();
    noteButton.disabled = true;
    try { await save({note: area.value}); services.notify('Тэмдэглэл хадгалагдлаа.'); }
    catch (error) { services.notify(error.message); }
    finally { noteButton.disabled = false; }
  });
  privateNotes.replaceChildren(intro, area);
  const notesTab = main.querySelector('#tabBtn-notes');
  for (const tab of main.querySelectorAll('button[id^="tabBtn-"]')) tab.dataset.studyControl = '';
  const companion = makeLink(id === '05' ? 'Хичээл рүү буцах' : 'Дасгал ба тэмдэглэл', url(id === '05' ? '22' : '05', lesson), notesTab.className);
  assignment.append(companion);
  field(main, 'hint').append(' · ', companion.cloneNode(true));
  if (id === '05') main.querySelector('#tabBtn-assignment').click();
}

function renderQuiz(main, {course, lessons}, {notify}) {
  let index = 0, finished = false, paused = false, remaining = 25 * 60;
  const answers = new Map(), flags = new Set();
  const options = main.querySelector('#quiz-options');
  const model = options.querySelector('label').cloneNode(true);
  const grid = field(main, 'grid');
  const gridModel = grid.lastElementChild.cloneNode(true);
  const prev = field(main, 'previous'), next = field(main, 'next');
  const feedback = field(main, 'feedback');
  feedback.setAttribute('role', 'status');
  main.querySelector('h1').textContent = course.title + ' · Сорил';
  field(main, 'total').textContent = 'Нийт ' + lessons.length;
  const score = () => lessons.filter((q, i) => answers.get(i) === q.correct).length;
  function draw() {
    const q = lessons[index];
    field(main, 'number').textContent = 'АСУУЛТ #' + (index + 1);
    field(main, 'question').textContent = q.question;
    field(main, 'reading').textContent = q.title;
    main.querySelector('#code-sample').textContent = q.example;
    const pct = Math.round(answers.size * 100 / lessons.length);
    field(main, 'progress').textContent = answers.size + ' / ' + lessons.length + ' (' + pct + '%)';
    field(main, 'bar').style.width = pct + '%';
    options.replaceChildren(...q.choices.map((choice, i) => {
      const label = model.cloneNode(true), input = label.querySelector('input');
      input.removeAttribute('onchange');
      input.name = 'q' + index;
      input.value = String(i);
      input.checked = answers.get(index) === i;
      input.disabled = finished || paused;
      label.querySelector('.font-mono').textContent = String.fromCharCode(65+i) + '.';
      label.querySelector('.font-title-md').textContent = choice;
      label.querySelector('p').remove();
      input.addEventListener('change', () => { answers.set(index, i); draw(); options.querySelectorAll('input')[i].focus(); });
      return label;
    }));
    grid.replaceChildren(...lessons.map((_, i) => {
      const b = gridModel.cloneNode(true);
      b.textContent = String(i + 1);
      b.setAttribute('aria-current', i === index ? 'step' : 'false');
      if (i === index) b.classList.add('ring-2','ring-primary');
      action(b, () => { index = i; draw(); });
      return b;
    }));
    const values = [answers.size, lessons.length - answers.size, index + 1, flags.size];
    field(main,'legend').querySelectorAll('div > span:last-child').forEach((el,i) => {
      el.textContent = el.textContent.replace(/\([^)]*\)/, '(' + values[i] + ')');
    });
    main.querySelector('#flag-text').textContent = flags.has(index) ? 'Тэмдэглэсэн' : 'Асуултыг тэмдэглэх';
    prev.disabled = index === 0;
    next.querySelector('span').textContent = index < lessons.length - 1 ? 'Дараагийн асуулт' : 'Хариугаа шалгах';
    feedback.textContent = finished ? 'Таны оноо ' + score() + ' / ' + lessons.length + '. ' + q.explanation : 'Жишээг уншаад нэг хариулт сонгоно уу.';
  }
  function finish() {
    if (answers.size < lessons.length) { index = lessons.findIndex((_,i) => !answers.has(i)); draw(); notify('Бүх асуултад хариулна уу.'); return; }
    finished = true; clearInterval(timer); draw();
  }
  action(prev, () => { if(index > 0) index--; draw(); });
  action(next, () => { if(index === lessons.length-1) finish(); else { index++; draw(); } });
  action(field(main,'clear'), () => { if (!finished && !paused) answers.delete(index); draw(); });
  action(main.querySelector('#flag-btn'), () => { if(flags.has(index)) flags.delete(index); else flags.add(index); draw(); });
  action(main.querySelector('#btn-submit-test'), finish);
  const pause = main.querySelector('#btn-pause-test');
  action(pause, () => { if(finished) return; paused = !paused; pause.setAttribute('aria-pressed', String(paused)); draw(); });
  const report = main.querySelector('[onclick*="reportIssue"]');
  if (report) action(report, () => location.assign('p28.html'));
  function tick() {
    main.querySelector('#assessment-timer').textContent = [Math.floor(remaining/60),remaining % 60].map(n => String(n).padStart(2,'0')).join(':');
  }
  const timer = setInterval(() => {
    if (!main.isConnected) { clearInterval(timer); return; }
    if (!paused && !finished) { remaining--; tick(); if (!remaining) {finished = true; clearInterval(timer); draw();} }
  }, 1000);
  tick(); draw();
}

async function dashboard(root, id, services) {
  const {courses} = await services.apiRequest('/api/me/learning');
  const completed = courses.reduce((sum,c) => sum + c.completed.length, 0);
  if (id === '07') {
    const list = field(root,'courses'), models = Array.from(list.children);
    const featured = ['fullstack-web-ai','figma-design-system','python-data-science'];
    const display = courses.length ? courses : (await services.apiRequest('/api/courses')).courses.filter(c => featured.includes(c.slug)).map(c => ({...c,completed:[],total:2}));
    if(!courses.length) field(root,'courses-title').textContent = 'Эхлэх боломжтой сургалтууд';
    const cards = display.map((c,i) => {
      const templateIndex = featured.indexOf(c.slug);
      const card = models[templateIndex >= 0 ? templateIndex : i % models.length].cloneNode(true);
      const pct = c.total ? Math.round(c.completed.length*100/c.total) : 0;
      card.querySelector('h4').textContent = c.title;
      card.querySelector('strong').textContent = c.completed.length + ' / ' + c.total + ' хичээл дуусгасан';
      card.querySelector('[style*="width"]').style.width = pct + '%';
      card.querySelector('.text-xs.font-bold').textContent = pct + '%';
      action(card.querySelector('button'), () => location.assign(pageUrl('22',c.slug,c.next)));
      return card;
    });
    list.replaceChildren(...cards);
    const goal = root.querySelector('#dashboard-greeting + p');
    if(goal) goal.textContent = courses.length + ' сургалт · ' + completed + ' хичээл дуусгасан';
    return;
  }
  field(root,'metric-label').textContent = 'Дуусгасан хичээл';
  field(root,'metric-value').textContent = String(completed);
  field(root,'progress-title').textContent = 'Сургалт тус бүрийн явц';
  field(root,'progress-description').textContent = courses.length + ' сургалт';
  const heatmap = root.querySelector('#heatmapGrid');
  const shades = ['bg-surface-container', 'bg-surface-container-high', 'bg-surface-container-highest', 'bg-on-surface-variant', 'bg-primary'];
  const chartTitle = [...root.querySelectorAll('h2')].find(el => el.textContent.includes('Heatmap'));
  if (chartTitle) chartTitle.nextElementSibling.textContent = '52 долоо хоногийн идэвхийг харуулсан жишээ график';
  heatmap.setAttribute('aria-hidden', 'true');
  heatmap.replaceChildren(...Array.from({length: 364}, (_, day) => {
    const cell = document.createElement('div');
    const level = Math.round((Math.sin(day * .18) + Math.cos(day * .05) + 2));
    cell.className = 'w-2.5 h-2.5 rounded-sm ' + shades[level];
    return cell;
  }));
  const list = field(root,'course-progress'), model = list.firstElementChild;
  const rows = courses.map(c => {
    const row = model.cloneNode(true), pct = c.total ? Math.round(c.completed.length*100/c.total) : 0;
    row.querySelector('.font-title-md').replaceChildren(makeLink(c.title,pageUrl('22',c.slug,c.next)));
    row.querySelector('.font-label-caps').textContent = c.completed.length + ' / ' + c.total;
    row.querySelector('.font-label-md').textContent = pct + '%';
    row.querySelector('[style*="width"]').style.width = pct + '%';
    return row;
  });
  list.replaceChildren(...(rows.length ? rows : [makeLink('Сургалт сонгох','p03.html')]));
  action(root.querySelector('#exportCsvBtn'), () => services.downloadCsv('edupulse-progress.csv',[['Сургалт','Дуусгасан','Нийт'], ...courses.map(c=>[c.title,c.completed.length,c.total])]));
  action(root.querySelector('#exportPdfBtn'), () => window.print());
}

export async function renderLearningPage(id, root, services) {
  const main = root.querySelector('main') || root;
  try {
    if (id === '07' || id === '12') { await dashboard(root, id, services); return; }
    const slug = new URLSearchParams(location.search).get('course') || (id === '04' ? 'fullstack-web-ai' : 'nextjs-react-enterprise');
    const data = await services.apiRequest('/api/courses/' + encodeURIComponent(slug));
    if (!data.lessons.length) throw new Error('Хичээл хараахан нийтлэгдээгүй байна.');
    document.title = data.course.title + ' | EduPulse';
    if (id === '04') courseDetail(main, data.course, data.lessons, services, root);
    else if (id === '18') renderQuiz(main, data, services);
    else renderReader(main, id, data, services);
  } catch (error) {
    main.dataset.studyReady = 'error';
    services.notify(error.message);
    console.error(error);
  } finally { main.dataset.studyReady ||= 'true'; }
}
