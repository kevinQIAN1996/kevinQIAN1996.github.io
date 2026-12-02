(()=>{'use strict';
const repo='https://github.com/kevinQIAN1996/BioCourse-feedback';
const api='https://api.github.com/repos/kevinQIAN1996/BioCourse-feedback';
const list=document.getElementById('feedbackList'),status=document.getElementById('feedStatus');
const clean=s=>String(s||'').replace(/<!--[^]*?-->/g,'').replace(/https?:\/\/\S+/g,'[页面链接]').slice(0,1800);
function paint(issues,cached=false){list.replaceChildren();for(const issue of issues.filter(i=>!i.pull_request)){
 const card=document.createElement('article');card.className='feedback-card';
 const meta=document.createElement('p');meta.className='feedback-meta';meta.textContent=(issue.state==='closed'?'已处理 / 已关闭':'讨论中')+' · '+new Date(issue.updated_at).toLocaleDateString('zh-CN');
 const title=document.createElement('h3'),link=document.createElement('a');link.href=issue.html_url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=issue.title;title.append(link);
 const body=document.createElement('p');body.className='feedback-body';body.textContent=clean(issue.body);
 card.append(meta,title,body);
 if(issue.comments){const details=document.createElement('details'),summary=document.createElement('summary'),replies=document.createElement('div');summary.textContent='查看 '+issue.comments+' 条回复';details.append(summary,replies);let loaded=false;details.addEventListener('toggle',async()=>{if(!details.open||loaded)return;loaded=true;replies.textContent='正在读取回复…';try{const r=await fetch(api+'/issues/'+issue.number+'/comments?per_page=30');if(!r.ok)throw Error();const comments=await r.json();replies.replaceChildren();for(const c of comments){const p=document.createElement('p');p.className='feedback-reply';p.textContent=clean(c.body);replies.append(p);}}catch{replies.textContent='暂时无法读取回复，可点击标题进入完整讨论。';loaded=false;}});card.append(details);}
 list.append(card);
 }status.textContent=(cached?'当前显示最近一次同步的建议；实时更新暂未连接。':'已显示最近 '+list.children.length+' 条建议，阅读无需登录。');if(!list.children.length)status.textContent='暂时还没有公开建议，欢迎分享第一个课堂发现。';}
async function load(){status.textContent='正在读取已有建议…';try{const r=await fetch(api+'/issues?state=all&sort=updated&per_page=30',{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error();paint(await r.json());}catch{try{const r=await fetch('/portal-assets/feedback-snapshot.json');const data=await r.json();paint(data.issues,true);}catch{status.textContent='暂时无法读取建议，请稍后刷新或进入 GitHub 查看。';}}}
document.getElementById('refreshFeed').onclick=load;
document.querySelectorAll('[data-example]').forEach(button=>button.onclick=()=>{document.getElementById('feedbackText').value=button.dataset.example;document.getElementById('feedbackText').focus();});
document.getElementById('simpleFeedback').onsubmit=event=>{event.preventDefault();const content=document.getElementById('feedbackText').value.trim();if(!content)return;const lesson=document.getElementById('feedbackLesson').value.trim();const url=new URL(repo+'/issues/new');url.searchParams.set('title','[课堂反馈] '+(lesson||content.slice(0,35)));url.searchParams.set('body',(lesson?'课件 / 章节：'+lesson+'\n\n':'')+content+'\n\n来自网站反馈页');window.open(url.href,'_blank','noopener,noreferrer');document.getElementById('submitStatus').textContent='已打开 GitHub 预填页面；登录后点击 Submit new issue 才会正式提交。';};
load();})();
