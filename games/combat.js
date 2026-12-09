export const FULL_POWER_CHANCE = 0.05;
export const FULL_POWER_MULTIPLIER = 1.2;

export function comboPercent(streak, random = Math.random) {
  return streak < 2 ? 0 : (streak - 2) * 10 + 5 + Math.floor(random() * 6);
}

export function recordCombo(player, correct, random = Math.random) {
  player.combo = correct ? player.combo + 1 : 0;
  player.maxCombo = Math.max(player.combo, player.maxCombo);
  player.comboBoost = comboPercent(player.combo, random);
}

export function resolveHit(base, player, target, random = Math.random) {
  const comboBoost = player.comboBoost ?? comboPercent(player.combo, random);
  const fullPower = random() < FULL_POWER_CHANCE;
  const multiplier = fullPower ? FULL_POWER_MULTIPLIER : 1;
  const power = Math.round(base * (1 + comboBoost / 100) * multiplier);
  const damage = Math.min(target.hp, power);
  target.hp -= damage;
  player.damage += damage;
  return { power, damage, streak: player.combo, comboBoost, fullPower };
}

export function displayName(value, fallback = '知识选手') {
  const clean = String(value ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
  return Array.from(clean).slice(0, 16).join('') || fallback;
}
