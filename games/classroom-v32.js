import * as combat from './combat.js';
import { openHistory, reviewTools, saveClassroom } from './match-review.js?v=34';
import { showStreak } from './streak-celebration.js';

const { displayName } = combat;
window.PixelCombat = combat;
const game = GameManager;
game.settings.mode = 'mixed';
game.playerNames = ['', ''];
const originalSelect = game.selectPage;
game.selectPage = function(reset) {
  originalSelect.call(this, reset);
  const banner = document.querySelector('.select-banner');
  if (!banner) return;
  const seat = this.selectionPlayer;
  const field = document.createElement('label');
  field.className = 'nickname-field';
  field.textContent = '玩家 '+(seat+1)+' 昵称（选填）';
  const input = document.createElement('input');
  input.maxLength = 16;
  input.autocomplete = 'off';
  input.placeholder = '请输入昵称，避免使用真实姓名';
  input.value = this.playerNames[seat];
  input.addEventListener('input', () => { this.playerNames[seat] = input.value; });
  field.append(input);
  banner.after(field);
};

const originalBattle = game.renderBattle;
game.renderBattle = function() {
  this.battle.matchId ??= crypto.randomUUID();
  this.battle.players.forEach((player, seat) => {
    player.name ??= displayName(this.playerNames[seat], '玩家 '+(seat+1));
  });
  originalBattle.call(this);
};

const originalHome = game.home;
game.home = function() {
  originalHome.call(this);
  const actions = document.querySelector('.hero-copy .actions');
  if (!actions) return;
  document.querySelector('.hero-copy .tag').textContent = '✦ V3.4 · 单命决胜';
  const button = document.createElement('button');
  button.textContent = '我的对局记录';
  button.onclick = openHistory;
  const link = document.createElement('a');
  link.href = 'changelog/';
  link.textContent = '版本日志';
  actions.append(button, link);
};

const originalPanel = game.renderQuestionPanel;
game.renderQuestionPanel = function() {
  originalPanel.call(this);
  const battle = this.battle;
  const panel = document.getElementById('questionPanel');
  if (!battle || !panel) return;
  if (battle.state === 'PLAYER_SKILL') showStreak(panel, battle.players[battle.current].combo);
  if (battle.state === 'RUSH_FEEDBACK') this.refreshHUD();
  if (battle.stage === 'rush' && battle.rushResult?.correct && ['ANIMATING','RUSH_FEEDBACK'].includes(battle.state)) {
    showStreak(panel, battle.rushResult.streak);
  }
  if (battle.state === 'RUSH_OPEN') {
    const skip = document.createElement('button');
    skip.className = 'quiet';
    skip.type = 'button';
    skip.textContent = '无人抢答 · 查看解析';
    skip.onclick = () => {
      if (!battle.expireOpen()) return;
      this.timer.stop();
      this.showRushFeedback();
    };
    panel.append(skip);
  }
};

const originalHUD = game.hud;
game.hud = function(player, seat) {
  const html = originalHUD.call(this, player, seat);
  if (this.battle.mode !== 'mixed') return html;
  return html.replace(/<\/div>$/, '<p class="rush-points'+(player.rushPoints <= 2?' low':'')+'">抢答积分 '+player.rushPoints+' / 10</p></div>');
};

const originalRefresh = game.refreshHUD;
game.refreshHUD = function() {
  originalRefresh.call(this);
  this.battle.players.forEach((player, seat) => {
    const points = document.querySelector('#hud'+seat+' .rush-points');
    if (!points) return;
    points.textContent = '抢答积分 '+player.rushPoints+' / 10';
    points.classList.toggle('low', player.rushPoints <= 2);
  });
};

document.querySelector('#helpDialog').insertAdjacentHTML('beforeend', '<p>同屏默认轮流答题，每满 5 道回合题插入 1 道抢答。每人有 10 点抢答积分，抢答答对加 1（最多 10），答错扣 2。归零立即结束。无人抢答可查看解析并继续。</p>');

const originalResults = game.resultPage;
const originalReview = game.renderReviewPage;
let currentArchive = null;
function paintStatus() {
  const status = document.querySelector('.archive-status');
  if (!status || status.dataset.id !== currentArchive?.id) return;
  status.textContent = currentArchive.status;
  if (!currentArchive.failed) return;
  const retry = document.createElement('button');
  retry.textContent = '重新上传';
  retry.onclick = () => upload(currentArchive);
  status.append(' ', retry);
}

function upload(entry) {
  entry.status = '正在保存到云端…';
  entry.failed = false;
  paintStatus();
  saveClassroom(entry.data, entry.id).then(() => {
    entry.status = '已保存到私有云端 · 180 天内可复盘';
  }).catch(error => {
    entry.status = '云端保存未完成 · '+error.message;
    entry.failed = true;
  }).finally(paintStatus);
}

game.resultPage = function() {
  const battle = this.battle;
  if (!battle.partial && (battle.knockout !== null || battle.rushWinner !== null || battle.history.length === battle.targetCount)) {
    currentArchive = { id:battle.matchId, status:'正在保存到云端…' };
  } else currentArchive = null;
  originalResults.call(this);
  if (currentArchive) {
    currentArchive.data = this.reviewData;
    upload(currentArchive);
  }
};

game.renderReviewPage = function() {
  originalReview.call(this);
  if (!this.reviewData?.players) return;
  const section = document.querySelector('.review-hero');
  if (!section) return;
  const record = this.reviewData;
  const bank = window.WEEKLY_SOURCE_BANKS?.banks || (typeof WEEKLY_SOURCE_BANKS !== 'undefined' ? WEEKLY_SOURCE_BANKS.banks : []);
  const enriched = record.history.map(row => {
    const source = bank.flatMap(group=>group.questions).find(q=>q.id===row.question.id && q.question===row.question.question);
    return source ? {...row,question:{...row.question,stemHTML:source.stemHTML,optionImages:source.optionImages,solutionHTML:source.solutionHTML}} : row;
  });
  reviewTools(section, {...record,history:enriched});
  if (currentArchive && (!currentArchive.data || currentArchive.data === record)) {
    const status = document.createElement('p');
    status.className = 'archive-status';
    status.dataset.id = currentArchive.id;
    status.setAttribute('role','status');
    section.append(status);
    paintStatus();
  }
};
game.home();
