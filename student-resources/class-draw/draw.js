'use strict';

const byId = id => document.getElementById(id);
const deck = byId('deck');
const cards = [...deck.querySelectorAll('.card')];
const stage = deck.closest('.stage-window');
const orbit = byId('orbit-cards');
const revealCard = byId('reveal-card');
const revealInner = revealCard.querySelector('.reveal-inner');
const drawnAlias = byId('drawn-alias');
const drawnNumber = byId('drawn-number');
const orbitCards = Array.from({length: 9}, (_, index) => {
  const card = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  card.setAttribute('href', '#deck-back');
  card.setAttribute('x', '-38');
  card.setAttribute('y', '-55');
  card.setAttribute('width', '76');
  card.setAttribute('height', '110');
  orbit.append(card);
  return {card, angle: index * Math.PI * 2 / 9, depth: 0};
});
const randomButton = byId('random');
const status = byId('status');
const studentSelect = byId('student');
const studentSearch = byId('student-search');
const storageKey = 'biocourse.class-draw.v1';
const answered = new Set();
let roster = [];
let currentStudent = null;
let skippedAlias = null;
let drawing = false;

function restoreRound() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const aliases = new Set(roster.map(student => student.alias));
    if (Array.isArray(saved?.answered)) {
      for (const alias of saved.answered) {
        if (aliases.has(alias)) answered.add(alias);
      }
    }
    if (aliases.has(saved?.skippedAlias)) skippedAlias = saved.skippedAlias;
  } catch {
    byId('storage-note').hidden = false;
  }
}

function saveRound() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({answered: [...answered], skippedAlias}));
  } catch {
    byId('storage-note').hidden = false;
  }
}

function remainingStudents() {
  return roster.filter(student => !answered.has(student.alias));
}

function updateStudentOptions() {
  const query = studentSearch.value.trim().toUpperCase();
  const matches = remainingStudents().filter(student =>
    student.name.toUpperCase().includes(query) ||
    student.alias.toUpperCase().includes(query) ||
    student.number.includes(query) ||
    (/^\d+$/.test(query) && Number(query) === Number(student.number))
  );
  const placeholder = new Option(matches.length ? '选择同学' : '没有匹配的同学', '');
  placeholder.disabled = true;
  studentSelect.replaceChildren(placeholder, ...matches.map(student =>
    new Option(`${student.name} · ${student.number}`, student.alias)
  ));
  studentSelect.value = matches.length === 1 ? matches[0].alias : '';
}

function render(message) {
  const remaining = remainingStudents();
  const complete = remaining.length === 0;
  const pending = currentStudent !== null;
  const coverage = byId('coverage');
  coverage.max = roster.length;
  coverage.value = answered.size;
  byId('progress-label').textContent = `已回答 ${answered.size} / ${roster.length} 人`;
  status.textContent = message || (complete ? '本轮人人都有机会啦！可开启新一轮。' : '任选一张牌，或点击随机翻牌。');
  randomButton.hidden = pending;
  randomButton.disabled = complete;
  byId('result-actions').hidden = !pending;
  for (const card of cards) card.disabled = complete || pending;
  updateStudentOptions();
  byId('manual').hidden = complete;
  byId('manual-empty').hidden = !complete;
}

function resetDeck() {
  stage.classList.remove('has-result', 'is-extracting', 'is-turned');
  drawnAlias.textContent = '';
  drawnNumber.textContent = '';
  currentStudent = null;
}

function spinDeck(winner) {
  const circle = Math.PI * 2;
  const start = Math.random() * circle;
  const direction = Math.random() < .5 ? -1 : 1;
  const stoppingAngle = Math.PI / 2 - winner.angle;
  const extraTurn = ((stoppingAngle - start) * direction + circle * 2) % circle;
  const distance = (circle * 2 + extraTurn) * direction;
  const duration = 2250;
  let started;

  return new Promise(resolve => {
    function frame(now) {
      started ??= now;
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 2.5;
      const rotation = start + distance * eased;
      for (const slot of orbitCards) {
        const angle = slot.angle + rotation;
        slot.depth = Math.sin(angle);
        const x = 340 + Math.cos(angle) * 237;
        const y = 149 + slot.depth * 82;
        const scale = .73 + slot.depth * .19;
        const tilt = Math.cos(angle) * 26;
        slot.card.setAttribute('transform', `translate(${x} ${y}) rotate(${tilt}) scale(${scale})`);
        slot.card.setAttribute('opacity', String(.74 + slot.depth * .25));
      }
      // Draw the near side last so its cards visibly pass in front.
      const layers = [...orbitCards].sort((a, b) => a.depth - b.depth);
      for (const [index, slot] of layers.entries()) {
        if (orbit.children[index] !== slot.card) orbit.insertBefore(slot.card, orbit.children[index]);
      }
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
}

async function revealFromOrbit(symbol, student) {
  for (const slot of orbitCards) slot.card.style.visibility = '';
  byId('reveal-symbol').setAttribute('href', '#' + symbol);
  const winner = orbitCards[Math.floor(Math.random() * orbitCards.length)];
  await spinDeck(winner);

  const from = winner.card.getBoundingClientRect();
  const to = revealCard.getBoundingClientRect();
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  const scale = from.width / to.width;
  winner.card.style.visibility = 'hidden';
  stage.classList.add('is-extracting');
  status.textContent = '已抽出一张牌，正在翻开…';

  await revealCard.animate([
    {transform: `translate(${x}px, ${y}px) scale(${scale})`},
    {transform: 'translate(0, 0) scale(1)'}
  ], {duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)'}).finished;
  const turn = revealInner.animate(
    [{transform: 'rotateY(0deg)'}, {transform: 'rotateY(180deg)'}],
    {duration: 630, easing: 'cubic-bezier(.45,.05,.3,1)', fill: 'forwards'}
  );
  await turn.finished;
  stage.classList.add('is-turned');
  turn.cancel();

  drawnNumber.textContent = `序号 ${student.number}`;
  drawnAlias.textContent = student.name;
  stage.classList.add('has-result');
  await revealCard.querySelector('.result-name').animate([
    {opacity: 0, transform: 'translateY(6px)'},
    {opacity: 1, transform: 'translateY(0)'}
  ], {duration: 640, easing: 'ease-out'}).finished;
}

async function draw(card) {
  if (drawing || currentStudent) return;
  const remaining = remainingStudents();
  if (!remaining.length) return;
  // A skipped student sits out the next draw unless they are the only one left.
  const pool = remaining.length > 1 ? remaining.filter(student => student.alias !== skippedAlias) : remaining;
  const tickets = pool.flatMap(student => student.earned === 0 ? [student, student] : [student]);
  const picked = tickets[Math.floor(Math.random() * tickets.length)];
  const controls = byId('class-controls');
  drawing = true;
  for (const option of cards) option.disabled = true;
  randomButton.disabled = true;
  randomButton.textContent = '翻牌中…';
  controls.inert = true;
  status.textContent = '牌堆正在轮转洗牌…';
  stage.classList.add('is-drawing');
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await new Promise(resolve => setTimeout(resolve, 450));
    } else {
      await revealFromOrbit(card.dataset.symbol, picked);
    }
  } catch {
    // Still announce the pick if the browser interrupts an animation.
  }

  currentStudent = picked;
  drawnNumber.textContent = `序号 ${picked.number}`;
  drawnAlias.textContent = picked.name;
  stage.classList.add('has-result');
  stage.classList.remove('is-drawing', 'is-extracting');
  controls.inert = false;
  drawing = false;
  randomButton.textContent = '随机翻一张';
  render(`请 ${picked.name}（${picked.number}号）同学回答。`);
  byId('answered').focus({preventScroll: true});
}

function recordAnswer(alias) {
  answered.add(alias);
  if (alias === currentStudent?.alias) resetDeck();
  if (alias === skippedAlias) skippedAlias = null;
  saveRound();
  const finished = answered.size === roster.length;
  render(`已登记 ${alias}。${finished ? ' 本轮全班已回答，可开启新一轮。' : ''}`);
}

async function loadRoster() {
  byId('retry').hidden = true;
  status.textContent = '正在加载班级名单…';
  try {
    const response = await fetch(window.POINTS_API||'../points/scores.public.json', {cache: 'no-store', signal: AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('名单暂不可用');
    const {students} = await response.json();
    if (!Array.isArray(students) || !students.length ||
        students.some(student => !/^\p{Script=Han}[A-Z]{1,2}$/u.test(student?.alias) || !/^\p{Script=Han}{1,8}$/.test(student?.name) || !/^\d{2}$/.test(student.number) || !Number.isInteger(student.earned)) ||
        new Set(students.map(student => student.alias)).size !== students.length ||
        new Set(students.map(student => student.number)).size !== students.length) {
      throw new Error('名单格式错误');
    }
    roster = students.map(({number, alias, name, earned}) => ({number, alias, name, earned})).sort((a, b) => a.number.localeCompare(b.number));
  } catch {
    status.textContent = '暂时无法读取班级名单，请重新加载。';
    byId('retry').hidden = false;
    return;
  }
  restoreRound();
  byId('class-controls').hidden = false;
  byId('progress-box').hidden = false;
  render();
}

for (const card of cards) card.addEventListener('click', () => draw(card));
studentSearch.addEventListener('input', updateStudentOptions);
randomButton.addEventListener('click', () => draw(cards[Math.floor(Math.random() * cards.length)]));
byId('retry').addEventListener('click', loadRoster);
byId('answered').addEventListener('click', () => {
  if (!currentStudent) return;
  // Once another student has taken the turn, a previously skipped one can be drawn again.
  skippedAlias = null;
  recordAnswer(currentStudent.alias);
  (randomButton.disabled ? byId('reset') : randomButton).focus({preventScroll: true});
});
byId('skip').addEventListener('click', () => {
  if (!currentStudent) return;
  skippedAlias = currentStudent.alias;
  resetDeck();
  saveRound();
  const message = remainingStudents().length === 1 ?
    '本轮只剩这位同学，可以稍后再抽，或开启新一轮。' :
    '已跳过，下次抽取会先请另一位同学。';
  render(message);
  randomButton.focus({preventScroll: true});
});
byId('manual').addEventListener('submit', event => {
  event.preventDefault();
  if (drawing) return;
  if (remainingStudents().some(student => student.alias === studentSelect.value)) {
    recordAnswer(studentSelect.value);
    (byId('manual').hidden ? byId('reset') : studentSelect).focus({preventScroll: true});
  }
});
byId('reset').addEventListener('click', () => {
  if (drawing) return;
  if ((answered.size || currentStudent) && !confirm('开启新一轮会清空本设备的本轮回答记录，确定继续？')) return;
  answered.clear();
  skippedAlias = null;
  resetDeck();
  saveRound();
  render('新一轮开始了，请翻牌。');
  randomButton.focus({preventScroll: true});
});

loadRoster();
