import { Character, ItemEffect, Modifier, ModifierStat, Reward } from '../types'
import { getProficiencyBonus } from './proficiency'
import allFeatures from './features'
import effectsData from './itemEffects.json'

const allEffects = effectsData as unknown as ItemEffect[]

// Every game formula lives here so the ruleset can be swapped without touching components.
// Physical stands in for STR, DEX and CON on attacks and AC; Fortitude is CON for HP only;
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

export interface ResolvedModifier extends Omit<Modifier, 'amount'> {
    source: string;
    value: number;
}

function resolve(mods: Modifier[] | undefined, source: string, tier: number, stacks: number): ResolvedModifier[] {
    return (mods ?? []).map(({ amount, ...rest }) => ({
        ...rest,
        source,
        value: amount === 'tier' ? tier : amount === 'stacks' ? stacks : amount,
    }))
}

// Modifiers are looked up by name in the source data, because characters saved in
// localStorage hold copies of features and effects from before modifiers existed.
export function collectModifiers(character: Character, equipped: Reward[] = []): ResolvedModifier[] {
    const result: ResolvedModifier[] = []
    const seen = new Set<string>()
    for (const owned of character.features) {
        if (seen.has(owned.name)) continue
        seen.add(owned.name)
        const def = allFeatures.find((f) => f.name === owned.name)
        result.push(...resolve(def?.modifiers, owned.name, 0, featureStacks(character, owned.name)))
    }
    for (const item of equipped) {
        for (const effect of item.effects ?? []) {
            const def = allEffects.find((e) => e.name === effect.name)
            result.push(...resolve(def?.modifiers, `${item.name} (${effect.name})`, item.tier, 1))
        }
    }
    return result
}

export function modifierTotal(mods: ResolvedModifier[], stat: ModifierStat): number {
    return mods.filter((m) => m.stat === stat && !m.condition).reduce((sum, m) => sum + m.value, 0)
}

export function attackBonus(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return proficiencyBonus(character.level) + abilityModifier(character.stats.physical) + modifierTotal(mods, 'attack')
}

export function damageModifier(character: Character, mods: ResolvedModifier[] = collectModifiers(character)): number {
    return abilityModifier(character.stats.physical) + modifierTotal(mods, 'damage')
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
    return 10 + abilityModifier(character.stats.physical) + itemAC(armor) + itemAC(shield) + modifierTotal(mods, 'ac')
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
