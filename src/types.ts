export interface CharacterStats {
  maxHp: number;
  currentHp: number;
  physical: number;
  fortitude: number;
  mental: number;
  speed: number;
  currentSpellPoints?: number;
}

export interface SpellSlotsUsed {
  [level: number]: number;
}

export interface Character {
  id: string;
  name: string;
  description: string;
  type: string;
  level: number;
  inventory: Reward[];
  stats: CharacterStats;
  features: Feature[];
  spells: Spell[];
  spellSlotsUsed: SpellSlotsUsed;
  pointsLeft: number;
  totalPoints: number;
  currentSpellPoints: number;
  maxSpellPoints?: number;
  canCast?: boolean;
  physical?: number;
  equipped?: Equipped;
  poolsUsed?: Record<string, number>;
  activeToggles?: string[];
}

export type EquipSlot = 'mainHand' | 'offHand' | 'armor';

// Values are Reward ids; a two-handed item sits in mainHand and leaves offHand empty.
export type Equipped = Partial<Record<EquipSlot, string>>;

export interface FeaturePool {
  resource: string;
  perStack: number | 'proficiency' | 'physical' | 'fortitude' | 'mental';
  perLevel?: boolean;
  recharge: 'short' | 'long';
  unit?: string;
}

export interface FeatureTable {
  die: number;
  rows: { roll: number; name: string; effect: string; dice?: string }[];
}

export interface Feature {
  name: string;
  classes: string[];
  dependency: string | null;
  description?: string;
  conflicts: (string | null)[];
  tier: number;
  stackable: boolean;
  maxStacks?: number;
  link?: string;
  modifiers?: Modifier[];
  pool?: FeaturePool;
  table?: FeatureTable;
  acFormula?: {
    base: number;
    abilities: ('physical' | 'fortitude' | 'mental')[];
    condition: 'unarmored';
  };
  toggle?: { label: string; modifiers: Modifier[]; note?: string };
  reminder?: {
    trigger: 'attack' | 'hit' | 'crit' | 'cast' | 'hurt' | 'save' | 'turn' | 'rest' | 'check' | 'initiative';
    text: string;
  };
  rider?: {
    dice: number | 'stacks';
    die: number | 'weapon';
    damageType?: string;
    condition?: string;
    requires: 'weapon' | 'finesseOrRanged' | 'melee';
    oncePerTurn?: boolean;
    onCrit?: boolean;
  };
  cb?:(char: Character, setChar: (c: Character) => void) => void;
}

export interface SpellDamage {
  dice: string;
  type: string;
}

export interface Spell {
  name: string;
  description: string[];
  higherLevel: string[];
  level: number;
  attack?: 'melee' | 'ranged';
  save?: 'Physical' | 'Fortitude' | 'Mental';
  damage?: SpellDamage[];
  heal?: string;
  upcast?: string;
}

export interface SpellPointsMap {
  [level: number]: number;
}

export interface BaseStats {
  baseHp: number;
  physical: number;
  fortitude: number;
  mental: number;
}

export interface ClassDef {
  image: string;
  name: string;
  description: string;
  baseStats: BaseStats;
  features: Feature[];
  canCast: boolean;
  spellPoints?: SpellPointsMap;
}

export interface TypeDef {
  image: string;
  canCast: boolean;
  features: Feature[];
}

export interface TypesMap {
  [key: string]: TypeDef;
}

export type ModifierStat =
  | 'ac'
  | 'critRange'
  | 'attacks'
  | 'weaponDice'
  | 'spellDice'
  | 'attack'
  | 'damage'
  | 'damageDice'
  | 'spellAttack'
  | 'spellSaveDC'
  | 'spellDamage'
  | 'saves'
  | 'initiative'
  | 'speed'
  | 'maxHp';

// 'tier' scales with the item's tier, 'stacks' with how many times a feature was taken.
// A modifier with a condition is situational and never added to totals.
export interface Modifier {
  stat: ModifierStat;
  amount: number | 'tier' | 'stacks' | 'mental' | 'physical' | 'fortitude' | 'proficiency';
  minimum?: number;
  perLevel?: boolean;
  die?: number;
  damageType?: string;
  condition?: string;
}

export interface ItemEffect {
  name: string;
  type: string;
  class: string[];
  description: string;
  tier: number;
  special?: string;
  modifiers?: Modifier[];
}

export interface Reward {
  id?: string;
  name: string;
  type: string;
  damage?: string;
  AC?: number | string;
  properties: string;
  effects: ItemEffect[];
  tier: number;
  classes: string[];
}

export interface SpellCosts {
  [level: number]: number;
}

export interface SpellLimits {
  [level: number]: number | null;
}

export interface CharactersMap {
  [id: string]: Character;
}
