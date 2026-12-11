'use strict';

const $ = id => document.getElementById(id);
const pendingKey = 'biocourse.reward-pending.v1';
let students = [];
let prizes = [
  {key:'pardon',label:'免去处罚一张',icon:'🕊️',weight:10},
  {key:'homework',label:'免去生物作业一次',icon:'📖',weight:10},
  {key:'song',label:'点歌一首',icon:'🎵',weight:20},
  {key:'sticker',label:'贴纸一张',icon:'🌟',weight:30},
  {key:'thanks',label:'谢谢惠顾',icon:'🍀',weight:20},
  {key:'stationery',label:'文具小盲盒',icon:'🎁',weight:10},
];
let selected = '';
let code = '';
let verified = false;
let busy = false;
let pending = null;
let history = [];
let spin;
let receipt = null;
let revealStep = 0;
const strips = [0,1,2].map(index => $('strip-' + index));

try {
  const saved = JSON.parse(localStorage.getItem(pendingKey));
  if (/^\d{2}$/.test(saved?.number) && /^[a-f0-9-]{36}$/i.test(saved?.id)) { pending = saved; revealStep = Number.isInteger(saved.step) ? Math.max(0,Math.min(2,saved.step)) : 0; }
} catch { /* A failed request remains recoverable during this visit. */ }

function savePending() {
  try {
    if (pending) localStorage.setItem(pendingKey, JSON.stringify({...pending,step:revealStep}));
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
  if (busy) return;
  for (const [index,strip] of strips.entries()) {
    strip.replaceChildren(...Array.from({length:100}, (_, row) => prizeRow(prizes[row % prizes.length])));
    strip.style.transform = 'translateY(0)';
    const revealed = Boolean(receipt) && index < revealStep;
    strip.parentElement.classList.toggle('revealed',revealed);
    strip.parentElement.classList.remove('running');
    $('step-' + index).classList.toggle('done',revealed);
    if (revealed) {
      const prizeIndex = prizes.findIndex(prize => prize.key === receipt.draw.prize_key);
      if (prizeIndex >= 0) strip.style.transform = 'translateY(' + (-(prizeIndex + prizes.length - 1) * 70) + 'px)';
    }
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
  $('draw').textContent = busy ? '图案正在转动…' : receipt ? ['揭晓第一格','揭晓第二格 · 本轮已核销','揭晓第三格 · 本轮已核销'][revealStep] : pending ? '查询上一次抽取结果' : '使用 5 积分 · 揭晓第一格';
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
    title.textContent = `${names.get(item.number) || '同学'} · ${item.number}　${pending?.id === item.id ? '本轮揭晓中' : item.prize_label}`;
    const debit = document.createElement('span');
    debit.className = 'debit';
    debit.textContent = item.voidedAt ? `已撤销 · 返还 ${item.cost} 积分 · 奖励作废` : `核销 ${item.cost} 积分`;
    const stamp = document.createElement('small');
    stamp.textContent = new Date(item.stamp).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
    if(item.voidedAt) stamp.textContent += ' · 撤销于 ' + new Date(item.voidedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}) + ' · ' + item.voidNote;
    row.append(title,debit,stamp);
    $('history').append(row);
  }
  $('history-note').textContent = verified
    ? filtered.length ? '已保存的核销记录，由老师安排奖励兑现。' : '当前还没有核销记录。'
    : '记录保存在积分后台，教师核对后读取。';
}

function applyBoard(data) {
  students = [...data.students].sort((a,b) => a.number.localeCompare(b.number));
  if (data.rewards?.prizes?.length) { prizes = data.rewards.prizes; if (!busy) renderPrizes(); }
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
    const saved = pending && history.find(item => item.id === pending.id && item.number === pending.number);
    if(saved?.voidedAt){pending=null;receipt=null;revealStep=0;savePending();}
    if (saved && !saved.voidedAt) receipt = {...data,draw:saved};
    $('teacher-code').value = '';
    window.cacheClassRoster(data);
    applyBoard(data);
    $('source').textContent = '已联网核对 · ' + new Date(data.updatedAt).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
    $('status').textContent = receipt ? '本轮已核销 5 分，可继续揭晓剩余图案。' : pending ? '发现上次未确认的抽取，请查询原结果。' : '积分已核对，确认使用 5 分后，点击三次逐格揭晓。';
  } catch (error) {
    verified = false;
    if (error.status === 401) code = '';
    $('status').textContent = error.status ? error.message : '暂时无法连接积分后台。名单可查看，联网核对后才能核销。';
  } finally { busy = false; renderPrizes(); controls(); }
}

function startSpin(index) {
  const strip = strips[index];
  strip.parentElement.classList.add('running');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  spin = strip.animate([
    {transform:'translateY(0)'}, {transform:'translateY(-' + (70 * prizes.length * 4) + 'px)'}
  ], {duration:1200,iterations:Infinity,easing:'linear'});
}

async function stopSpin(index, prizeKey) {
  const strip = strips[index];
  const prizeIndex = prizes.findIndex(prize => prize.key === prizeKey);
  if (prizeIndex < 0) { spin?.cancel(); return; }
  const current = new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42;
  spin?.cancel();
  spin = null;
  const start = Math.ceil(-current / 70) + prizes.length;
  const target = start + (prizeIndex - start % prizes.length + prizes.length) % prizes.length;
  const end = -(target - 1) * 70;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await strip.animate([{transform:'translateY(' + current + 'px)'},{transform:'translateY(' + end + 'px)'}],
      {duration:900,easing:'cubic-bezier(.12,.7,.12,1)'}).finished;
  }
  strip.style.transform = 'translateY(' + end + 'px)';
}

async function draw() {
  if (busy || !verified || !selected) return;
  if (!pending && (!$('consent').checked || available(students.find(student => student.number === selected)) < 5)) return;
  if (!pending) { revealStep = 0; receipt = null; pending = {id:crypto.randomUUID(),number:selected}; renderPrizes(); }
  savePending();
  busy = true;
  controls();
  $('result-caption').textContent = '第 ' + (revealStep + 1) + ' 格 / 共三格';
  $('result-title').textContent = '图案正在转动';
  $('result-detail').textContent = receipt ? '本轮已核销，正在揭晓下一格。' : '正在确认本轮奖励与 5 积分核销。';
  $('status').textContent = '稍等片刻，图案正在慢慢停下。';
  const started = Date.now();
  startSpin(revealStep);
  try {
    if (!receipt) {
      const data = await api('draw',{id:pending.id,number:pending.number});
      const prize = data.draw;
      if (!prize || prize.id !== pending.id || prize.number !== pending.number || prize.cost !== 5) throw Error('结果未确认');
      receipt = data;
      history = data.draws || history;
      window.cacheClassRoster(data);
      applyBoard(data);
    }
    await new Promise(resolve => setTimeout(resolve,Math.max(0,850 - (Date.now()-started))));
    try { await stopSpin(revealStep,receipt.draw.prize_key); } catch { spin?.cancel(); }
    strips[revealStep].parentElement.classList.remove('running');
    strips[revealStep].parentElement.classList.add('revealed');
    $('step-' + revealStep).classList.add('done');
    revealStep++;
    savePending();
    const student = receipt.students.find(item => item.number === pending.number);
    $('result-caption').textContent = student.name + ' · ' + student.number;
    if (revealStep < 3) {
      $('result-title').textContent = '第 ' + revealStep + ' 格已揭晓';
      $('result-detail').textContent = '本轮已核销 5 分，点击继续揭晓下一格。';
      $('status').textContent = '剩余图案属于同一轮奖励，继续揭晓即可。';
    } else {
      $('result-title').textContent = receipt.draw.prize_label;
      $('result-detail').textContent = '本轮共核销 5 积分，核销后剩余 ' + available(student) + ' 积分。';
      $('status').textContent = receipt.draw.prize_key === 'thanks' ? '本轮是谢谢惠顾，核销记录已保存。' : '奖励已记下，请联系老师兑现。';
      pending = null;
      receipt = null;
      revealStep = 0;
      savePending();
      $('consent').checked = false;
      options();
      renderHistory();
    }
  } catch (error) {
    spin?.cancel();
    spin = null;
    strips[revealStep].parentElement.classList.remove('running');
    $('result-title').textContent = '这轮还需确认';
    $('result-detail').textContent = '请保留页面，查询原来的抽取记录。';
    if ([400,404,409].includes(error.status)) {
      pending = null; receipt = null; revealStep = 0;
      savePending();
      $('result-title').textContent = '本次未核销';
      $('result-detail').textContent = error.message;
    }
    if (error.status === 401) { verified = false; code = ''; }
    $('status').textContent = pending ? '连接中断，点击查询原结果，沿用同一编号核对。' : error.message;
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
