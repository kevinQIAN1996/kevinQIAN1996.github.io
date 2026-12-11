'use strict';

const $ = id => document.getElementById(id);
const pendingKey = 'biocourse.reward-pending.v1';
let students = [];
let prizes = [
  {key:'homework',label:'免去生物作业一次',icon:'📖',weight:10},
  {key:'song',label:'点歌一首',icon:'🎵',weight:20},
  {key:'sticker',label:'贴纸一张',icon:'🌟',weight:30},
  {key:'thanks',label:'谢谢惠顾',icon:'🍀',weight:35},
  {key:'stationery',label:'文具小盲盒',icon:'🎁',weight:5},
];
let selected = '';
let code = '';
let verified = false;
let busy = false;
let pending = null;
let history = [];
let spin;

try {
  const saved = JSON.parse(localStorage.getItem(pendingKey));
  if (/^\d{2}$/.test(saved?.number) && /^[a-f0-9-]{36}$/i.test(saved?.id)) pending = saved;
} catch { /* A failed request remains recoverable during this visit. */ }

function savePending() {
  try {
    if (pending) localStorage.setItem(pendingKey, JSON.stringify(pending));
    else localStorage.removeItem(pendingKey);
  } catch { /* Server-side idempotency still protects retries in this page. */ }
}

function prizeRow(prize, card = false) {
  const row = document.createElement(card ? 'li' : 'div');
  row.className = card ? '' : 'prize-row';
  const icon = document.createElement('span');
  icon.className = 'symbol';
  icon.textContent = prize.icon;
  const label = document.createElement(card ? 'strong' : 'span');
  label.textContent = prize.label;
  row.append(icon, label);
  if (card) {
    const probability = document.createElement('small');
    probability.textContent = prize.weight + '%';
    row.append(probability);
  }
  return row;
}

function renderPrizes() {
  $('prizes').replaceChildren(...prizes.map(prize => prizeRow(prize, true)));
  if (!busy) {
    $('strip').replaceChildren(...Array.from({length:100}, (_, index) => prizeRow(prizes[index % prizes.length])));
    $('strip').style.transform = 'translateY(-84px)';
  }
}

function available(student) {
  return student ? student.earned - (student.spent || 0) : 0;
}

function controls() {
  const student = students.find(item => item.number === selected);
  $('earned').textContent = student?.earned ?? '—';
  $('spent').textContent = student ? student.spent || 0 : '—';
  $('balance').textContent = student ? available(student) : '—';
  $('draw').disabled = busy || !verified || !student || !window.POINTS_API ||
    (!pending && (available(student) < 5 || !$('consent').checked));
  $('draw').textContent = busy ? '正在核销并抽取…' : pending ? '查询上一次抽取结果' : '使用 5 积分 · 抽取一次';
  $('student').disabled = busy || Boolean(pending) || !students.length;
  $('search').disabled = busy || Boolean(pending);
  $('consent').disabled = busy || Boolean(pending);
  $('connect').disabled = busy;
  $('refresh').disabled = busy;
}

function options() {
  const query = $('search').value.trim().normalize('NFKC').toUpperCase();
  const matches = students.filter(student =>
    `${student.name} ${student.alias} ${student.number}`.toUpperCase().includes(query) ||
    (/^\d+$/.test(query) && Number(query) === Number(student.number)));
  if (pending) selected = pending.number;
  const visible = pending ? students.filter(student => student.number === pending.number) : matches;
  $('student').replaceChildren(new Option('请选择同学', ''), ...visible.map(student =>
    new Option(`${student.name} · ${student.number}`, student.number)));
  if (!pending && query && matches.length === 1) selected = matches[0].number;
  if (!visible.some(student => student.number === selected)) selected = '';
  $('student').value = selected;
  controls();
}

function renderHistory() {
  const filtered = $('only-selected').checked ? history.filter(item => item.number === selected) : history;
  $('history').replaceChildren();
  const names = new Map(students.map(student => [student.number,student.name]));
  for (const item of filtered) {
    const row = document.createElement('li');
    const title = document.createElement('strong');
    title.textContent = `${names.get(item.number) || '同学'} · ${item.number}　${item.prize_label}`;
    const debit = document.createElement('span');
    debit.className = 'debit';
    debit.textContent = `核销 ${item.cost} 积分`;
    const stamp = document.createElement('small');
    stamp.textContent = new Date(item.stamp).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
    row.append(title,debit,stamp);
    $('history').append(row);
  }
  $('history-note').textContent = verified
    ? filtered.length ? '已保存的核销记录，由老师安排奖励兑现。' : '当前还没有核销记录。'
    : '记录保存在积分后台，教师核对后读取。';
}

function applyBoard(data) {
  students = [...data.students].sort((a,b) => a.number.localeCompare(b.number));
  if (data.rewards?.prizes?.length && !busy) { prizes = data.rewards.prizes; renderPrizes(); }
  options();
  renderHistory();
}

async function api(action, fields = {}) {
  const response = await fetch(window.POINTS_API, {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,code,...fields}), signal:AbortSignal.timeout(15000)
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || '服务暂不可用');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function connect() {
  if (busy) return;
  const entered = $('teacher-code').value;
  if (entered) code = entered;
  if (!code) { $('status').textContent = '请先输入教师口令核对。'; $('teacher-code').focus(); return; }
  busy = true;
  controls();
  $('status').textContent = '正在向积分后台核对…';
  try {
    const data = await api('reward-history');
    if (data.rewards?.cost !== 5) throw Error('奖励规则尚未接通，请稍后重试。');
    verified = true;
    history = data.draws || [];
    $('teacher-code').value = '';
    window.cacheClassRoster(data);
    applyBoard(data);
    $('source').textContent = '已联网核对 · ' + new Date(data.updatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
    $('status').textContent = pending ? '发现上次未确认的抽取。请查询原结果，不会重复核销。' : '积分已核对，请选择同学并确认本次使用 5 积分。';
  } catch (error) {
    verified = false;
    if (error.status === 401) code = '';
    $('status').textContent = error.status ? error.message : '暂时无法连接积分后台。名单可查看，联网核对后才能核销。';
  } finally { busy = false; renderPrizes(); controls(); }
}

function startSpin() {
  $('strip').replaceChildren(...Array.from({length:100}, (_, index) => prizeRow(prizes[index % prizes.length])));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  spin = $('strip').animate([
    {transform:'translateY(0)'}, {transform:`translateY(-${84 * prizes.length * 4}px)`}
  ], {duration:1200,iterations:Infinity,easing:'linear'});
}

async function stopSpin(prizeKey) {
  if (!prizes.some(prize => prize.key === prizeKey)) { spin?.cancel(); return; }
  const transform = new DOMMatrixReadOnly(getComputedStyle($('strip')).transform);
  const current = transform.m42;
  spin?.cancel();
  spin = null;
  const start = Math.ceil(-current / 84) + 12;
  let target = start;
  while (prizes[target % prizes.length].key !== prizeKey) target++;
  const end = -(target - 1) * 84;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await $('strip').animate([{transform:`translateY(${current}px)`},{transform:`translateY(${end}px)`}],
      {duration:1400,easing:'cubic-bezier(.12,.7,.12,1)'}).finished;
  }
  $('strip').style.transform = `translateY(${end}px)`;
}

async function draw() {
  if (busy || !verified || !selected) return;
  if (!pending && (!$('consent').checked || available(students.find(student => student.number === selected)) < 5)) return;
  const recovering = Boolean(pending);
  pending ||= {id:crypto.randomUUID(),number:selected};
  savePending();
  busy = true;
  controls();
  $('result-caption').textContent = recovering ? '正在找回原来的抽取' : '让小惊喜转一会儿';
  $('result-title').textContent = '奖励滚轴正在转动';
  $('result-detail').textContent = '结果与积分核销一起确认，请稍等。';
  $('status').textContent = '正在读取已保存的抽取结果…';
  const started = Date.now();
  startSpin();
  try {
    const data = await api('draw',pending);
    const prize = data.draw;
    if (!prize || prize.id !== pending.id || prize.number !== pending.number || prize.cost !== 5) throw Error('结果未确认');
    await new Promise(resolve => setTimeout(resolve,Math.max(0,1200 - (Date.now()-started))));
    // A cancelled animation must never hide a committed redemption.
    try { await stopSpin(prize.prize_key); } catch { spin?.cancel(); }
    const student = data.students.find(item => item.number === prize.number);
    $('result-caption').textContent = `${student.name} · ${student.number}`;
    $('result-title').textContent = prize.prize_label;
    $('result-detail').textContent = `已核销 5 积分，剩余 ${available(student)} 积分。`;
    $('status').textContent = prize.prize_key === 'thanks' ? '这次是谢谢惠顾，核销记录已保存。继续把努力攒起来。' : '奖励已记下，请联系老师兑现。';
    history = data.draws || history;
    pending = null;
    savePending();
    $('consent').checked = false;
    window.cacheClassRoster(data);
    applyBoard(data);
  } catch (error) {
    spin?.cancel();
    spin = null;
    $('result-title').textContent = '这次结果还需确认';
    $('result-detail').textContent = '请保留页面，重新查询同一条抽取记录。';
    if ([400,404,409].includes(error.status)) {
      pending = null;
      savePending();
      $('result-title').textContent = '本次未核销';
      $('result-detail').textContent = error.message;
    }
    if (error.status === 401) { verified = false; code = ''; }
    $('status').textContent = pending ? '连接中断，未确认结果。点击查询原结果会沿用同一编号，不会重复扣分。' : error.message;
  } finally { busy = false; controls(); }
}

$('search').addEventListener('input',options);
$('student').addEventListener('change',() => { selected=$('student').value; $('consent').checked=false; controls(); renderHistory(); });
$('consent').addEventListener('change',controls);
$('teacher-form').addEventListener('submit',event => { event.preventDefault(); void connect(); });
$('refresh').addEventListener('click',connect);
$('draw').addEventListener('click',draw);
$('only-selected').addEventListener('change',renderHistory);
window.addEventListener('class-roster-updated',event => { applyBoard(event.detail.data); });
window.addEventListener('pagehide',() => { code=''; verified=false; });
window.addEventListener('pageshow',event => {
  if (event.persisted) {
    controls();
    $('status').textContent = '请重新输入教师口令核对积分。';
  }
});
renderPrizes();
window.loadClassRoster().then(({data,updated}) => {
  applyBoard(data);
  $('source').textContent = '名单已就绪 · 积分参考 ' + updated + '。核销前请联网核对。';
  if (pending) $('status').textContent = '有一条上次未确认的抽取，请先由教师核对，再查询原结果。';
});
