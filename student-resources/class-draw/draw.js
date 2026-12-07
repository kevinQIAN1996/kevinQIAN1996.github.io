'use strict';

const byId = id => document.getElementById(id);
const deck = byId('deck');
const cards = [...deck.querySelectorAll('.card')];
const randomButton = byId('random');
const status = byId('status');
const studentSelect = byId('student');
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
  const placeholder = new Option('选择代号', '');
  placeholder.disabled = true;
  studentSelect.replaceChildren(placeholder, ...remaining.map(student => new Option(student.alias, student.alias)));
  studentSelect.value = '';
  byId('manual').hidden = complete;
  byId('manual-empty').hidden = !complete;
}

function resetDeck() {
  for (const card of cards) {
    card.classList.remove('flipped');
    card.querySelector('.alias').textContent = '';
  }
  currentStudent = null;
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
  status.textContent = '正在洗牌…';
  deck.classList.add('shuffling');

  let turn;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await new Promise(resolve => setTimeout(resolve, 450));
    deck.classList.remove('shuffling');
  } else {
    const face = card.querySelector('.card-inner');
    await face.animate([
      {transform: 'rotateY(0deg)'},
      {transform: 'rotateY(-30deg)'},
      {transform: 'rotateY(30deg)'},
      {transform: 'rotateY(-20deg)'},
      {transform: 'rotateY(0deg)'}
    ], {duration: 960, easing: 'ease-in-out'}).finished;
    deck.classList.remove('shuffling');
    card.classList.add('turning');
    status.textContent = '正在翻开…';
    turn = face.animate(
      [{transform: 'rotateY(0deg)'}, {transform: 'rotateY(180deg)'}],
      {duration: 640, easing: 'cubic-bezier(.45, .05, .3, 1)', fill: 'forwards'}
    );
    await turn.finished;
  }

  currentStudent = picked;
  card.querySelector('.alias').textContent = picked.alias;
  card.classList.remove('turning');
  card.classList.add('flipped');
  turn?.cancel();
  controls.inert = false;
  drawing = false;
  randomButton.textContent = '随机翻一张';
  render(`请 ${picked.alias} 同学回答。`);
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
    const response = await fetch('../points/scores.public.json', {cache: 'no-cache', signal: AbortSignal.timeout(10000)});
    if (!response.ok) throw new Error('名单暂不可用');
    const {students} = await response.json();
    if (!Array.isArray(students) || !students.length ||
        students.some(student => !/^\p{Script=Han}[A-Z]{1,2}$/u.test(student?.alias) || !Number.isInteger(student.earned)) ||
        new Set(students.map(student => student.alias)).size !== students.length) {
      throw new Error('名单格式错误');
    }
    roster = students.map(({alias, earned}) => ({alias, earned}));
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
