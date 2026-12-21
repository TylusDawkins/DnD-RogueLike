import { Character, Reward } from '../types'
import { getProficiencyBonus } from './proficiency'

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

export function attackBonus(character: Character, bonus = 0): number {
    return proficiencyBonus(character.level) + abilityModifier(character.stats.physical) + bonus
}

export function damageModifier(character: Character, bonus = 0): number {
    return abilityModifier(character.stats.physical) + bonus
}

export function spellAttackBonus(character: Character, bonus = 0): number {
    return proficiencyBonus(character.level) + abilityModifier(character.stats.mental) + bonus
}

export function spellSaveDC(character: Character, bonus = 0): number {
    return 8 + proficiencyBonus(character.level) + abilityModifier(character.stats.mental)
        + featureStacks(character, 'Extra Spell Save DC') + bonus
}

// Armor and shield AC in rewards.json are bonuses over the unarmored 10, not 5e base AC.
export function itemAC(item: Reward | undefined): number {
    if (!item || item.AC === undefined) return 0
    const value = typeof item.AC === 'number' ? item.AC : parseInt(item.AC, 10)
    return Number.isNaN(value) ? 0 : value
}

export function armorClass(character: Character, armor?: Reward, shield?: Reward, bonus = 0): number {
    return 10 + abilityModifier(character.stats.physical) + itemAC(armor) + itemAC(shield) + bonus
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
