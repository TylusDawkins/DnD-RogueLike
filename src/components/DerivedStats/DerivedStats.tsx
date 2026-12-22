import './derivedstats.css'
import { useState } from 'react'
import type { Character } from '../../types'
import { derivedStats, attackCount, attackOptions, attackOptionCost, bonusAttacks, payAttackOptions, rollAttacks, type AttackOptionSelection, type ActionResult, type DerivedStatKey, type StatPart } from '../../utilities/rules'
import AttackResults from './AttackResults'
import SingleWeaponAttack from './SingleWeaponAttack'

interface DerivedStatsProps {
    character: Character;
    canCast: boolean;
    setCharacter: (char: Character) => void;
    saveCharacter: (toSave?: Character) => void;
}

const signed = (value: number) => value >= 0 ? `+${value}` : String(value)

function Breakdown({ parts }: { parts: StatPart[] }) {
    return (
        <ul className="derived-breakdown">
            {parts.map((part, i) => <li key={i}><span>{part.label}</span><span>{part.label === 'Base' ? part.value : signed(part.value)}</span></li>)}
        </ul>
    )
}

function DerivedStats({ character, canCast, setCharacter, saveCharacter }: DerivedStatsProps) {
    const stats = derivedStats(character)
    const [attacks, setAttacks] = useState<ActionResult[]>([])
    const [selections, setSelections] = useState<AttackOptionSelection[]>([])
    const [levels, setLevels] = useState<Record<string, number>>({})
    const [advantage, setAdvantage] = useState(false)
    const options = attackOptions(character).filter(({ option }) => option.timing === 'before')
    const chosen = selections.filter((selection) => options.some(({ feature }) => selection.feature === feature))

    const attack = (single = false) => {
        const characterCopy = payAttackOptions(character, chosen)
        if (!characterCopy) return
        setAttacks(rollAttacks(character, { advantage, options: chosen, single }))
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
        setSelections([])
        setLevels({})
        setAdvantage(false)
    }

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
            <div className="derived-actions">
                <div className="attack-options">
                    <label><input type="checkbox" checked={advantage} onChange={(e) => setAdvantage(e.target.checked)} /> Advantage</label>
                    {options.map(({ feature, option }) => {
                        const selection = chosen.find((selection) => selection.feature === feature)
                        const level = selection?.level ?? levels[feature] ?? (option.cost && 'spellPoints' in option.cost ? option.cost.levels[0].level : undefined)
                        const next = { feature, level }
                        const cost = attackOptionCost(character, next)
                        const affordable = !!payAttackOptions(character, [...chosen.filter((selection) => selection.feature !== feature), next])
                        return (
                            <div key={feature}>
                                <label title={option.reminder}>
                                    <input type="checkbox" checked={!!selection} disabled={!selection && !affordable}
                                        onChange={(e) => setSelections(e.target.checked ? [...chosen, next] : chosen.filter((selection) => selection.feature !== feature))} />
                                    {option.label}{cost ? ` (${cost.amount} ${cost.resource})` : ''}{option.replacesAttack ? ' — replaces one attack' : ''}
                                </label>
                                {option.cost && 'spellPoints' in option.cost ? (
                                    <select aria-label={`${option.label} level`} value={level}
                                        onChange={(e) => {
                                            const level = Number(e.target.value)
                                            setLevels({ ...levels, [feature]: level })
                                            if (selection) setSelections([...chosen.filter((selection) => selection.feature !== feature), { feature, level }])
                                        }}>
                                        {option.cost.levels.map((entry) => (
                                            <option key={entry.level} value={entry.level} disabled={!payAttackOptions(character, [...chosen.filter((selection) => selection.feature !== feature), { feature, level: entry.level }])}>
                                                Level {entry.level} ({entry.points} points, {entry.dice}d{option.dice?.die})
                                            </option>
                                        ))}
                                    </select>
                                ) : null}
                            </div>
                        )
                    })}
                </div>
                <div className="attack-actions">
                    <button type="button" className="attack-button" disabled={!payAttackOptions(character, chosen)} onClick={() => attack()}>
                        Attack{attackCount(character) > 1 ? ` (×${attackCount(character)})` : ''}
                    </button>
                    <button type="button" disabled={!payAttackOptions(character, chosen)} onClick={() => attack(true)}>Single attack</button>
                    {bonusAttacks(character).map(({ feature, attack, character: context }) => <SingleWeaponAttack key={feature}
                        character={character} attackCharacter={context} label={attack.label} reminder={attack.reminder}
                        offHand={attack.weapon === 'offHand'}
                        setCharacter={setCharacter} saveCharacter={saveCharacter} />)}
                </div>
                <AttackResults character={character} results={attacks} setResults={setAttacks} setCharacter={setCharacter} saveCharacter={saveCharacter} />
            </div>
            <div className="derived-sheet">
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
        </div>
    )
}

export default DerivedStats
