import { rollDie, type Random } from '../../utilities/rules'

export const DICE = [4, 6, 8, 10, 12, 20, 100] as const
export type Counts = Partial<Record<typeof DICE[number], number>>
export type Mode = 'normal' | 'advantage' | 'disadvantage'

interface RolledDie {
    sides: number;
    kept: number;
    dropped?: number;
}

export function poolExpression(counts: Counts, modifier: number, mode: Mode) {
    const terms = DICE.filter((sides) => counts[sides]).map((sides) => `${counts[sides]}d${sides}`)
    if (!terms.length) return ''
    const bonus = modifier ? ` ${modifier > 0 ? '+' : '-'} ${Math.abs(modifier)}` : ''
    const suffix = counts[20] && mode !== 'normal' ? ` (${mode})` : ''
    return terms.join(' + ') + bonus + suffix
}

export function rollPool(counts: Counts, modifier: number, mode: Mode, random: Random = Math.random) {
    const dice: RolledDie[] = []
    for (const sides of DICE) {
        for (let i = 0; i < (counts[sides] ?? 0); i++) {
            const first = rollDie(sides, random)
            if (sides === 20 && mode !== 'normal') {
                const second = rollDie(sides, random)
                const keepFirst = mode === 'advantage' ? first >= second : first <= second
                dice.push({ sides, kept: keepFirst ? first : second, dropped: keepFirst ? second : first })
            } else {
                dice.push({ sides, kept: first })
            }
        }
    }
    const total = dice.reduce((sum, die) => sum + die.kept, modifier)
    return { expression: poolExpression(counts, modifier, mode), dice, modifier, total }
}
