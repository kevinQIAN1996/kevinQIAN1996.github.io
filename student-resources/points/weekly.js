'use strict';
const $=id=>document.getElementById(id);let roster=[],page=0;const pageSize=8;const ns='http://www.w3.org/2000/svg';
function el(name,attrs={},text){const node=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;return node;}
function drawCup(student,maxScore){const id='cup-'+student.number;const height=student.score?Math.max(7,student.score/maxScore*88):0;const line=133-height;const liquid=height?`<g class="milk" clip-path="url(#${id}-liquid)"><path d="M14 ${line}H86V133H14Z" fill="url(#${id}-tea)"/><path d="M14 ${line}H86" stroke="#aa5f3f" stroke-width="2"/><g fill="#673739"><circle cx="33" cy="128" r="5"/><circle cx="44" cy="130" r="5"/><circle cx="55" cy="127" r="5"/><circle cx="66" cy="130" r="5"/></g>${height>=13?'<g fill="#673739"><circle cx="37" cy="119" r="4"/><circle cx="59" cy="119" r="4.5"/></g>':''}</g>`:'';return `<svg class="drink" viewBox="0 0 100 145" aria-hidden="true"><defs><clipPath id="${id}"><path d="M19 40H81L73 127Q72 133 66 133H34Q28 133 27 127Z"/></clipPath><clipPath id="${id}-liquid"><rect x="12" y="${line}" width="76" height="${height}"/></clipPath><linearGradient id="${id}-tea" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#f7bc82"/><stop offset="1" stop-color="#d98552"/></linearGradient></defs><ellipse cx="51" cy="137" rx="29" ry="4" fill="#aa6f5830"/><path d="m58 42 12-34 6 2-11 34" fill="#f596a8" stroke="#7a453e" stroke-width="2"/><path d="M19 40H81L73 127Q72 133 66 133H34Q28 133 27 127Z" fill="#fffdfa"/><g clip-path="url(#${id})">${liquid}<path d="M25 51l4 41m1 6 1 10" stroke="#fffdf3" stroke-width="3" stroke-linecap="round"/><path d="M75 67h-7m6 18h-6m4 18h-5m4 18h-5" stroke="#78473c" stroke-opacity=".62" stroke-width="1.3" stroke-linecap="round"/></g><path d="M19 40H81L73 127Q72 133 66 133H34Q28 133 27 127Z" fill="none" stroke="#814c3f" stroke-width="2"/><rect x="15.5" y="32" width="69" height="10" rx="4" fill="#fff2d2" stroke="#814c3f" stroke-width="2"/></svg>`;}
function render() {
  const query = $('search').value.trim().normalize('NFKC').toUpperCase();
  const numeric = /^\d+$/.test(query);
  const filtered = roster.filter(student => numeric
    ? Number(student.number) === Number(query)
    : `${student.name} ${student.alias} · ${student.number}`.toUpperCase().includes(query));
  const start = page * pageSize;
  const shown = filtered.slice(start, start + pageSize);
  $('empty').hidden = shown.length > 0;
  $('cups').hidden = !shown.length;
  const maxScore = Math.max(1, ...roster.map(student => student.score));
  $('cups').replaceChildren(...shown.map(student => {
    const item = document.createElement('li');
    item.className = 'cup';
    item.dataset.rank = student.rank;
    item.innerHTML = `<span class="score">${student.score} 分</span>${drawCup(student, maxScore)}<span class="student"><span>· ${student.number}</span></span><span class="place">第 ${student.rank} 名</span>`;
    item.querySelector('.student').prepend(`${student.name} `);
    const available = document.createElement('small');
    available.textContent = `可用 ${student.balance} 分 · 已核销 ${student.spent} 分`;
    item.append(available);
    return item;
  }));
  $('range').textContent = shown.length ? `显示 ${start + 1}–${start + shown.length} / ${filtered.length} 位同学` : '未找到同学';
  $('prev').disabled = page === 0;
  $('next').disabled = start + pageSize >= filtered.length;
}
async function load() {
  $('retry').hidden = true;
  $('status').textContent = '正在读取最新积分…';
  try {
    applyScores(await window.loadClassRoster());
  } catch {
    $('status').textContent = '积分页未能初始化，请刷新重试。';
    $('retry').hidden = false;
  }
}

function applyScores({data, updated, fromSnapshot, source}) {
    roster = data.students.map(({number, alias, name, earned, spent = 0}) => ({number, alias, name, score: earned, spent, balance: earned - spent}))
      .sort((a, b) => b.score - a.score || a.number.localeCompare(b.number));
    roster.forEach((student, index) => {
      const previous = roster[index - 1];
      student.rank = previous?.score === student.score ? previous.rank : index + 1;
    });
    const total = roster.reduce((sum, student) => sum + student.score, 0);
    $('summary').textContent = `${roster.length} 位同学 · 全班共 ${total} 分`;
    $('updated').textContent = `${fromSnapshot ? '当前记录时间' : '最近更新'}：${updated}`;
    const notice = fromSnapshot ? `正在显示${source === 'cache' ? '本机最近保存' : '随页面保存'}的积分，联网后自动核对最新记录。` : (data.notice || '');
    $('notice').textContent = notice;
    $('notice').hidden = !notice;
    render();
    $('loading').hidden = true;
    $('board').hidden = false;
}

window.addEventListener('class-roster-updated', event => applyScores(event.detail));
$('retry').addEventListener('click', load);
$('search').addEventListener('input',()=>{page=0;render()});$('prev').addEventListener('click',()=>{page--;render()});$('next').addEventListener('click',()=>{page++;render()});load();
