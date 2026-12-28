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

export interface LevelPick {
  kind: 'feature' | 'spell' | 'featureSpell';
  featureName?: string;
  choices?: string[];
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
  featureSpellChoices?: Record<string, string[]>;
  pendingPicks?: LevelPick[];
}

export type EquipSlot = 'mainHand' | 'offHand' | 'armor';

// Values are Reward ids; a two-handed item sits in mainHand and leaves offHand empty.
export type Equipped = Partial<Record<EquipSlot, string>>;

export interface FeaturePool {
  resource: string;
  requiresFeature?: string;
  perStack: number | 'proficiency' | 'physical' | 'fortitude' | 'mental';
  perLevel?: boolean;
  recharge: 'short' | 'long';
  unit?: string;
  counter?: boolean;
}

export interface FeatureTable {
  die: number;
  rows: { roll: number; name: string; effect: string; dice?: string }[];
}

export interface AttackOption {
  timing: 'before' | 'onHit';
  label: string;
  weapon?: string;
  requires?: 'melee' | 'ranged' | 'heavy' | 'finesseOrRanged' | 'weapon';
  modifiers?: Modifier[];
  advantage?: boolean;
  attackDie?: 'superiority';
  dice?: { dice: number | 'stacks'; die: number | 'weapon' | 'superiority' | 'bardic'; damageType?: string };
  cost?: { resource: string; amount: number } | { spellPoints: 'byLevel'; levels: { level: number; points: number; dice: number }[] };
  oncePerTurn?: boolean;
  reminder?: string;
  rerollDamage?: boolean;
  replacesAttack?: boolean;
}

export interface CastOption {
  label: string;
  effect: 'quicken' | 'twin' | 'extend' | 'distant' | 'subtle' | 'careful' | 'heighten' | 'transmute' | 'empower' | 'seeking' | 'chemicalRestoration' | 'chemicalHeal' | 'overchannel' | 'invocation';
  cost: number | 'spellLevel';
  reminder: string;
  combinesWithOthers?: boolean;
  spell?: string;
  resource?: string;
}

export interface FeatureReminder {
  trigger: 'attack' | 'hit' | 'crit' | 'cast' | 'hurt' | 'save' | 'turn' | 'rest' | 'check' | 'initiative';
  text: string;
  requiresFeature?: string;
  weapon?: string;
}

export interface Feature {
  name: string;
  classes: string[];
  dependency: string | null;
  dependencyAnyOf?: string[];
  description?: string;
  conflicts: (string | null)[];
  tier: number;
  stackable: boolean;
  maxStacks?: number;
  link?: string;
  modifiers?: Modifier[];
  pool?: FeaturePool | FeaturePool[];
  table?: FeatureTable;
  acFormula?: {
    base: number;
    abilities: ('physical' | 'fortitude' | 'mental')[];
    condition: 'unarmored';
  };
  toggle?: { label: string; modifiers: Modifier[]; note?: string; spellPointCost?: number };
  attackOption?: AttackOption;
  castOption?: CastOption[];
  grantsSpells?: string[];
  grantsSpellChoice?: { level: number; schools: string[]; count: 1 };
  choiceOfDependents?: true;
  choiceCount?: number;
  useOption?: {
    timing: 'reaction' | 'bonusAction' | 'other';
    cost: { resource: string; amount: number };
    reminder: string;
  };
  fromFeature?: string;
  freeCasts?: string[] | 'granted';
  freeCastLimit?: 'mental' | 'unlimited';
  abilityIncrease?: { stat: 'mental' | 'physical' | 'fortitude'; amount: 1; max: 20 };
  followUpAttack?: { after: 'cantrip' | 'spell'; label: string };
  bonusAttack?: { label: string; weapon: 'mainHand' | 'offHand' | 'psychic'; damage?: string; weapons?: string[]; reminder?: string };
  reminder?: FeatureReminder;
  reminders?: FeatureReminder[];
  rider?: {
    dice: number | 'stacks';
    die: number | 'weapon';
    damageType?: string;
    condition?: string;
    requires: 'weapon' | 'finesseOrRanged' | 'melee';
    oncePerTurn?: boolean;
    onCrit?: boolean;
    satisfiedByAdvantage?: boolean;
    bonus?: { amount: 'mental'; minimum?: number };
  };
  cb?:(char: Character, setChar: (c: Character) => void) => void;
}

export interface SpellDamage {
  dice: string;
  type: string;
}

export interface Spell {
  name: string;
  school?: string;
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
// Conditions the rules cannot verify stay situational and are excluded from totals.
export interface Modifier {
  stat: ModifierStat;
  amount: number | 'tier' | 'stacks' | 'mental' | 'physical' | 'fortitude' | 'proficiency';
  minimum?: number;
  perLevel?: boolean;
  die?: number;
  damageType?: string;
  condition?: string;
  spell?: string;
  requires?: 'melee' | 'ranged' | 'dueling' | 'weapon';
}

export interface ItemEffect {
  name: string;
  type: string;
  class: string[];
  description: string;
  tier: number;
  special?: string;
  modifiers?: Modifier[];
  pool?: Omit<FeaturePool, 'perStack'> & {
    perStack: number | 'tier';
    recoverSpellPointsPerTier?: number;
  };
  reminder?: FeatureReminder;
  reminders?: FeatureReminder[];
}

export interface Reward {
  id?: string;
  name: string;
  type: string;
  damage?: string;
  attackAbility?: 'physical' | 'mental';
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
