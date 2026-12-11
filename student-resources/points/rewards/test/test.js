'use strict';
(() => {
  const $ = id => document.getElementById(id);
  let prizes = [];
  let counts = {};
  let total = 0;
  let busy = false;
  let stopped = false;
  function render() {
    $('sample-count').textContent = total.toLocaleString('zh-CN');
    $('test-table').replaceChildren();
    $('test-chart').replaceChildren();
    for (const prize of prizes) {
      const number = counts[prize.key] || 0;
      const actual = total ? number / total * 100 : 0;
      const difference = actual - prize.weight;
      const row = document.createElement('tr');
      for (const value of [prize.icon + ' ' + prize.label,prize.weight + '%',number.toLocaleString('zh-CN'),total ? actual.toFixed(2) + '%' : '—',total ? (difference > 0 ? '+' : '') + difference.toFixed(2) + ' pp' : '—']) {
        const cell = document.createElement('td');cell.textContent = value;row.append(cell);
      }
      $('test-table').append(row);
      const chartRow = document.createElement('div');chartRow.className = 'chart-row';
      const label = document.createElement('span');label.className = 'chart-label';label.textContent = prize.label;
      const track = document.createElement('div');track.className = 'bar-track';
      const fill = document.createElement('div');fill.className = 'bar-fill';fill.style.width = actual + '%';
      const target = document.createElement('span');target.className = 'bar-target';target.style.left = prize.weight + '%';
      track.append(fill,target);
      const value = document.createElement('span');value.className = 'chart-value';value.textContent = total ? actual.toFixed(2) + '%' : '—';
      chartRow.append(label,track,value);$('test-chart').append(chartRow);
    }
  }
  function controls() {
    $('start').disabled = busy || !window.POINTS_API;
    $('reset').disabled = busy;
    $('test-code').disabled = busy;
    for (const input of document.querySelectorAll('[name=size]')) input.disabled = busy;
    $('stop').hidden = !busy;
    $('stop').disabled = stopped;
  }
  async function run() {
    if (busy) return;
    const code = $('test-code').value;
    if (!code) {$('test-status').textContent = '请先输入奖励口令。';$('test-code').focus();return;}
    const target = Number(document.querySelector('[name=size]:checked').value);
    busy = true;stopped = false;controls();
    $('progress').hidden = false;$('progress').max = target;$('progress').value = 0;
    let completed = 0;
    try {
      while (completed < target && !stopped) {
        $('test-status').textContent = '正在模拟 ' + completed.toLocaleString() + ' / ' + target.toLocaleString() + ' 次…';
        const count = Math.min(1000,target-completed);
        const response = await fetch(window.POINTS_API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reward-test',code,count}),signal:AbortSignal.timeout(15000)});
        const data = await response.json();
        if (!response.ok) {const error = Error(data.error || '测试暂不可用');error.status=response.status;throw error;}
        if (data.test !== true || data.count !== count || !Array.isArray(data.prizes) || data.prizes.reduce((sum,p)=>sum+(data.counts[p.key]||0),0) !== count) throw Error('测试结果未确认，请重试。');
        const signature = value => JSON.stringify(value.map(p=>[p.key,p.weight]));
        if (prizes.length && signature(prizes) !== signature(data.prizes)) {counts={};total=0;}
        prizes = data.prizes;
        for (const prize of prizes) counts[prize.key]=(counts[prize.key]||0)+data.counts[prize.key];
        total+=count;completed+=count;
        $('progress').value = completed;
        $('last-prize').textContent = target === 1 ? '本次虚拟奖励：' + data.lastPrize.icon + ' ' + data.lastPrize.label : '本次批量测试不产生可兑现奖品。';
        render();
      }
      $('test-status').textContent = (stopped ? '已停止，' : '测试完成，') + '本次模拟 ' + completed.toLocaleString() + ' 次。没有扣除任何学生积分。';
    } catch (error) {
      if(error.status === 401) $('test-code').value='';
      $('test-status').textContent = error.message + ' 已完成的 ' + completed.toLocaleString() + ' 次保留在本页；未收到结果的批次不计入统计。';
    } finally {busy=false;controls();}
  }
  $('start').addEventListener('click',run);
  $('stop').addEventListener('click',()=>{stopped=true;controls();$('test-status').textContent='本批返回后停止，保留已完成的统计。';});
  $('reset').addEventListener('click',()=>{counts={};total=0;render();$('progress').hidden=true;$('last-prize').textContent='模拟 1 次可以直接查看一份虚拟奖励。';$('test-status').textContent='测试统计已清空，不影响正式积分与记录。';});
  window.addEventListener('pagehide',()=>{$('test-code').value='';stopped=true;});
  controls();
})();
