'use strict';
const $=selector=>document.querySelector(selector);
const ns='http://www.w3.org/2000/svg';
let dataset, whiteTheme=false;
function publicAlias(alias){return String(alias).replace(/\d{2}$/,'');}
function element(name,attributes={},text){
  const node=document.createElementNS(ns,name);
  for(const [key,value] of Object.entries(attributes))node.setAttribute(key,String(value));
  if(text!==undefined)node.textContent=text;
  return node;
}
function calculate(period,metric){
  if(dataset.public){
    const sorted=dataset.students.map(s=>({...s,spent:s.spent||0,balance:(s.balance ?? s.earned ?? 0)}))
      .sort((a,b)=>b[metric]-a[metric]||publicAlias(a.alias).localeCompare(publicAlias(b.alias),'zh-CN'))
    let last;
    let rank=0;
    return sorted.map((s,i)=>{if(s[metric]!==last)rank=i+1;last=s[metric];return {...s,rank};});
  }
  const all=period==='all';
  const active=dataset.entries.filter(e=>all||e.month===period);
  const until=dataset.entries.filter(e=>all||e.month<=period);
  const values=dataset.students.map(s=>{
    const my=active.filter(e=>e.student===s.id);
    return {...s,earned:my.filter(e=>e.kind==='earn').reduce((n,e)=>n+e.delta,0),
      spent:-my.filter(e=>e.kind==='spend').reduce((n,e)=>n+e.delta,0),
      balance:until.filter(e=>e.student===s.id).reduce((n,e)=>n+e.delta,0)};
  }).sort((a,b)=>b[metric]-a[metric]||a.id.localeCompare(b.id));
  let last, rank;
  return values.map((s,i)=>{
    if(last!==s[metric])rank=i+1;
    last=s[metric];
    return {...s,rank};
  });
}
function render(){
  if(!dataset)return;
  const period='all';
  const metric='earned';
  const values=calculate(period,metric);
  const query=$('#search').value.trim().toUpperCase();
  const shown=values.filter(s=>!query||publicAlias(s.alias).toUpperCase().includes(query)||s.id.includes(query)||(/^\d+$/.test(query)&&Number(query)===Number(s.id)));
  const metricName=metric==='balance'?'可用余额':'获得积分';
  $('#chart-title').textContent=(period==='all'?'累计':period)+' · '+metricName;
  const sum=key=>values.reduce((n,s)=>n+s[key],0);
  $('#metrics').replaceChildren(...[[48,'位同学'],[sum('earned'),'分累计获得']].map(([n,label])=>{
    const div=document.createElement('div');
    div.append(Object.assign(document.createElement('b'),{textContent:n}),document.createTextNode(label));
    return div;
  }));
  const width=820, left=144, right=58, top=38, step=29;
  const height=top+shown.length*step+52;
  const max=Math.max(10,...values.map(s=>Math.abs(s[metric])));
  const min=Math.min(0,...values.map(s=>s[metric]));
  const x=v=>left+(v-min)/(max-min)*(width-left-right);
  const svg=element('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':shown.length+' 位同学的'+metricName+'排名',style:'display:block;width:100%;height:auto'});
  svg.append(element('rect',{x:left,y:top-15,width:width-left-right,height:shown.length*step+22,fill:whiteTheme?'#fff':'#ebebeb',stroke:whiteTheme?'#334155':'none'}));
  for(let i=0;i<=10;i++){
    const value=min+(max-min)*i/10;
    const position=x(value);
    svg.append(element('line',{x1:position,x2:position,y1:top-15,y2:height-40,stroke:whiteTheme?'#d1d5db':'white','stroke-width':i%2===0?1.5:.75}));
    if(i%2===0)svg.append(element('text',{x:position,y:height-18,'text-anchor':'middle','font-size':14,fill:'#263b32'},Number(value.toFixed(1))));
  }
  shown.forEach((s,i)=>{
    const y=top+i*step;
    const color=s.rank<=3&&s[metric]>0?'#00a087':'#3c5488';
    svg.append(element('line',{x1:left,x2:width-right,y1:y+6,y2:y+6,stroke:whiteTheme?'#e5e7eb':'white'}));
    svg.append(element('text',{x:left-12,y:y+11,'text-anchor':'end','font-size':15,fill:'#142d23'},s.rank+'  '+s.id+' · '+publicAlias(s.alias)));
    if(s[metric]!==0)svg.append(element('rect',{x:Math.min(x(s[metric]),x(0)),y:y-3,width:Math.abs(x(s[metric])-x(0)),height:18,rx:2,fill:color}));
    else svg.append(element('circle',{cx:x(0),cy:y+6,r:3,fill:'#3c5488'}));
    svg.append(element('text',{x:x(s[metric])+8,y:y+11,'font-size':15,fill:'#142d23','font-weight':700},s[metric]));
  });
  if(!shown.length)svg.append(element('text',{x:width/2,y:top,'text-anchor':'middle','font-size':16,fill:'#142d23'},'没有找到该代号'));
  $('#plot').replaceChildren(svg);
}
function mount(data){
  if(!Array.isArray(data.students)||data.students.length!==48||!Array.isArray(data.entries))throw Error('Invalid data');
  dataset=data;
  $('#updated').textContent='数据更新 '+data.updated+' · '+(data.confirmedThrough?'已核对至 '+data.confirmedThrough:'等待首周确认');
  $('#notice').textContent=data.notice||'';
  $('#notice').hidden=!data.notice;
  if($('#gate'))$('#gate').hidden=true;
  if($('#loading'))$('#loading').hidden=true;
  $('#board').hidden=false;
  render();
}
async function loadPublic(){
  try{
    const response=await fetch('./scores.public.json',{cache:'no-cache'});
    if(!response.ok)throw Error('network');
    const data=await response.json();
    if(!Array.isArray(data.students)||data.students.length!==48)throw Error('invalid');
    dataset={...data,public:true,entries:[],students:data.students.map((s,i)=>({...s,id:s.number||String(i+1).padStart(2,'0')}))};
    $('#loading').hidden=true;$('#board').hidden=false;render();
  }catch(error){
    $('#status').textContent='积分榜暂时无法加载，请稍后刷新页面。';
  }
}
$('#search').oninput=render;
$('#theme').onclick=()=>{
  whiteTheme=!whiteTheme;
  $('#theme').textContent=whiteTheme?'切换灰底图表':'切换白底图表';
  $('#theme').setAttribute('aria-pressed',String(whiteTheme));render();
};
window.addEventListener('pagehide',()=>{
  dataset=undefined;$('#plot').replaceChildren();$('#metrics').replaceChildren();$('#board').hidden=true;
});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
loadPublic();
