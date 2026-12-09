const levels = {
  2: ['DOUBLE KILL', '😲', '两题连对！'],
  3: ['TRIPLE KILL', '🤯', '三题连对，状态正好！'],
  4: ['QUADRA KILL', '⚡', '四题连对，势不可挡！'],
  5: ['PENTA KILL', '🏆', '五题连对，漂亮！']
};

export function showStreak(container, count) {
  if (!container || count < 2 || container.querySelector('.streak-celebration')) return;
  const [title, emoji, note] = levels[count] || ['LEGENDARY', '🌟', '连续答对 ' + count + ' 题！'];
  const banner = document.createElement('div');
  banner.className = 'streak-celebration' + (count >= 4 ? ' burst' : '');
  banner.setAttribute('role', 'status');
  const face = document.createElement('span');
  face.className = 'reaction-face';
  face.setAttribute('aria-hidden', 'true');
  face.textContent = emoji;
  const message = document.createElement('strong');
  message.textContent = title;
  const caption = document.createElement('span');
  caption.textContent = note;
  banner.append(face, message, caption);
  container.prepend(banner);
}
