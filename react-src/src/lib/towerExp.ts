/**
 * 塔的戰鬥經驗試算（平均 DPS）：每隻怪的擊殺時間＝health ÷（近戰 DPS＋各法術 DPS），
 * health 依 DPS 占比分給近戰與魔法，施放次數＝擊殺時間 ÷ 冷卻（可為小數）。
 */
import type { MagicEntry, NpcBaseItem } from '../types';

export const MELEE_INTERVAL_SECONDS = 3;
export const MAX_SPELLS = 5;
export const FIGHTING_MODES = ['controlled', 'accurate', 'aggressive', 'defensive', 'cordial'] as const;
export type FightingMode = (typeof FIGHTING_MODES)[number];
export type MeleeSkill = 'accuracy' | 'strength' | 'defense' | 'health';

/** 各戰鬥模式每 1 點近戰傷害給的經驗；bonus exp 照同一比例拆分（總額不放大） */
const MODE_WEIGHTS: Record<FightingMode, Array<[MeleeSkill, number]>> = {
  controlled: [['accuracy', 2 / 3], ['strength', 2 / 3], ['defense', 2 / 3], ['health', 1]],
  accurate: [['accuracy', 2], ['health', 1]],
  aggressive: [['strength', 2], ['health', 1]],
  defensive: [['defense', 2], ['health', 1]],
  cordial: [['health', 2]],
};

/** 法術傷害在最大值的 25%～100% 間均勻浮動（wiki Effective magic） */
const MAGIC_AVERAGE_ROLL = 0.625;

/** ∫₀ᵗ clamp(s / a, 0, 1) ds */
function clampedRampArea(t: number, a: number) {
  if (t <= 0) return 0;
  return t < a ? (t * t) / (2 * a) : t - a / 2;
}

/** P(a·U − b·V ≤ c)，U、V 為 [0,1) 均勻亂數 */
function differenceCdf(c: number, a: number, b: number) {
  if (b > 0) return (clampedRampArea(c + b, a) - clampedRampArea(c, a)) / b;
  if (a > 0) return Math.min(Math.max(c / a, 0), 1);
  return c >= 0 ? 1 : 0;
}

/**
 * 近戰單下期望傷害，即遊戲 FIGHT.calculate_damage(strength, accuracy, defense, block) 對兩個亂數的期望值：
 * n = ceil(1 + strength/5·U − max(0, defense − accuracy)·V)，n ≥ 1 時傷害為 n − round(n·block%)。
 */
export function meleeDamage(strength: number, accuracy: number, defense: number, block = 0): number {
  const a = Math.max(strength, 0) / 5;
  const b = Math.max(0, defense - accuracy);
  let expected = 0;
  let below = differenceCdf(-1, a, b);
  for (let n = 1; n <= Math.ceil(a + 1); n++) {
    const upTo = differenceCdf(n - 1, a, b);
    expected += (upTo - below) * (n - Math.round((n * block) / 100));
    below = upTo;
  }
  return expected;
}

/**
 * 遊戲面板的 Magic 值＝裝備 magic / 1.2 ＋ 魔法等級 ＋ 已裝法術中最小的 penetration。
 * 扣掉最小 penetration 得到與法術無關的基底，各法術再加回自己的 penetration。
 */
export function magicBase(panelMagic: number, spells: MagicEntry[]): number {
  if (spells.length === 0) return panelMagic;
  return panelMagic - Math.min(...spells.map((spell) => spell.params?.penetration ?? 0));
}

/** 法術單發期望傷害：有效魔法低於怪物防禦時按比例遞減，再扣 magic block */
export function magicDamage(spell: MagicEntry, base: number, defense: number, block = 0): number {
  const effective = base + (spell.params?.penetration ?? 0);
  const ratio = defense > 0 ? Math.min(1, effective / defense) : 1;
  return (spell.params?.basic_damage ?? 0) * MAGIC_AVERAGE_ROLL * ratio * (1 - block / 100);
}

/** 冷卻秒數：同客戶端 max(cooldown × (1 − 減免), min_cooldown) */
export function spellCooldown(spell: MagicEntry, reductionPercent: number): number {
  const reduced = (spell.params?.cooldown ?? 0) * (1 - reductionPercent / 100);
  return Math.max(reduced, spell.params?.min_cooldown ?? 0) / 1000;
}

export interface TowerExpInput {
  mode: FightingMode;
  /** 以下三項都是遊戲面板上的總值 */
  accuracy: number;
  strength: number;
  magic: number;
  cooldownReduction: number;
  /** 已選法術（最多 MAX_SPELLS 個、不重複） */
  spells: MagicEntry[];
}

export interface TowerExpResult {
  meleeDamage: number;
  /** 與 input.spells 同順序 */
  casts: number[];
  /** 這個戰鬥模式拿得到經驗的技能與數量 */
  skillExp: Array<{ skill: MeleeSkill; exp: number }>;
  magicExp: number;
}

/** monsters 是要打的怪（呼叫端先排除門與超出樓層者），bonusExp 是這段樓層的額外經驗 */
export function towerExp(monsters: NpcBaseItem[], input: TowerExpInput, bonusExp: number): TowerExpResult {
  let melee = 0;
  const base = magicBase(input.magic, input.spells);
  const casts = input.spells.map(() => 0);
  const cooldowns = input.spells.map((spell) => spellCooldown(spell, input.cooldownReduction));
  for (const npc of monsters) {
    const health = Number(npc.temp?.health) || 0;
    const defense = Number(npc.temp?.total_defense) || 0;
    const meleeDps = meleeDamage(input.strength, input.accuracy, defense, Number(npc.temp?.melee_block) || 0) / MELEE_INTERVAL_SECONDS;
    const totalDps = input.spells.reduce(
      (sum, spell, i) => sum + magicDamage(spell, base, defense, Number(npc.temp?.magic_block) || 0) / cooldowns[i],
      meleeDps,
    );
    if (totalDps <= 0) continue;
    const time = health / totalDps;
    melee += time * meleeDps;
    cooldowns.forEach((cooldown, i) => (casts[i] += time / cooldown));
  }
  const weights = MODE_WEIGHTS[input.mode];
  const weightSum = weights.reduce((sum, [, weight]) => sum + weight, 0);
  return {
    meleeDamage: melee,
    casts,
    skillExp: weights.map(([skill, weight]) => ({ skill, exp: weight * (melee + bonusExp / weightSum) })),
    magicExp: input.spells.reduce((sum, spell, i) => sum + (spell.params?.xp ?? 0) * casts[i], 0),
  };
}
