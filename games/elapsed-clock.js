/* V3 classroom clock: elapsed time, with an escalating HP cost after a grace period. */
(()=>{
'use strict';
const grace=30,interval=10;
const rules='正计时：前 30 秒免费；随后每完成 10 秒，依次扣 1、2、4、8… HP。首次扣血在用时 40 秒。作答后停止扣血；HP 耗尽则结算本局。';
const priorAnswer=GameManager.answer,priorRush=GameManager.answerRush;
GameManager.timer.stop();
const clock={
 active:false,id:null,startedAt:0,steps:0,elapsed:0,
 start(){this.stop();this.active=true;this.startedAt=Date.now();this.steps=0;this.elapsed=0;this.battle=GameManager.battle;this.question=this.battle?.question;this.sync();if(this.active)this.id=setInterval(()=>this.sync(),100);},
 stop(){this.active=false;clearInterval(this.id);this.id=null;},
 expired(){return false;},
 sync(){
  if(!this.active)return;
  const b=GameManager.battle;
  if(b!==this.battle||b?.question!==this.question||!['PLAYER_QUESTION','RUSH_OPEN','RUSH_ANSWER'].includes(b?.state)){this.stop();return;}
  this.elapsed=Math.max(0,Math.floor((Date.now()-this.startedAt)/1000));
  const owner=b.state==='PLAYER_QUESTION'?b.current:b.state==='RUSH_ANSWER'?b.rushOwner:null;
  // Waiting for a buzzer is shared, unowned time. The claimant gets a fresh personal clock.
  if(owner!==null){
   const record=b.activeRecord;if(record)record.elapsedSeconds=this.elapsed;
   const due=Math.min(8,Math.max(0,Math.floor((this.elapsed-grace)/interval)));
   while(this.steps<due&&this.active){
    this.steps++;const p=b.players[owner],loss=Math.min(p.hp,2**(this.steps-1));p.hp-=loss;p.timePenalty=(p.timePenalty||0)+loss;
    if(record)record.timePenalty=(record.timePenalty||0)+loss;
    GameManager.refreshHUD();
    if(p.hp===0){
     this.stop();b.players[1-owner].knockouts++;b.knockout=owner;
     if(record){record.exhausted=true;record.status='timeout';record.answer=null;}
     p.answered++;
     b.finalize();
     AudioManager.play('win');
     GameManager.resultPage();
     return;
    }
   }
  }
  this.paint();
 },
 paint(){
  const timer=document.getElementById('timer');if(!timer)return;
  timer.textContent='用时 '+this.elapsed+' 秒';timer.setAttribute('aria-label','已用时间 '+this.elapsed+' 秒');timer.classList.toggle('urgent',this.elapsed>grace&&GameManager.battle?.state!=='RUSH_OPEN');
  let hint=document.getElementById('elapsedHint');if(!hint){hint=document.createElement('p');hint.id='elapsedHint';hint.className='elapsed-hint';hint.setAttribute('role','status');document.getElementById('questionPanel')?.append(hint);}
  if(!hint)return;
  if(GameManager.battle?.state==='RUSH_OPEN'){hint.textContent='等待抢答，暂不扣血。抢到后开始个人正计时。';return;}
  const nextAt=grace+(this.steps+1)*interval;
  hint.textContent=this.elapsed<=grace?'前 30 秒免费思考；首次扣血在第 40 秒。':'下一次扣血：用时 '+nextAt+' 秒时扣 '+2**this.steps+' HP · 本题累计扣 '+(GameManager.battle?.activeRecord?.timePenalty||0)+' HP';
 }
};
GameManager.timer=clock;
GameManager.answer=function(key){clock.sync();if(this.battle?.state==='PLAYER_QUESTION')return priorAnswer.call(this,key);};
GameManager.answerRush=function(key,player){if(this.battle?.state!=='RUSH_ANSWER'||player!==this.battle.rushOwner)return;clock.sync();if(this.battle?.state==='RUSH_ANSWER')return priorRush.call(this,key,player);};
GameManager.armRush=function(){if(!this.battle?.armRush())return;this.openRush();};
const priorPanel=GameManager.renderQuestionPanel;
GameManager.renderQuestionPanel=function(){
 priorPanel.call(this);const panel=document.getElementById('questionPanel');if(!panel)return;
 if(this.battle?.state==='TURN_SWITCH'){const text=panel.querySelector('.turn-ready p');if(text)text.textContent='请把操作权交给玩家 '+(this.battle.current+1)+'。点击后开始正计时，前 30 秒不扣血。';}
 if(this.battle?.state==='RUSH_READY'){const start=panel.querySelector('[data-action="rush-ready"]');if(start)start.textContent='双方准备好 · 显示题目';}
 if(this.battle?.state==='RUSH_OPEN'){const note=panel.querySelector('.tiny.muted');if(note)note.textContent='等待抢答不倒计时、不扣血；抢到后使用个人正计时。';}
 if(this.battle?.state==='RUSH_ANSWER'){const note=panel.querySelector('.claim-banner');if(note)note.textContent=note.textContent.replace('10 秒内完成','正计时作答');}
 const timer=panel.querySelector('#timer');if(timer){timer.textContent='用时 0 秒';timer.setAttribute('aria-label','已用时间');if(clock.active)clock.paint();}
 if(this.battle?.activeRecord?.exhausted){for(const p of panel.querySelectorAll('p')){if(p.textContent.includes('未作答（超时）'))p.innerHTML=p.innerHTML.replace('未作答（超时）','未作答（HP 耗尽）');}const note=document.createElement('p');note.className='elapsed-hint';note.textContent='本题因耗时扣血而 HP 耗尽，记一次击倒。本局结束，可在复盘中查看解析。';panel.append(note);}
};
function fixedClockControls(){for(const id of ['seconds','setupSeconds']){const select=document.getElementById(id);if(!select||select.type==='hidden')continue;const label=select.closest('label');if(label)label.childNodes[0].textContent='答题计时';else if(select.previousElementSibling?.tagName==='LABEL')select.previousElementSibling.textContent='答题计时';select.replaceWith(Object.assign(document.createElement('input'),{id,type:'hidden',value:'30'}));const text=document.createElement('span');text.textContent='正计时 · 30 秒免费思考';document.getElementById(id).after(text);}}
for(const name of ['setupPage','importPage']){const previous=GameManager[name];GameManager[name]=function(){previous.call(this);fixedClockControls();const panel=document.querySelector('.lesson-setup')||document.getElementById('app');const note=document.createElement('p');note.className='elapsed-hint';note.textContent=rules;panel?.append(note);};}
const priorReview=GameManager.reviewCard;
GameManager.reviewCard=function(r){let html=priorReview.call(this,r);if(r.exhausted)html=html.replace(/超时/g,'耗时扣血耗尽');if(r.elapsedSeconds!==undefined)html=html.replace('</header>','</header><p class="elapsed-summary">用时 '+r.elapsedSeconds+' 秒 · 耗时扣血 '+(r.timePenalty||0)+' HP</p>');return html;};
document.getElementById('helpDialog').innerHTML='<button class="close quiet" id="closeHelp" aria-label="关闭说明">✕</button><h2>先思考，再出招。</h2><p>'+rules+'</p><p>用时 40、50、60、70 秒时分别扣 1、2、4、8 HP；累计分别扣 1、3、7、15 HP。选答案后，读解析和技能动画期间不扣血。</p><p>抢答等待只显示已用时间，不扣血。P1 按 Q，P2 按 P 抢答；获得资格后开始个人正计时。普通回合用 A/B/C/D 答题。</p><p>双方各一条命，任一方 HP 归零即结束本局。复习重答没有计时扣血。</p>';
document.getElementById('closeHelp').onclick=()=>document.getElementById('helpDialog').close();
document.head.insertAdjacentHTML('beforeend','<style>.elapsed-hint{font-size:15px;line-height:1.8;color:#374d30;background:#edf4e5;border:1px solid #bacbab;padding:12px 16px;border-radius:8px}.elapsed-summary{font-size:14px;color:#40523b}.timer{font-size:22px;white-space:nowrap}</style>');
})();
