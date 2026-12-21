import './derivedstats.css'
import { useState } from 'react'
import type { Character } from '../../types'
import { derivedStats, attackCount, rollAttacks, type ActionResult, type DerivedStatKey, type StatPart } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'

interface DerivedStatsProps {
    character: Character;
    canCast: boolean;
}

const signed = (value: number) => value >= 0 ? `+${value}` : String(value)

function Breakdown({ parts }: { parts: StatPart[] }) {
    return (
        <ul className="derived-breakdown">
            {parts.map((part, i) => <li key={i}><span>{part.label}</span><span>{part.label === 'Base' ? part.value : signed(part.value)}</span></li>)}
        </ul>
    )
}

function DerivedStats({ character, canCast }: DerivedStatsProps) {
    const stats = derivedStats(character)
    const [attacks, setAttacks] = useState<ActionResult[]>([])

    const row = (key: DerivedStatKey, label: string, value: string, extra?: JSX.Element) => (
        <details className="derived-stat" key={key}>
            <summary><span>{label}</span><span className="derived-value">{value}</span></summary>
            <Breakdown parts={stats.breakdown[key]} />
            {extra}
        </details>
    )

    const damageText = [stats.weaponDice ?? 'Unarmed', signed(stats.damage),
        ...stats.extraDamageDice.map((d) => `+ ${d.dice}`)].join(' ')

    return (
        <div className="derived-stats">
            <h2>Combat</h2>
            <button type="button" className="attack-button" onClick={() => setAttacks(rollAttacks(character))}>
                Attack{attackCount(character) > 1 ? ` (×${attackCount(character)})` : ''}
            </button>
            {attacks.map((result, i) => (
                <RollResult key={i} result={result} onClose={() => setAttacks(attacks.filter((_, j) => j !== i))} />
            ))}
            {row('ac', 'AC', String(stats.ac))}
            {stats.initiative ? row('initiative', 'Initiative', signed(stats.initiative)) : null}
            {stats.speed ? row('speed', 'Speed', `${stats.speed} ft`) : null}
            {stats.saves ? row('saves', 'Saving throws', signed(stats.saves)) : null}
            {stats.maxHp ? row('maxHp', 'Max HP bonus', signed(stats.maxHp)) : null}
            {row('attack', 'To-hit', signed(stats.attack))}
            {row('damage', 'Damage', damageText, stats.extraDamageDice.length ? (
                <ul className="derived-breakdown">
                    {stats.extraDamageDice.map((d, i) => <li key={i}><span>{d.label}</span><span>{d.dice}</span></li>)}
                </ul>
            ) : undefined)}
            {canCast ? <>
                {row('spellAttack', 'Spell attack', signed(stats.spellAttack))}
                {row('spellSaveDC', 'Spell save DC', String(stats.spellSaveDC))}
                {stats.spellDamage ? row('spellDamage', 'Spell damage', signed(stats.spellDamage)) : null}
            </> : null}
            {stats.situational.length ? (
                <div className="derived-situational">
                    <h3>Situational</h3>
                    <ul>
                        {stats.situational.map((m, i) => (
                            <li key={i}>{m.source}: {m.die ? `+${m.value}d${m.die}` : signed(m.value)} {m.stat === 'ac' ? 'AC' : m.stat} {m.condition}</li>
                        ))}
                    </ul>
                </div>
            ) : null}
        </div>
    )
}

export default DerivedStats
