import { AttackOption, CastOption, Character, EquipSlot, Equipped, Feature, FeaturePool, ItemEffect, Modifier, ModifierStat, Reward, Spell } from '../types'
import { getProficiencyBonus } from './proficiency'
import allFeatures from './features'
import effectsData from './itemEffects.json'
import spellsData from './spells_updated.json'

const allEffects = effectsData as unknown as ItemEffect[]
const allSpells = spellsData as unknown as Spell[]

// Every game formula lives here so the ruleset can be swapped without touching components.
// Physical stands in for STR and DEX on attacks and AC; Fortitude supplies CON;
// Mental is the spellcasting ability.

export function abilityModifier(score: number): number {
    return Math.floor((score - 10) / 2)
}

export function proficiencyBonus(level: number): number {
    return getProficiencyBonus(level)
}

export function featureStacks(character: Character, featureName: string): number {
    return character.features.filter((f) => f.name === featureName).length
}

export function featureDie(character: Character, base: 'Bardic Inspiration' | 'Martial Arts' | 'Martial Adept'): number {
    const improved = base === 'Martial Adept' ? 'Improved Superiority Dice' : `Improved ${base}`
    const startingDie = base === 'Martial Arts' ? 4 : 6
    return Math.min(12, startingDie + 2 * featureStacks(character, improved))
}

export function featurePools(character: Character): {
    resource: string;
    max: number;
    used: number;
    remaining: number;
    recharge: 'short' | 'long';
    unit?: string;
    counter?: boolean;
    label?: string;
    recoverSpellPoints?: number;
}[] {
    const pools = new Map<string, { max: number; pool: FeaturePool }>()
    const seen = new Set<string>()
    for (const owned of character.features) {
        if (seen.has(owned.name)) continue
        seen.add(owned.name)
        const definition = allFeatures.find((f) => f.name === owned.name)?.pool
        for (const pool of definition ? Array.isArray(definition) ? definition : [definition] : []) {
            if (pool.requiresFeature && !featureStacks(character, pool.requiresFeature)) continue
            const perStack = typeof pool.perStack === 'number' ? pool.perStack
                : pool.perStack === 'proficiency' ? proficiencyBonus(character.level)
                : Math.max(1, abilityModifier(character.stats[pool.perStack]))
            const max = owned.name === 'Wild Shape' && featureStacks(character, 'Archdruid') ? Infinity
                : owned.name === 'Portent' && featureStacks(character, 'Greater Portent') ? 3
                : featureStacks(character, owned.name) * perStack * (pool.perLevel ? character.level : 1)
            const existing = pools.get(pool.resource)
            if (existing) existing.max += max
            else pools.set(pool.resource, { max, pool })
        }
    }
    const featureResources = Array.from(pools, ([resource, { max, pool }]) => {
        const used = character.poolsUsed?.[resource] ?? (resource === 'Power Surge' ? max - 1 : 0)
        return { resource, max, used, remaining: Math.max(0, max - used), recharge: pool.recharge, unit: pool.unit, counter: pool.counter }
    })
    return [...featureResources, ...equippedItems(character).flatMap((item) => (item.effects ?? []).flatMap((owned) => {
        const effect = itemEffectDefinition(owned)
        const pool = effect.pool
        if (!pool) return []
        const resource = `item:${item.id}:${effect.name}`
        const max = pool.perStack === 'tier' ? item.tier : pool.perStack
        const used = character.poolsUsed?.[resource] ?? 0
        return [{ resource, label: `${item.name}: ${pool.resource}`, max, used, remaining: Math.max(0, max - used),
            recharge: pool.recharge, unit: pool.unit, recoverSpellPoints: pool.recoverSpellPointsPerTier
                ? pool.recoverSpellPointsPerTier * item.tier : undefined }]
    }))]
}

export function recoverItemSpellPoints(character: Character, resource: string): Character | null {
    const pool = featurePools(character).find((entry) => entry.resource === resource)
    if (!pool?.recoverSpellPoints || pool.remaining <= 0
        || (character.currentSpellPoints ?? 0) >= (character.maxSpellPoints ?? 0)) return null
    return { ...character,
        currentSpellPoints: Math.min(character.maxSpellPoints ?? 0, (character.currentSpellPoints ?? 0) + pool.recoverSpellPoints),
        poolsUsed: { ...character.poolsUsed, [resource]: pool.used + 1 } }
}

export interface ResolvedModifier extends Omit<Modifier, 'amount'> {
    source: string;
    value: number;
}

function resolve(mods: Modifier[] | undefined, source: string, tier: number, stacks: number, character: Character): ResolvedModifier[] {
    return (mods ?? []).map(({ amount, minimum, perLevel, ...rest }) => {
        const value = typeof amount === 'number' ? amount
            : amount === 'tier' ? tier : amount === 'stacks' ? stacks
            : amount === 'proficiency' ? proficiencyBonus(character.level) : abilityModifier(character.stats[amount])
        return { ...rest, source, value: Math.max(minimum ?? -Infinity, value) * (perLevel ? character.level : 1) }
    })
}

const SHIELD_CONDITION = 'while wielding a shield'
// Applied by rollSpell for spells above cantrip level.
const PAID_SPELL_CONDITION = 'with spells that cost spell points'

// Item properties (the comma list in rewards.json) that grant bonuses while equipped.
const PROPERTY_MODIFIERS: Record<string, Modifier[]> = {
    Amplifier: [{ stat: 'spellDamage', amount: 'tier' }],
    Accurate: [{ stat: 'spellAttack', amount: 'tier' }],
}

// Modifiers are looked up by name in the source data, because characters saved in
// localStorage hold copies of features and effects from before modifiers existed.
const WEAPON_STATS: ModifierStat[] = ['attack', 'damage', 'damageDice', 'critRange']

// A weapon's attack-side modifiers only count for the weapon making the attack (main hand).
export function collectModifiers(character: Character, equipped: Reward[] = [], mainHandId?: string): ResolvedModifier[] {
    const result: ResolvedModifier[] = []
    const seen = new Set<string>()
    const main = mainHandWeapon(character, { ...character.equipped, mainHand: mainHandId ?? character.equipped?.mainHand })
    const ranged = !!main && (hasProperty(main, 'Ammunition') || hasProperty(main, 'Ranged'))
    for (const owned of character.features) {
        if (seen.has(owned.name)) continue
        seen.add(owned.name)
        const def = allFeatures.find((f) => f.name === owned.name)
        const stacks = featureStacks(character, owned.name)
        const modifiers = def?.modifiers?.map((m) => owned.name === 'Unarmored Movement' && m.stat === 'speed'
            ? { ...m, amount: character.level >= 18 ? 30 : character.level >= 14 ? 25 : character.level >= 10 ? 20 : character.level >= 6 ? 15 : 10 }
            : m)
        result.push(...resolve(modifiers, owned.name, 0, stacks, character))
        if (character.activeToggles?.includes(owned.name)) {
            if (owned.name === 'Rage' && (ranged || (main && main.type !== 'Weapon') || main?.attackAbility === 'mental')) continue
            result.push(...resolve(def?.toggle?.modifiers, owned.name, 0, stacks, character))
        }
    }
    for (const item of equipped) {
        for (const [property, mods] of Object.entries(PROPERTY_MODIFIERS)) {
            if (hasProperty(item, property)) result.push(...resolve(mods, `${item.name} (${property})`, item.tier, 1, character))
        }
        for (const effect of item.effects ?? []) {
            const def = allEffects.find((e) => e.name === effect.name)
            const mods = item.type === 'Weapon' && item.id !== mainHandId
                ? def?.modifiers?.filter((m) => !WEAPON_STATS.includes(m.stat))
                : def?.modifiers
            result.push(...resolve(mods, `${item.name} (${effect.name})`, item.tier, 1, character))
        }
    }
    const offHand = findItem(character, character.equipped?.offHand)
    return result.filter((m) => {
        if (!m.requires) return true
        if (main?.type !== 'Weapon') return false
        if (m.requires === 'ranged') return ranged
        if (m.requires === 'dueling') return !ranged && !isTwoHanded(main)
            && (!hasProperty(main, 'Versatile') || !!offHand) && offHand?.type !== 'Weapon'
        if (m.requires === 'weapon') return true
        return !ranged
    })
}

export function modifierTotal(mods: ResolvedModifier[], stat: ModifierStat): number {
    return mods.filter((m) => m.stat === stat && !m.condition && !m.spell).reduce((sum, m) => sum + m.value, 0)
}

export function attackBonus(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return proficiencyBonus(character.level) + abilityModifier(character.stats[mainHandWeapon(character)?.attackAbility ?? 'physical']) + modifierTotal(mods, 'attack')
}

function damageAbility(weapon: Reward | undefined): 'physical' | 'mental' {
    return weapon && isImplement(weapon) ? 'mental' : weapon?.attackAbility ?? 'physical'
}

export function damageModifier(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return abilityModifier(character.stats[damageAbility(mainHandWeapon(character))]) + modifierTotal(mods, 'damage')
}

export function spellAttackBonus(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return proficiencyBonus(character.level) + abilityModifier(character.stats.mental) + modifierTotal(mods, 'spellAttack')
}

export function spellSaveDC(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return 8 + proficiencyBonus(character.level) + abilityModifier(character.stats.mental) + modifierTotal(mods, 'spellSaveDC')
}

// Armor and shield AC in rewards.json are bonuses over the unarmored 10, not 5e base AC.
export function itemAC(item: Reward | undefined): number {
    if (!item || item.AC === undefined) return 0
    const value = typeof item.AC === 'number' ? item.AC : parseInt(item.AC, 10)
    return Number.isNaN(value) ? 0 : value
}

export function armorClass(character: Character, armor?: Reward, shield?: Reward,
    mods: ResolvedModifier[] = collectModifiers(character, [armor, shield].filter((i): i is Reward => !!i))): number {
    const armorMods = mods.map((m) => armor && m.condition === 'while wearing armor' ? { ...m, condition: undefined } : m)
    const normal = 10 + abilityModifier(character.stats.physical) + itemAC(armor) + itemAC(shield) + modifierTotal(armorMods, 'ac')
    if (armor) return normal
    const alternatives = allFeatures.filter((feature) => feature.acFormula && featureStacks(character, feature.name))
        .map((feature) => feature.acFormula!.base + feature.acFormula!.abilities.reduce((sum, ability) =>
            sum + abilityModifier(character.stats[ability]), 0) + itemAC(shield) + modifierTotal(mods, 'ac'))
    return Math.max(normal, ...alternatives)
}

// Level 1 gets the class's full base HP; each later level adds half of it. Fortitude
// applies to every level, so this differs from stored maxHp when Fortitude rose mid-run.
export function maxHp(baseHp: number, fortitude: number, level: number): number {
    const mod = abilityModifier(fortitude)
    const levels = Math.max(level, 1)
    return baseHp + mod + (levels - 1) * (Math.floor(baseHp / 2) + mod)
}

export interface DiceExpression {
    count: number;
    sides: number;
    flat: number;
    damageType?: string;
}

// Parses strings like "1d8 Slashing", "2d6", "1d4+1 Fire".
export function parseDice(text: string): DiceExpression | null {
    const match = text.trim().match(/^(\d+)d(\d+)\s*([+-]\s*\d+)?\s*(.*)$/i)
    if (!match) return null
    return {
        count: parseInt(match[1], 10),
        sides: parseInt(match[2], 10),
        flat: match[3] ? parseInt(match[3].replace(/\s/g, ''), 10) : 0,
        damageType: match[4] || undefined,
    }
}

export function hasProperty(item: Reward, property: string): boolean {
    const wanted = property.toLowerCase().replace(/[\s-]/g, '')
    return (item.properties ?? '').split(',').some((p) => p.toLowerCase().replace(/[\s-]/g, '').startsWith(wanted))
}

export function isTwoHanded(item: Reward): boolean {
    return hasProperty(item, 'Two-Handed')
}

export function allowedSlots(item: Reward, character?: Character): EquipSlot[] {
    switch (item.type) {
        case 'Armor':
            return ['armor']
        case 'Shield':
            return ['offHand']
        case 'Wand':
            return ['mainHand', 'offHand']
        case 'Staff':
            return ['mainHand']
        case 'Weapon':
            return !isTwoHanded(item) && (hasProperty(item, 'Light') || (!!character && featureStacks(character, 'Dual Wielder') > 0))
                ? ['mainHand', 'offHand'] : ['mainHand']
        default:
            return []
    }
}

export function isImplement(item: Reward): boolean {
    return item.type === 'Staff' || item.type === 'Wand'
}

export function findItem(character: Character, id: string | undefined): Reward | undefined {
    return id ? character.inventory.find((i) => i.id === id) : undefined
}

function mainHandWeapon(character: Character, equipped: Equipped = character.equipped ?? {}): Reward | undefined {
    const main = findItem(character, equipped.mainHand)
    if (main) return main
    const guardian = featureStacks(character, 'Guardian Model')
    if (!guardian && !featureStacks(character, 'Infiltrator Model')) return undefined
    return { id: guardian ? 'guardian-model' : 'infiltrator-model', name: guardian ? 'Thunder Gauntlets' : 'Lightning Launcher',
        type: 'Weapon', damage: guardian ? '1d8 thunder' : '1d6 lightning', properties: guardian ? 'Simple, Melee' : 'Simple, Ranged (90/300)',
        attackAbility: 'mental', effects: [], tier: 0, classes: [] }
}

export function equippedItems(character: Character, equipped: Equipped = character.equipped ?? {}): Reward[] {
    return (['mainHand', 'offHand', 'armor'] as EquipSlot[])
        .map((slot) => findItem(character, equipped[slot]))
        .filter((i): i is Reward => !!i)
}

export function slotOf(equipped: Equipped | undefined, id: string | undefined): EquipSlot | undefined {
    if (!equipped || !id) return undefined
    return (Object.keys(equipped) as EquipSlot[]).find((slot) => equipped[slot] === id)
}

// Returns a new Equipped; frees whatever the move displaces: the other hand when either
// side of the move is two-handed, and any other implement, since only one may be equipped.
export function equip(character: Character, item: Reward, slot: EquipSlot): Equipped {
    const next: Equipped = { ...(character.equipped ?? {}) }
    const previous = slotOf(next, item.id)
    if (previous) delete next[previous]
    if (isImplement(item)) {
        for (const other of Object.keys(next) as EquipSlot[]) {
            const held = findItem(character, next[other])
            if (held && isImplement(held)) delete next[other]
        }
    }
    next[slot] = item.id
    if (slot === 'mainHand' && isTwoHanded(item)) delete next.offHand
    if (slot === 'offHand') {
        const main = findItem(character, next.mainHand)
        if (main && isTwoHanded(main)) delete next.mainHand
    }
    return next
}

export function unequip(equipped: Equipped | undefined, id: string | undefined): Equipped {
    const next: Equipped = { ...(equipped ?? {}) }
    const slot = slotOf(next, id)
    if (slot) delete next[slot]
    return next
}

export interface StatPart {
    label: string;
    value: number;
}

export interface StatDice {
    label: string;
    dice: string;
}

export type DerivedStatKey = 'ac' | 'attack' | 'damage' | 'spellAttack' | 'spellSaveDC' | 'spellDamage' | 'saves' | 'initiative' | 'speed' | 'maxHp'

export interface DerivedStats {
    ac: number;
    attack: number;
    damage: number;
    weaponDice?: string;
    extraDamageDice: StatDice[];
    spellAttack: number;
    spellSaveDC: number;
    spellDamage: number;
    saves: number;
    initiative: number;
    speed: number;
    maxHp: number;
    situational: ResolvedModifier[];
    breakdown: Record<DerivedStatKey, StatPart[]>;
}

export function addDice(dice: string | undefined, extra: number): string | undefined {
    const parsed = dice ? parseDice(dice) : null
    if (!parsed || !extra) return dice
    const flat = parsed.flat ? (parsed.flat > 0 ? `+${parsed.flat}` : String(parsed.flat)) : ''
    return `${parsed.count + extra}d${parsed.sides}${flat}${parsed.damageType ? ` ${parsed.damageType}` : ''}`
}

// Versatile weapons use their larger die when the off hand is empty.
export function weaponDice(weapon: Reward | undefined, offHandEmpty: boolean): string | undefined {
    if (!weapon?.damage) return undefined
    const versatile = (weapon.properties ?? '').match(/Versatile\s*\((\d+d\d+)\)/i)
    if (versatile && offHandEmpty) {
        const type = parseDice(weapon.damage)?.damageType
        return type ? `${versatile[1]} ${type}` : versatile[1]
    }
    return weapon.damage
}

function unarmedDice(character: Character, offHandEmpty: boolean): string | undefined {
    const sides = Math.max(
        featureStacks(character, 'Martial Arts') ? featureDie(character, 'Martial Arts') : 0,
        featureStacks(character, 'Unarmed Fighting') ? (offHandEmpty ? 8 : 6) : 0,
    )
    return sides ? `1d${sides} Bludgeoning` : undefined
}

export function derivedStats(character: Character, equipped: Equipped = character.equipped ?? {}): DerivedStats {
    const items = equippedItems(character, equipped)
    const armor = findItem(character, equipped.armor)
    const offHand = findItem(character, equipped.offHand)
    const shield = offHand?.type === 'Shield' ? offHand : undefined
    const met = (condition: string | undefined) => (!!shield && condition === SHIELD_CONDITION)
        || (!!armor && condition === 'while wearing armor')
        || (!armor && condition === 'while not wearing armor')
        || (!armor && !shield && condition === 'not wearing armor or wielding a shield')
    const mods = collectModifiers({ ...character, equipped }, items, equipped.mainHand)
        .map((m) => met(m.condition) ? { ...m, condition: undefined } : m)
    const context = { ...character, equipped }
    const main = mainHandWeapon(context)
    const prof = proficiencyBonus(character.level)
    const physical = abilityModifier(character.stats.physical)
    const mental = abilityModifier(character.stats.mental)
    const attackAbility = main?.attackAbility === 'mental' ? mental : physical
    const attackAbilityLabel = main?.attackAbility === 'mental' ? `Mental modifier (${main.name})` : 'Physical modifier'
    const fromMods = (stat: ModifierStat): StatPart[] =>
        mods.filter((m) => m.stat === stat && !m.condition && !m.spell).map((m) => ({ label: m.source, value: m.value }))
    const parts = (...list: (StatPart | false | undefined)[]): StatPart[] =>
        list.filter((p): p is StatPart => !!p && p.value !== 0)
    const attackAbilityParts = main?.attackAbility === 'mental' ? [{ label: attackAbilityLabel, value: attackAbility }]
        : parts({ label: attackAbilityLabel, value: attackAbility })
    const damageAbilityParts = main && isImplement(main) ? parts({ label: `Mental modifier (${main.name})`, value: mental }) : attackAbilityParts

    const breakdown: Record<DerivedStatKey, StatPart[]> = {
        ac: [{ label: 'Base', value: 10 }, ...parts(
            { label: 'Physical modifier', value: physical },
            armor && { label: armor.name, value: itemAC(armor) },
            shield && { label: shield.name, value: itemAC(shield) },
        ), ...fromMods('ac')],
        attack: [...parts({ label: 'Proficiency', value: prof }), ...attackAbilityParts, ...fromMods('attack')],
        damage: [...damageAbilityParts, ...fromMods('damage')],
        spellAttack: [...parts({ label: 'Proficiency', value: prof }, { label: 'Mental modifier', value: mental }), ...fromMods('spellAttack')],
        spellSaveDC: [{ label: 'Base', value: 8 }, ...parts({ label: 'Proficiency', value: prof }, { label: 'Mental modifier', value: mental }), ...fromMods('spellSaveDC')],
        spellDamage: fromMods('spellDamage'),
        saves: fromMods('saves'),
        initiative: [...parts({ label: 'Physical modifier', value: physical }), ...fromMods('initiative')],
        speed: [{ label: 'Base', value: 30 }, ...fromMods('speed')],
        maxHp: fromMods('maxHp'),
    }

    if (!armor) {
        for (const feature of allFeatures) {
            const formula = feature.acFormula
            if (!formula || !featureStacks(character, feature.name)) continue
            const candidate = [{ label: feature.name, value: formula.base }, ...formula.abilities.map((ability) => ({
                label: `${ability[0].toUpperCase()}${ability.slice(1)} modifier`, value: abilityModifier(character.stats[ability]),
            })), ...parts(shield && { label: shield.name, value: itemAC(shield) }), ...fromMods('ac')]
            if (candidate.reduce((sum, part) => sum + part.value, 0) > breakdown.ac.reduce((sum, part) => sum + part.value, 0)) {
                breakdown.ac = candidate
            }
        }
    }

    return {
        ac: armorClass(character, armor, shield, mods),
        attack: attackBonus(context, mods),
        damage: damageModifier(context, mods),
        weaponDice: addDice(main ? weaponDice(main, !offHand) : unarmedDice(character, !offHand), modifierTotal(mods, 'weaponDice')),
        extraDamageDice: mods.filter((m) => m.stat === 'damageDice' && !m.condition && m.die)
            .map((m) => ({ label: m.source, dice: `${m.value}d${m.die}${m.damageType ? ` ${m.damageType}` : ''}` })),
        spellAttack: spellAttackBonus(character, mods),
        spellSaveDC: spellSaveDC(character, mods),
        spellDamage: modifierTotal(mods, 'spellDamage'),
        saves: modifierTotal(mods, 'saves'),
        initiative: physical + modifierTotal(mods, 'initiative'),
        speed: 30 + modifierTotal(mods, 'speed'),
        maxHp: modifierTotal(mods, 'maxHp'),
        situational: mods.filter((m) => m.condition),
        breakdown,
    }
}

export interface DiceRoll {
    label: string;
    expression: string;
    rolls: number[];
    bonus: number;
    total: number;
    condition?: string;
    rerolled?: { rolls: number[]; total: number };
    originalRolls?: number[];
}

export type Random = () => number

export function rollDie(sides: number, random: Random = Math.random): number {
    return Math.floor(random() * sides) + 1
}

// A critical hit doubles the dice, not the flat bonus.
export function rollDice(text: string, label: string, bonus = 0, crit = false, random: Random = Math.random): DiceRoll {
    const parsed = parseDice(text)
    if (!parsed) {
        const flat = parseInt(text, 10) || 0
        return { label, expression: text, rolls: [], bonus: flat + bonus, total: flat + bonus }
    }
    const count = parsed.count * (crit ? 2 : 1)
    const rolls = Array.from({ length: count }, () => rollDie(parsed.sides, random))
    const totalBonus = parsed.flat + bonus
    const typeText = parsed.damageType ? ` ${parsed.damageType}` : ''
    return {
        label,
        expression: `${count}d${parsed.sides}${totalBonus ? (totalBonus > 0 ? `+${totalBonus}` : totalBonus) : ''}${typeText}`,
        rolls,
        bonus: totalBonus,
        total: Math.max(0, rolls.reduce((a, b) => a + b, 0) + totalBonus),
    }
}

export interface D20Roll {
    natural: number;
    naturals: number[];
    advantage: boolean;
    bonus: number;
    total: number;
    crit: boolean;
    fumble: boolean;
}

export interface ActionResult {
    title: string;
    toHit?: D20Roll;
    saveDC?: number;
    saveStat?: string;
    damage: DiceRoll[];
    heal?: DiceRoll;
    reminders: string[];
    beams?: ActionResult[];
    weaponAttack?: boolean;
    attackWeapon?: Reward;
    usedOptions?: string[];
    hidden?: boolean;
}

export function rollFeatureTable(feature: Feature, character: Character, random: Random = Math.random): ActionResult {
    const table = allFeatures.find((f) => f.name === feature.name)?.table
    const result: ActionResult = { title: feature.name, damage: [], reminders: [] }
    if (!table) return result
    const roll = rollDie(table.die, random)
    const row = table.rows.find((r) => r.roll === roll)
    if (!row) return result
    result.title = `${feature.name}: rolled ${roll} — ${row.name}`
    result.reminders = [row.effect]
    if (row.dice) {
        const addsMental = /\+\s*Mental\b/i.test(row.dice)
        const dice = row.dice.replace(/\+\s*Mental\b/i, '')
        const healing = /heal|regain|restore/i.test(`${row.name} ${row.effect}`)
        const rolled = rollDice(dice, row.name, addsMental ? abilityModifier(character.stats.mental) : 0, false, random)
        if (healing) result.heal = rolled
        else result.damage = [rolled]
    }
    return result
}

export function rollD20(bonus: number, critRange: number, random: Random = Math.random, advantage = false): D20Roll {
    const naturals = Array.from({ length: advantage ? 2 : 1 }, () => rollDie(20, random))
    const natural = Math.max(...naturals)
    return { natural, naturals, advantage, bonus, total: natural + bonus, crit: natural >= 20 - critRange, fumble: natural === 1 }
}

export function itemEffectDefinition(effect: ItemEffect): ItemEffect {
    return allEffects.find((entry) => entry.name === effect.name) ?? effect
}

function effectText(effect: ItemEffect, tier: number): string {
    return `${effect.name}: ${(effect.special || effect.description).replaceAll('{modifier}', String(tier))}`
}

// Effects the app can't apply itself (no modifiers, or only situational ones) become reminders.
function manualEffects(item: Reward | undefined): string[] {
    if (!item) return []
    return (item.effects ?? []).filter((effect) => {
        const def = itemEffectDefinition(effect)
        if (def.reminder || def.reminders?.length) return false
        return !def?.modifiers?.length || def.modifiers.some((m) => m.condition)
    }).map((effect) => `${item.name} — ${effectText(itemEffectDefinition(effect), item.tier)}`)
}

export function itemReminders(character: Character, triggers: NonNullable<Feature['reminder']>['trigger'][], weapon?: Reward | null): string[] {
    return equippedItems(character).flatMap((item) => {
        if (weapon !== undefined && item.type === 'Weapon' && item.id !== weapon?.id) return []
        return (item.effects ?? []).flatMap((owned) => {
            const effect = itemEffectDefinition(owned)
            return [...effect.reminder ? [effect.reminder] : [], ...effect.reminders ?? []]
                .filter((reminder) => triggers.includes(reminder.trigger))
                .map((reminder) => `${item.name}: ${effect.name} — ${reminder.text.replaceAll('{modifier}', String(item.tier))}`)
        })
    })
}

export function featureReminders(character: Character, triggers: NonNullable<Feature['reminder']>['trigger'][]): string[] {
    const main = mainHandWeapon(character)
    return allFeatures.filter((feature) => featureStacks(character, feature.name)).flatMap((feature) => {
        const reminders = [...feature.reminder ? [feature.reminder] : [], ...feature.reminders ?? []]
        return reminders.filter((reminder) => triggers.includes(reminder.trigger)
            && (!reminder.requiresFeature || featureStacks(character, reminder.requiresFeature))
            && (!reminder.weapon || reminder.weapon === main?.name)).map((reminder) => {
            const text = reminder.text.replaceAll('{level}', String(featureStacks(character, feature.name)))
            return `${feature.name}: ${feature.name === 'Portent' && featureStacks(character, 'Greater Portent') ? text.replace('two d20s', 'three d20s') : text}`
        })
    })
}

export function attackCount(character: Character): number {
    return 1 + modifierTotal(collectModifiers(character), 'attacks')
}

export interface AttackOptionSelection {
    feature: string;
    level?: number;
}

export interface AttackRollOptions {
    advantage?: boolean;
    options?: AttackOptionSelection[];
    single?: boolean;
    offHand?: boolean;
}

function isManeuver(feature: Feature): boolean {
    return [feature.dependency, ...feature.dependencyAnyOf ?? []]
        .some((dependency) => dependency === 'Martial Adept' || dependency === 'Superior Technique')
}

export function attackOptions(character: Character): { feature: string; option: AttackOption }[] {
    const main = mainHandWeapon(character)
    const ranged = !!main && (hasProperty(main, 'Ammunition') || hasProperty(main, 'Ranged'))
    return allFeatures.flatMap((feature) => {
        const rider = feature.rider
        const option: AttackOption | undefined = feature.attackOption
            ? { ...feature.attackOption, oncePerTurn: feature.attackOption.timing === 'onHit'
                ? !isManeuver(feature) : feature.attackOption.oncePerTurn }
            : rider?.oncePerTurn ? { timing: 'onHit', label: feature.name, requires: rider.requires,
                dice: { dice: rider.dice, die: rider.die, damageType: rider.damageType }, oncePerTurn: true,
                reminder: ['Once per turn.', rider.requires === 'finesseOrRanged' ? 'Requires a finesse or ranged weapon.'
                    : rider.requires === 'melee' ? 'Requires a melee weapon.' : 'Requires a weapon.', rider.condition].filter(Boolean).join(' ') }
                : undefined
        return option && featureStacks(character, feature.name) ? [{ feature: feature.name, option }] : []
    }).filter(({ feature, option }) => {
        if (option.weapon && option.weapon !== main?.name) return false
        if (feature === 'Reckless Attack' && main?.attackAbility === 'mental') return false
        if (!option.requires) return true
        if (main?.type !== 'Weapon') return false
        if (option.requires === 'ranged') return ranged
        if (option.requires === 'melee') return !ranged
        if (option.requires === 'heavy') return !ranged && hasProperty(main, 'Heavy')
        if (option.requires === 'finesseOrRanged') return ranged || hasProperty(main, 'Finesse')
        return true
    })
}

function selectedAttackOptions(character: Character, selections: AttackOptionSelection[]) {
    return attackOptions(character).flatMap(({ feature, option }) => {
        const selection = selections.find((chosen) => chosen.feature === feature)
        if (!selection) return []
        const cost = option.cost
        const level = cost && 'spellPoints' in cost
            ? cost.levels.find((entry) => entry.level === (selection.level ?? cost.levels[0].level))
            : undefined
        if (option.cost && 'spellPoints' in option.cost && !level) return []
        return [{ feature, option, level }]
    })
}

export function attackOptionCost(character: Character, selection: AttackOptionSelection): { resource: string; amount: number } | undefined {
    const selected = selectedAttackOptions(character, [selection])[0]
    if (!selected?.option.cost) return undefined
    if (selected.feature === 'Blade Flourish' && character.level >= 14 && featureStacks(character, "Master's Flourish")) return undefined
    return selected.level ? { resource: 'Spell Points', amount: selected.level.points }
        : 'resource' in selected.option.cost ? { resource: selected.option.cost.resource, amount: selected.option.cost.amount }
        : undefined
}

export function payAttackOptions(character: Character, selections: AttackOptionSelection[]): Character | null {
    const selected = selectedAttackOptions(character, selections)
    if (selected.length !== new Set(selections.map((selection) => selection.feature)).size) return null
    if (selected.length > 1 && selected.some(({ option }) => option.replacesAttack)) return null
    const poolsUsed = { ...character.poolsUsed }
    let currentSpellPoints = character.currentSpellPoints ?? 0
    const pools = featurePools(character)
    for (const { feature } of selected) {
        const cost = attackOptionCost(character, selections.find((selection) => selection.feature === feature)!)
        if (!cost) continue
        if (cost.resource === 'Spell Points') {
            if (currentSpellPoints < cost.amount) return null
            currentSpellPoints -= cost.amount
        } else {
            const pool = pools.find((pool) => pool.resource === cost.resource)
            const used = poolsUsed[cost.resource] ?? pool?.used ?? 0
            if (!pool || pool.max - used < cost.amount) return null
            poolsUsed[cost.resource] = used + cost.amount
        }
    }
    return { ...character, poolsUsed, currentSpellPoints }
}

export function rollAttacks(character: Character, optionsOrRandom: AttackRollOptions | Random = {}, random: Random = Math.random): ActionResult[] {
    const options = typeof optionsOrRandom === 'function' ? {} : optionsOrRandom
    if (typeof optionsOrRandom === 'function') random = optionsOrRandom
    const chosen = selectedAttackOptions(character, options.options ?? []).filter(({ option }) => option.timing === 'before')
    const equipped = character.equipped ?? {}
    const main = mainHandWeapon(character)
    const stats = derivedStats(character)
    if (options.offHand && !featureStacks(character, 'Two-Weapon Fighting') && main?.attackAbility !== 'mental') {
        stats.damage -= Math.max(0, abilityModifier(character.stats[damageAbility(main)]))
    }
    const mods = collectModifiers(character, equippedItems(character), equipped.mainHand)
    const itemMods = main?.type === 'Weapon' ? (main.effects ?? []).flatMap((effect) =>
        resolve(itemEffectDefinition(effect).modifiers, `${main.name} (${effect.name})`, main.tier, 1, character)) : []
    const count = options.single ? 1 : attackCount(character)
    const ranged = !!main && (hasProperty(main, 'Ammunition') || hasProperty(main, 'Ranged'))
    const riders = allFeatures.filter((feature) => {
        const rider = feature.rider
        if (!rider || rider.oncePerTurn || !featureStacks(character, feature.name) || main?.type !== 'Weapon') return false
        if (rider.requires === 'finesseOrRanged') return hasProperty(main, 'Finesse') || ranged
        return rider.requires !== 'melee' || !ranged
    })
    const results = Array.from({ length: count }, (_, i): ActionResult => {
        const active = chosen.filter(({ option }) => i === 0 || (!option.cost && !option.oncePerTurn))
        const optionMods = active.flatMap(({ feature, option }) => resolve(option.modifiers, feature, 0, featureStacks(character, feature), character))
        const replacement = active.find(({ option }) => option.replacesAttack)
        if (replacement) {
            const dice = replacement.option.dice!
            return {
                title: `${replacement.feature} (replaces attack ${i + 1} of ${count})`,
                damage: [rollDice(`${dice.dice}d${dice.die} ${dice.damageType}`, replacement.feature, modifierTotal(optionMods, 'damage'), false, random)],
                reminders: replacement.option.reminder ? [replacement.option.reminder] : [],
            }
        }
        const advantage = !!options.advantage || active.some(({ option }) => option.advantage)
        const toHit = rollD20(stats.attack + modifierTotal(optionMods, 'attack'), modifierTotal(mods, 'critRange'), random, advantage)
        const attackDice = active.filter(({ option }) => option.attackDie).map(({ feature }) => ({
            feature, die: featureDie(character, 'Martial Adept'), roll: rollDie(featureDie(character, 'Martial Adept'), random),
        }))
        const attackBonus = attackDice.reduce((total, { roll }) => total + roll, 0)
        toHit.bonus += attackBonus
        toHit.total += attackBonus
        const crit = toHit.crit
        const damage = toHit.fumble ? [] : [
            rollDice(stats.weaponDice ?? '1', main?.name ?? 'Unarmed strike', stats.damage + modifierTotal(optionMods, 'damage'), crit && !!stats.weaponDice, random),
            ...stats.extraDamageDice.map((d) => rollDice(d.dice, d.label, 0, crit, random)),
            ...itemMods.filter((m) => m.stat === 'damageDice' && m.condition && m.die).map((m) => ({
                ...rollDice(`${m.value}d${m.die}${m.damageType ? ` ${m.damageType}` : ''}`, m.source, 0, crit, random),
                condition: m.condition,
            })),
        ]
        if (!toHit.fumble) {
            if (active.some(({ option }) => option.rerollDamage)) {
                const first = damage[0]
                const second = rollDice(stats.weaponDice ?? '1', first.label, stats.damage + modifierTotal(optionMods, 'damage'), crit && !!stats.weaponDice, random)
                const kept = second.total > first.total ? second : first
                const other = kept === first ? second : first
                damage[0] = { ...kept, rerolled: { rolls: other.rolls, total: other.total } }
            }
            for (const { feature, option, level } of active) {
                if (!option.dice) continue
                const weapon = stats.weaponDice ? parseDice(stats.weaponDice) : null
                const die = option.dice.die === 'superiority' ? featureDie(character, 'Martial Adept')
                    : option.dice.die === 'bardic' ? featureDie(character, 'Bardic Inspiration')
                    : option.dice.die === 'weapon' ? weapon?.sides : option.dice.die
                if (!die) continue
                const dice = level?.dice ?? (option.dice.dice === 'stacks' ? featureStacks(character, feature) : option.dice.dice)
                const damageType = option.dice.damageType ?? weapon?.damageType
                damage.push(rollDice(`${dice}d${die}${damageType ? ` ${damageType}` : ''}`, feature, 0, crit, random))
            }
            for (const feature of riders) {
                const rider = feature.rider!
                if (rider.onCrit && !crit) continue
                const weapon = stats.weaponDice ? parseDice(stats.weaponDice) : null
                const die = rider.die === 'weapon' ? weapon?.sides : rider.die
                if (!die) continue
                const dice = rider.dice === 'stacks' ? featureStacks(character, feature.name)
                    : feature.name === 'Elemental Cleaver' && featureStacks(character, 'Demiurgic Colossus')
                        && character.activeToggles?.includes('Demiurgic Colossus') ? 2 : rider.dice
                const damageType = rider.damageType ?? weapon?.damageType
                damage.push({
                    ...rollDice(`${dice}d${die}${damageType ? ` ${damageType}` : ''}`, feature.name,
                        rider.bonus ? Math.max(rider.bonus.minimum ?? -Infinity, abilityModifier(character.stats[rider.bonus.amount])) : 0,
                        crit && !rider.onCrit, random),
                    condition: rider.satisfiedByAdvantage && advantage ? undefined : rider.condition,
                })
            }
        }
        const weapon = main ? ` with ${main.name}` : ''
        return {
            title: count > 1 ? `Attack ${i + 1} of ${count}${weapon}` : `Attack${weapon}`,
            weaponAttack: true,
            attackWeapon: main,
            toHit,
            damage,
            reminders: [
                ...(i === 0 ? [...manualEffects(main), ...featureReminders(character, ['attack', 'hit'])] : []),
                ...itemReminders(character, toHit.fumble ? ['attack'] : ['attack', 'hit', ...crit ? ['crit' as const] : []], main ?? null),
                ...active.filter(({ option }) => option.reminder).map(({ feature, option }) => `${feature}: ${option.reminder}`),
                ...attackDice.map(({ feature, die, roll }) => `${feature}: +${roll} (1d${die}) to the attack roll.`),
            ],
        }
    })
    if (results.some((result) => result.toHit?.crit)) results[0].reminders.push(...featureReminders(character, ['crit']))
    return results
}

export function attackCharacter(character: Character, weapon: Reward | undefined): Character {
    return { ...character, inventory: weapon ? [...character.inventory.filter((item) => item.id !== weapon.id), weapon] : character.inventory,
        equipped: { ...character.equipped, mainHand: weapon?.id } }
}

export function onHitOptions(character: Character, results: ActionResult[], index: number) {
    const result = results[index]
    if (!result?.weaponAttack || result.hidden || !result.toHit || result.toHit.fumble) return []
    return attackOptions(attackCharacter(character, result.attackWeapon)).filter(({ feature, option }) => option.timing === 'onHit'
        && !result.usedOptions?.includes(feature)
        && (!isManeuver(allFeatures.find((entry) => entry.name === feature)!)
            || !allFeatures.some((entry) => isManeuver(entry) && result.usedOptions?.includes(entry.name)))
        && (!option.oncePerTurn || !results.some((attack) => attack.usedOptions?.includes(feature))))
}

export function applyOnHitOption(character: Character, results: ActionResult[], index: number, selection: AttackOptionSelection,
    random: Random = Math.random): { character: Character; results: ActionResult[] } | null {
    const available = onHitOptions(character, results, index).find(({ feature }) => feature === selection.feature)
    if (!available) return null
    const result = results[index]
    const context = attackCharacter(character, result.attackWeapon)
    const paid = payAttackOptions(context, [selection])
    if (!paid) return null
    const { feature, option, level } = selectedAttackOptions(context, [selection])[0]
    const damage = [...result.damage]
    if (option.rerollDamage && damage[0]) {
        const first = damage[0]
        const second = rollDice(first.expression, first.label, 0, false, random)
        const [kept, other] = second.total > first.total ? [second, first] : [first, second]
        damage[0] = { ...kept, rerolled: { rolls: other.rolls, total: other.total } }
    }
    if (option.dice) {
        const weapon = damage[0] ? parseDice(damage[0].expression) : null
        const die = option.dice.die === 'superiority' ? featureDie(character, 'Martial Adept')
            : option.dice.die === 'bardic' ? (feature === 'Blade Flourish' && !attackOptionCost(context, selection) ? 6 : featureDie(character, 'Bardic Inspiration'))
            : option.dice.die === 'weapon' ? weapon?.sides : option.dice.die
        if (die) {
            const dice = level?.dice ?? (option.dice.dice === 'stacks' ? featureStacks(character, feature) : option.dice.dice)
            const type = option.dice.damageType ?? weapon?.damageType
            damage.push(rollDice(`${dice}d${die}${type ? ` ${type}` : ''}`, feature, 0, !!result.toHit?.crit, random))
        }
    }
    const updated = { ...result, damage, usedOptions: [...result.usedOptions ?? [], feature],
        reminders: [...result.reminders, ...option.reminder ? [`${feature}: ${option.reminder}`] : []] }
    return { character: { ...character, poolsUsed: paid.poolsUsed, currentSpellPoints: paid.currentSpellPoints },
        results: results.map((attack, i) => i === index ? updated : attack) }
}

export function rollSingleAttack(character: Character, options: AttackRollOptions = {}, random: Random = Math.random): ActionResult {
    return rollAttacks(character, { ...options, single: true }, random)[0]
}

export function followUpAttack(character: Character, spell: Spell): Feature['followUpAttack'] {
    const features = allFeatures.filter((feature) => featureStacks(character, feature.name) && feature.followUpAttack)
    return (features.find((feature) => feature.followUpAttack!.after === 'spell')
        ?? features.find((feature) => spell.level === 0 && feature.followUpAttack!.after === 'cantrip'))?.followUpAttack
}

export function bonusAttacks(character: Character): { feature: string; attack: NonNullable<Feature['bonusAttack']>; character: Character }[] {
    const main = findItem(character, character.equipped?.mainHand)
    const off = findItem(character, character.equipped?.offHand)
    const meleeOneHanded = (weapon: Reward | undefined) => weapon?.type === 'Weapon' && !isTwoHanded(weapon)
        && !hasProperty(weapon, 'Ammunition') && !hasProperty(weapon, 'Ranged')
    const offHand = meleeOneHanded(main) && meleeOneHanded(off) && main?.id !== off?.id
        && (featureStacks(character, 'Dual Wielder') || (hasProperty(main!, 'Light') && hasProperty(off!, 'Light')))
        ? [{ feature: 'Off-hand attack', attack: { label: 'Off-hand attack', weapon: 'offHand' as const,
            reminder: 'Bonus action after attacking with the weapon in your other hand.' },
            character: { ...attackCharacter(character, off), equipped: { ...character.equipped, mainHand: off!.id, offHand: main!.id } } }]
        : []
    return [...offHand, ...allFeatures.flatMap((feature) => {
        const attack = feature.bonusAttack
        if (!attack || !featureStacks(character, feature.name)) return []
        const main = findItem(character, character.equipped?.mainHand)
        const off = findItem(character, character.equipped?.offHand)
        let weapon = attack.weapon === 'offHand' ? off : main
        if (attack.weapon === 'psychic') {
            if (main && off) return []
            weapon = { id: 'psychic-blade', name: 'Psychic blade', type: 'Weapon', properties: 'Finesse, Thrown (60)',
                damage: attack.damage, effects: [], tier: 0, classes: [] }
        } else {
            if (weapon?.type !== 'Weapon') return []
            if (attack.weapons && !attack.weapons.some((name) => weapon!.name.toLowerCase().includes(name))) return []
            if (attack.weapon === 'offHand' && (!main || !hasProperty(main, 'Light') || !hasProperty(weapon, 'Light')
                || hasProperty(main, 'Ammunition') || hasProperty(weapon, 'Ammunition'))) return []
            if (attack.damage) weapon = { ...weapon, damage: attack.damage,
                properties: weapon.properties.split(',').filter((property) => !/^\s*versatile\b/i.test(property)).join(',') }
        }
        const context = attackCharacter(character, weapon)
        // The other hand is occupied during an off-hand strike, so versatile dice and Dueling do not apply.
        if (attack.weapon === 'offHand') context.equipped = { ...context.equipped, offHand: main?.id }
        return [{ feature: feature.name, attack, character: context }]
    })]
}

export function spellDefinition(spell: Spell): Spell {
    return allSpells.find((s) => s.name === spell.name) ?? spell
}

// 5e cantrips gain a die at levels 5, 11 and 17.
function cantripMultiplier(spell: Spell, level: number): number {
    const text = [...spell.description, ...spell.higherLevel].join(' ')
    if (spell.level !== 0 || !/reach 5th level/i.test(text)) return 1
    return level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1
}

function scaleDice(dice: string, multiplier: number): string {
    const parsed = parseDice(dice)
    if (!parsed || multiplier === 1) return dice
    return `${parsed.count * multiplier}d${parsed.sides}${parsed.flat ? (parsed.flat > 0 ? `+${parsed.flat}` : parsed.flat) : ''}`
}

export function castOptions(character: Character, spell?: Spell): CastOption[] {
    return allFeatures.filter((feature) => featureStacks(character, feature.name)).flatMap((feature) => feature.castOption ?? [])
        .filter((option) => !spell || ((!option.spell || option.spell === spell.name)
            && (option.effect !== 'overchannel' || (spell.level >= 1 && spell.level <= 5 && !!spellDefinition(spell).damage?.length))))
}

export function featureSpells(character: Character): Spell[] {
    const granted = grantFeatureSpells(character).spells.filter((spell) => !character.spells?.some((known) => known.name === spell.name))
    return [...granted, ...castOptions(character).flatMap((option) => {
        const spell = option.spell ? allSpells.find((spell) => spell.name === option.spell) : undefined
        return spell ? [spell] : []
    })].filter((spell, index, spells) => spells.findIndex((known) => known.name === spell.name) === index)
}

export function grantFeatureSpells(character: Character): Character {
    const spells = [...(character.spells ?? [])]
    for (const owned of character.features) {
        const feature = allFeatures.find((feature) => feature.name === owned.name)
        for (const name of [...feature?.grantsSpells ?? [], ...character.featureSpellChoices?.[owned.name] ?? []]) {
            const spell = allSpells.find((spell) => spell.name === name)
            if (spell && !spells.some((known) => known.name === name)) spells.push(spell)
        }
    }
    return { ...character, spells }
}

export function featureDependencyMet(character: Character, feature: Feature): boolean {
    return feature.dependencyAnyOf ? feature.dependencyAnyOf.some((name) => featureStacks(character, name) > 0)
        : !feature.dependency?.trim() || featureStacks(character, feature.dependency) > 0
}

function isDependentChoice(feature: Feature, featureName: string): boolean {
    return feature.name !== 'Improved Superiority Dice'
        && (feature.dependencyAnyOf ? feature.dependencyAnyOf.includes(featureName) : feature.dependency === featureName)
}

export function dependentFeatureChoices(character: Character, featureName: string): Feature[] {
    const root = allFeatures.find((feature) => feature.name === featureName)
    if (!root?.choiceOfDependents || !featureStacks(character, featureName)) return []
    const tier = character.level >= 12 ? 3 : character.level >= 6 ? 2 : 1
    return allFeatures.filter((feature) => {
        if (!isDependentChoice(feature, featureName) || !featureDependencyMet(character, feature) || feature.tier > tier) return false
        const owned = featureStacks(character, feature.name)
        if (!feature.stackable && owned > 0) return false
        if (feature.stackable && typeof feature.maxStacks === 'number' && owned >= feature.maxStacks) return false
        return !character.features.some((entry) => {
            const definition = allFeatures.find((feature) => feature.name === entry.name) ?? entry
            return feature.conflicts.includes(entry.name) || definition.conflicts?.includes(feature.name)
        })
    })
}

export function pendingDependentFeatures(character: Character): Feature[] {
    const roots = allFeatures.filter((root) => root.choiceOfDependents && featureStacks(character, root.name))
    const counts = new Map(roots.map((root) => [root.name, 0]))
    const unassigned: Feature[] = []
    for (const owned of character.features) {
        const definition = allFeatures.find((feature) => feature.name === owned.name) ?? owned
        const source = roots.find((root) => root.name === owned.fromFeature && isDependentChoice(definition, root.name))
        if (source) counts.set(source.name, counts.get(source.name)! + 1)
        else unassigned.push(definition)
    }
    for (const feature of unassigned) {
        const source = roots.find((root) => isDependentChoice(feature, root.name) && counts.get(root.name)! < (root.choiceCount ?? 1))
        if (source) counts.set(source.name, counts.get(source.name)! + 1)
    }
    return roots.filter((root) => counts.get(root.name)! < (root.choiceCount ?? 1))
}

export function chooseDependentFeature(character: Character, featureName: string, feature: Feature): Character | null {
    const choice = dependentFeatureChoices(character, featureName).find((entry) => entry.name === feature.name)
    return choice ? gainFeature(character, choice, featureName) : null
}

export function gainFeature(character: Character, feature: Feature, fromFeature?: string): Character {
    const definition = allFeatures.find((entry) => entry.name === feature.name) ?? feature
    const acquired = fromFeature ? { ...definition, fromFeature } : definition
    let updated = { ...character, stats: { ...character.stats }, features: [...character.features, acquired] }
    definition.cb?.(updated, (next) => { updated = next })
    if (definition.abilityIncrease) {
        const { stat, amount, max } = definition.abilityIncrease
        updated.stats[stat] = Math.max(updated.stats[stat], Math.min(max, updated.stats[stat] + amount))
    }
    return grantFeatureSpells(updated)
}

export function featureSpellChoicePool(character: Character, featureName: string): Spell[] {
    const choice = allFeatures.find((feature) => feature.name === featureName)?.grantsSpellChoice
    if (!choice || (character.featureSpellChoices?.[featureName]?.length ?? 0) >= choice.count) return []
    return allSpells.filter((spell) => spell.level === choice.level && !!spell.school && choice.schools.includes(spell.school)
        && !character.spells?.some((known) => known.name === spell.name))
}

export function chooseFeatureSpell(character: Character, featureName: string, spell: Spell): Character | null {
    if (!featureStacks(character, featureName) || !featureSpellChoicePool(character, featureName).some((entry) => entry.name === spell.name)) return null
    return grantFeatureSpells({ ...character, featureSpellChoices: { ...character.featureSpellChoices, [featureName]: [spell.name] } })
}

export function freeSpellCasts(character: Character, spell: Spell): { resource: string; used: number; remaining: number }[] {
    return allFeatures.flatMap((feature) => {
        if (!feature.freeCasts || !featureStacks(character, feature.name)) return []
        const names = feature.freeCasts === 'granted'
            ? [...feature.grantsSpells ?? [], ...character.featureSpellChoices?.[feature.name] ?? []] : feature.freeCasts
        if (!names.includes(spell.name)) return []
        const resource = `${feature.name}: ${spell.name}`
        // Older invocation saves tracked the one free spell under the feature's name.
        const used = character.poolsUsed?.[resource] ?? (names.length === 1 ? character.poolsUsed?.[feature.name] : 0) ?? 0
        const limit = feature.freeCastLimit === 'unlimited' ? Infinity
            : feature.freeCastLimit === 'mental' ? Math.max(1, abilityModifier(character.stats.mental)) : 1
        return [{ resource, used, remaining: Math.max(0, limit - used) }]
    })
}

export function payFreeSpellCast(character: Character, spell: Spell): Character | null {
    const available = freeSpellCasts(character, spell).find((entry) => entry.remaining > 0)
    if (!available) return null
    return { ...character, poolsUsed: { ...character.poolsUsed, [available.resource]: available.used + 1 } }
}

export function castOptionCost(option: CastOption, spell: Spell): number {
    return option.cost === 'spellLevel' ? Math.max(1, spell.level) : option.cost
}

export function selectedCastOptions(character: Character, effects: CastOption['effect'][], spell?: Spell): CastOption[] {
    return castOptions(character, spell).filter((option) => effects.includes(option.effect))
}

export function payCastOptions(character: Character, options: CastOption[]): Character | null {
    const pools = featurePools(character)
    const poolsUsed = { ...character.poolsUsed }
    for (const option of options) {
        if (!option.resource) continue
        const pool = pools.find((pool) => pool.resource === option.resource)
        if (!pool || (!pool.counter && pool.remaining <= 0)) return null
        poolsUsed[pool.resource] = (poolsUsed[pool.resource] ?? pool.used) + 1
    }
    return { ...character, poolsUsed }
}

export function validCastOptions(options: CastOption[]): boolean {
    return options.filter((option) => !option.combinesWithOthers).length <= 1
}

export function rollSpell(character: Character, cast: Spell, optionsOrRandom: CastOption['effect'][] | Random = [], random: Random = Math.random): ActionResult {
    if (cast.name !== 'Eldritch Blast') return rollSingleSpell(character, cast, optionsOrRandom, random)
    if (typeof optionsOrRandom === 'function') random = optionsOrRandom
    const count = Math.max(1, featureStacks(character, 'Eldritch Connection'))
    const beams = Array.from({ length: count }, (_, i) => ({
        ...rollSingleSpell(character, cast, optionsOrRandom, random),
        title: `Eldritch Blast beam ${i + 1} of ${count}`,
    }))
    if (typeof optionsOrRandom !== 'function' && optionsOrRandom.includes('empower')
        && selectedCastOptions(character, optionsOrRandom, cast).some((option) => option.effect === 'empower')) {
        empowerDamage(character, beams.flatMap((beam) => beam.damage), random)
    }
    return {
        title: 'Cast Eldritch Blast', damage: [], reminders: [],
        beams,
    }
}

function empowerDamage(character: Character, damage: DiceRoll[], random: Random): void {
    const lowest = damage.flatMap((roll, damageIndex) => roll.rolls.map((value, index) => ({ value, damageIndex, index })))
        .sort((a, b) => a.value - b.value).slice(0, Math.max(0, abilityModifier(character.stats.mental)))
    for (const { damageIndex, index } of lowest) {
        const roll = damage[damageIndex]
        const parsed = parseDice(roll.expression)
        if (!parsed) continue
        roll.originalRolls ??= [...roll.rolls]
        roll.rolls[index] = rollDie(parsed.sides, random)
    }
    for (const roll of damage) {
        roll.total = Math.max(0, roll.rolls.reduce((sum, value) => sum + value, 0) + roll.bonus)
    }
}

function rollSingleSpell(character: Character, cast: Spell, optionsOrRandom: CastOption['effect'][] | Random, random: Random): ActionResult {
    const effects = typeof optionsOrRandom === 'function' ? [] : optionsOrRandom
    if (typeof optionsOrRandom === 'function') random = optionsOrRandom
    const options = selectedCastOptions(character, effects, cast)
    const spell = spellDefinition(cast)
    const stats = derivedStats(character)
    const spellMods = collectModifiers(character).filter((m) => m.spell === spell.name).map((m) => ({ ...m, spell: undefined }))
    const result: ActionResult = { title: `Cast ${spell.name}`, damage: [], reminders: [] }
    const paid = spell.level > 0
    const paidMods = paid ? collectModifiers(character).filter((m) => m.condition === PAID_SPELL_CONDITION) : []
    if (spell.attack) result.toHit = rollD20(stats.spellAttack + modifierTotal(paidMods.map((m) => ({ ...m, condition: undefined })), 'spellAttack'), 0, random)
    if (spell.save) {
        result.saveDC = stats.spellSaveDC
        result.saveStat = spell.save
    }
    const crit = !!result.toHit?.crit
    if (!result.toHit?.fumble) {
        const multiplier = spell.name === 'Eldritch Blast' ? 1 : cantripMultiplier(spell, character.level)
        const extraDice = paid ? modifierTotal(collectModifiers(character), 'spellDice') : 0
        result.damage = (spell.damage ?? []).map((d, i) =>
            rollDice(`${addDice(scaleDice(d.dice, multiplier), i === 0 ? extraDice : 0)} ${d.type}`, i === 0 ? spell.name : `${spell.name} (${d.type})`,
                i === 0 ? stats.spellDamage + modifierTotal(spellMods, 'spellDamage') : 0, crit, random))
    }
    if (spell.heal) {
        const text = spell.description.join(' ')
        const addsMental = /spellcasting ability modifier|Mental modifier/i.test(text)
        result.heal = rollDice(spell.heal, 'Healing', addsMental ? abilityModifier(character.stats.mental) : 0, false, random)
    }
    const items = equippedItems(character).filter((i) => i.type === 'Staff' || i.type === 'Wand')
    if (spell.name !== 'Eldritch Blast' && options.some((option) => option.effect === 'empower')) {
        empowerDamage(character, result.damage, random)
    }
    result.reminders = [...items.flatMap(manualEffects), ...featureReminders(character, ['cast']), ...itemReminders(character, ['cast']),
        ...options.map((option) => `${option.label}: ${option.reminder}`)]
    if (options.some((option) => option.effect === 'overchannel')) {
        for (const damage of result.damage) {
            const parsed = parseDice(damage.expression)
            if (!parsed) continue
            damage.rolls = damage.rolls.map(() => parsed.sides)
            damage.total = Math.max(0, damage.rolls.reduce((sum, value) => sum + value, 0) + damage.bonus)
        }
        const used = character.poolsUsed?.Overchannel ?? 0
        result.reminders.push(used ? `Overchannel self-damage: take ${(used + 1) * spell.level}d12 necrotic damage; ignores resistance and immunity.`
            : 'Overchannel: first use since your last long rest; no self-damage.')
    }
    return result
}
