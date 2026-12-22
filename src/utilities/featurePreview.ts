import type { Feature, ModifierStat } from '../types'
import allFeatures from './features'
import { formatDescription } from './formatDescription'

interface RankScaling {
    eachRank: string;
    value: (rank: number) => string;
    label?: string;
}

export interface FeaturePreview {
    eachRank?: string;
    progression: { rank: number; value: string }[];
    upgrade?: string;
}

const modifierLabels: Record<ModifierStat, string> = {
    ac: 'AC', critRange: 'critical range', attacks: 'attacks', weaponDice: 'weapon damage dice',
    spellDice: 'spell damage dice', attack: 'to attack rolls', damage: 'damage', damageDice: 'damage dice',
    spellAttack: 'to spell attack rolls', spellSaveDC: 'spell save DC', spellDamage: 'spell damage',
    saves: 'to saving throws', initiative: 'to initiative', speed: 'feet of speed', maxHp: 'maximum HP',
}

function signed(value: number): string {
    return value >= 0 ? `+${value}` : String(value)
}

function counted(value: number, unit: string): string {
    const singular = unit.endsWith('dice') ? unit.replace(/dice$/, 'die') : unit.replace(/s$/, '')
    return `${value} ${value === 1 ? singular : unit}`
}

function damageScaling(die: number | 'weapon' | 'superiority' | 'bardic', damageType?: string, onCrit?: boolean): RankScaling {
    const value = (rank: number) => typeof die === 'number' ? `${rank}d${die}` : `${rank} ${die} ${rank === 1 ? 'die' : 'dice'}`
    return {
        eachRank: `+${value(1)} extra ${damageType ? `${damageType.toLowerCase()} ` : ''}damage${onCrit ? ' on critical hits' : ''}`,
        value,
    }
}

export function featurePreview(feature: Feature, ownedCount = 0): FeaturePreview {
    const cap = feature.maxStacks ?? Infinity
    if (!feature.stackable || cap <= 1) return { progression: [] }

    const scaling: RankScaling[] = []
    if (feature.rider?.dice === 'stacks') {
        scaling.push(damageScaling(feature.rider.die, feature.rider.damageType, feature.rider.onCrit))
    }
    if (feature.attackOption?.dice?.dice === 'stacks') {
        scaling.push(damageScaling(feature.attackOption.dice.die, feature.attackOption.dice.damageType))
    }
    for (const modifier of feature.modifiers ?? []) {
        if (modifier.amount !== 'stacks' && typeof modifier.amount !== 'number') continue
        const amount = modifier.amount === 'stacks' ? 1 : modifier.amount
        if (!amount) continue
        const label = modifierLabels[modifier.stat]
        const suffix = `${modifier.perLevel ? ' × character level' : ''}${modifier.condition ? ` ${modifier.condition}` : ''}`
        const total = (rank: number) => Math.max(modifier.minimum ?? -Infinity, amount * rank)
        if (modifier.stat === 'attacks') {
            scaling.push({ eachRank: `${signed(amount)} ${Math.abs(amount) === 1 ? 'attack' : 'attacks'} per Attack action`, value: (rank) => counted(1 + total(rank), 'attacks') })
        } else if (modifier.stat === 'weaponDice' || modifier.stat === 'spellDice') {
            const source = modifier.stat === 'weaponDice' ? 'weapon' : 'spell'
            scaling.push({ eachRank: `${signed(amount)} ${source} damage ${Math.abs(amount) === 1 ? 'die' : 'dice'}${suffix}`, value: (rank) => `${counted(total(rank), `${source} dice`)}${suffix}` })
        } else if (modifier.stat === 'damageDice' && modifier.die) {
            scaling.push({ eachRank: `${signed(amount)}d${modifier.die} extra damage${suffix}`, value: (rank) => `${total(rank)}d${modifier.die}${suffix}` })
        } else {
            scaling.push({ eachRank: `${signed(amount)} ${label}${suffix}`, value: (rank) => `${signed(total(rank))}${suffix}`, label })
        }
    }
    const pools = feature.pool ? (Array.isArray(feature.pool) ? feature.pool : [feature.pool]) : []
    for (const pool of pools) {
        const unit = pool.unit ?? 'uses'
        const perLevel = pool.perLevel ? ' × character level' : ''
        const value = (rank: number) => typeof pool.perStack === 'number'
            ? pool.perLevel ? `${pool.perStack * rank}${perLevel} ${unit}` : counted(pool.perStack * rank, unit)
            : `${rank} × ${pool.perStack === 'proficiency' ? 'proficiency bonus' : `${pool.perStack} modifier`}${perLevel} ${unit}`
        scaling.push({ eachRank: `+${value(1)} per ${pool.recharge} rest`, value, label: pools.length > 1 ? pool.resource : undefined })
    }

    const phrase = (feature.description ?? '').split(/(?<=[.!?;])\s+/)
        .filter((part) => /\{[^}]*\blevel\b[^}]*\}/.test(part)).join(' ')
    if (!scaling.length && phrase) {
        scaling.push({ eachRank: formatDescription(phrase, 1), value: (rank) => formatDescription(phrase, rank) })
    }
    if (!scaling.length) {
        return { eachRank: feature.description?.startsWith('Each stack ') ? feature.description.replace(/^Each stack /, 'Each rank: ') : undefined, progression: [] }
    }

    const value = (rank: number) => scaling.map((part) => `${part.value(rank)}${scaling.length > 1 && part.label ? ` ${part.label}` : ''}`).join(', ')
    const ranks = new Set(Array.from({ length: Math.min(4, cap) }, (_, i) => i + 1))
    if (ownedCount > 0 && ownedCount <= cap) ranks.add(ownedCount)
    if (ownedCount > 0 && ownedCount + 1 <= cap) ranks.add(ownedCount + 1)
    return {
        eachRank: `Each rank: ${scaling.map((part) => part.eachRank).join('; ')}`,
        progression: [...ranks].sort((a, b) => a - b).map((rank) => ({ rank, value: value(rank) })),
        upgrade: ownedCount > 0 && ownedCount < cap ? `${value(ownedCount)} → ${value(ownedCount + 1)}` : undefined,
    }
}

export function featureUnlocks(feature: Feature, characterClass: string, catalog = allFeatures): { names: string[]; summary?: string } {
    const names = [...new Set(catalog.filter((candidate) => candidate.classes.includes(characterClass)
        && (candidate.dependency === feature.name || candidate.dependencyAnyOf?.includes(feature.name)))
        .map((candidate) => candidate.name))]
    return {
        names,
        summary: names.length ? `Unlocks: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}` : undefined,
    }
}
