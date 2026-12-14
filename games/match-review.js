import { displayName } from './combat.js';
import { downloadWord, printMistakes } from './mistake-export.js';

const endpoint = window.ONLINE_CONFIG.endpoint;
const storageKey = 'wenju-pixel-match-history-v2';
const titles = { classroom: '同屏', online: '联网' };
const statuses = { wrong: '答错', timeout: '超时', exhausted: 'HP 耗尽', unclaimed: '无人抢答', interrupted: '未答' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const secret = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
const activeUploads = new Map();

function history() {
  try { return JSON.parse(localStorage.getItem(storageKey)) || []; }
  catch { return []; }
}

function remember(entry) {
  try {
    const rows = history().filter(row => row.id !== entry.id);
    localStorage.setItem(storageKey, JSON.stringify([entry, ...rows]));
    return true;
  } catch { return false; }
}

async function post(path, data) {
  const response = await fetch(endpoint + path, {
    method: 'POST',
    headers: { 'Content-Type':'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000)
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || '云端暂不可用');
  return result;
}

function uploadClassroom(entry) {
  if (!activeUploads.has(entry.id)) {
    const promise = (async () => {
      const { id, receipt, record } = entry;
      await post('/v1/archive/classroom', { id, receipt, record });
      remember({ id, receipt, mode: entry.mode, date: entry.date, names: entry.names, saved: true });
    })().finally(() => activeUploads.delete(entry.id));
    activeUploads.set(entry.id, promise);
  }
  return activeUploads.get(entry.id);
}

function classroomEntry(data, id) {
  const { history: answers, bankName, players, winner } = data;
  const cleanPlayers = players.map((p, i) => {
    const { character, correct, answered, score, damage, knockouts, maxCombo, rushPoints } = p;
    return { name: displayName(p.name, '玩家 ' + (i + 1)), character, correct, answered, score, damage, knockouts, maxCombo, rushPoints };
  });
  const history = answers.map(({ player, status, answer, elapsedSeconds, timePenalty, attack, rushPoints, rushPointsChange, question: q }) => ({
    player, status, answer, elapsedSeconds, timePenalty, attack, rushPoints, rushPointsChange,
    question: { id: q.id, question: q.question, options: q.options, correctAnswer: q.correctAnswer, explanation: q.explanation, knowledgePoint: q.knowledgePoint }
  }));
  const date = Date.now();
  const record = { mode:'classroom', bankName, players:cleanPlayers, history, result:{ winner, reason:data.endReason || 'completed', finishedAt:date } };
  return { id, date, record, receipt:secret(), mode:'classroom', names:cleanPlayers.map(p => p.name) };
}

export function saveClassroom(data, id) {
  const entry = history().find(row => row.id === id) || classroomEntry(data, id);
  if (entry.saved) return Promise.resolve();
  remember(entry);
  return uploadClassroom(entry);
}

export function saveOnline(state, receipt) {
  if (!['completed','knockout'].includes(state.result?.reason) || !state.archive?.saved) return;
  if (history().some(row => row.id === state.archive.id)) return;
  remember({ id:state.archive.id, receipt, mode:'online', date:state.result.finishedAt, names:state.players.map(p => p?.name), seat:state.mySeat, saved:true });
}

function formatTime(value) { return new Date(value).toLocaleString('zh-CN'); }

export function reviewTools(container, record, seat = null) {
  const tools = document.createElement('div');
  tools.className = 'match-review-actions';
  const add = (label, action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = action;
    tools.append(button);
  };
  const wrong = (record.history || []).filter(row => row.status in statuses && (seat === null || row.player === seat));
  const prepared = { ...record, history:wrong };
  add('打印 / 保存错题 PDF', () => printMistakes(prepared));
  add('下载错题 Word', () => downloadWord(prepared));
  tools.insertAdjacentHTML('beforeend', '<span>' + (seat === null ? '' : '仅本方 · ') + wrong.length + ' 道错题或未答题</span>');
  container.append(tools);
}

function reviewBody(record) {
  const scores = record.players.map(p => '<li><b>'+esc(p.name)+'</b> · 答对 '+p.correct+' / '+p.answered+' · 最高连击 '+p.maxCombo+' · 伤害 '+p.damage+' HP</li>').join('');
  const rows = record.history.map((r,i) => '<details><summary>第 '+(i+1)+' 题 · '+esc(record.players[r.player]?.name||'无人作答')+' · '+(statuses[r.status]||'答对')+'</summary><p>'+esc(r.question.question)+'</p><p>作答 '+esc(r.answer||'未答')+' · 正解 '+esc(r.question.correctAnswer)+'</p><p>'+esc(r.question.explanation||'')+'</p></details>').join('');
  return '<h3>'+esc(titles[record.mode])+'对局</h3><ul>'+scores+'</ul>'+rows;
}

export function openHistory() {
  const dialog = document.createElement('dialog');
  dialog.className = 'match-history';
  dialog.innerHTML = '<button type="button" class="match-close">关闭</button><h2>我的对局记录</h2><p>此浏览器保存复盘入口。云端记录保留 180 天。</p><div class="match-list"></div><div class="match-detail" aria-live="polite"></div>';
  const list = dialog.querySelector('.match-list'), detail = dialog.querySelector('.match-detail');
  const rows = history();
  list.textContent = rows.length ? '' : '此浏览器暂时没有已完成的对局。';
  for (const row of rows) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = titles[row.mode]+' · '+row.names.join(' / ')+' · '+formatTime(row.date)+(row.saved?'':' · 等待云端保存');
    button.onclick = async () => {
      detail.textContent = '正在读取…';
      try {
        const record = row.record || (await post('/v1/archive/read', {id:row.id,receipt:row.receipt})).record;
        detail.innerHTML = reviewBody(record);
        reviewTools(detail, record, row.seat ?? null);
        if (!row.saved) {
          try { await uploadClassroom(row); button.textContent = button.textContent.replace('等待云端保存','已保存'); }
          catch { button.textContent = button.textContent.replace('等待云端保存','云端暂不可用'); }
        }
      } catch (error) { detail.textContent = error.message; }
    };
    list.append(button);
  }
  dialog.querySelector('.match-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove(), { once:true });
  document.body.append(dialog);
  dialog.showModal();
}

const retryPending = () => {
  for (const row of history().filter(row => !row.saved && row.record)) uploadClassroom(row).catch(() => {});
};
window.addEventListener('online', retryPending);
retryPending();
document.querySelectorAll('[data-match-history]').forEach(button => button.addEventListener('click', openHistory));
window.PixelMatchReview = { saveClassroom, saveOnline, reviewTools, openHistory };
