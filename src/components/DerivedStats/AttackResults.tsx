import { useState } from 'react'
import type { Character } from '../../types'
import { applyOnHitOption, attackCharacter, attackOptionCost, onHitOptions, payAttackOptions, type ActionResult, type AttackOptionSelection } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'

interface AttackResultsProps {
    character: Character;
    results: ActionResult[];
    setResults: (results: ActionResult[]) => void;
    setCharacter: (character: Character) => void;
    saveCharacter: (character?: Character) => void;
}

function AttackResults({ character, results, setResults, setCharacter, saveCharacter }: AttackResultsProps) {
    const [levels, setLevels] = useState<Record<string, number>>({})
    const apply = (index: number, selection: AttackOptionSelection) => {
        const updated = applyOnHitOption(character, results, index, selection)
        if (!updated) return
        setResults(updated.results)
        setCharacter(updated.character)
        saveCharacter(updated.character)
    }

    return <>{results.map((result, index) => result.hidden ? null : (
        <RollResult key={index} result={result} onClose={() => setResults(results.map((attack, i) => i === index ? { ...attack, hidden: true } : attack))}>
            {onHitOptions(character, results, index).map(({ feature, option }) => {
                const key = `${index}:${feature}`
                const context = attackCharacter(character, result.attackWeapon)
                const costs = option.cost && 'spellPoints' in option.cost ? option.cost.levels : undefined
                const affordableLevels = costs?.filter((entry) => payAttackOptions(context, [{ feature, level: entry.level }]))
                const level = affordableLevels?.some((entry) => entry.level === levels[key]) ? levels[key] : affordableLevels?.[0]?.level
                const selection = { feature, level }
                if (costs && !affordableLevels?.length) return null
                if (!payAttackOptions(context, [selection])) return null
                const cost = attackOptionCost(context, selection)
                return <div key={feature}>
                    {costs ? <select aria-label={`${option.label} level`} value={level}
                        onChange={(event) => setLevels({ ...levels, [key]: Number(event.target.value) })}>
                        {costs.map((entry) => <option key={entry.level} value={entry.level}
                            disabled={!affordableLevels?.includes(entry)}>
                            Level {entry.level} ({entry.points} points, {entry.dice}d{option.dice?.die})
                        </option>)}
                    </select> : null}
                    <button type="button" title={option.reminder} onClick={() => apply(index, selection)}>
                        {option.label}{cost ? ` (${cost.amount} ${cost.resource})` : ''}
                    </button>
                    {option.reminder ? <span className="roll-detail">{option.reminder}</span> : null}
                </div>
            })}
        </RollResult>
    ))}</>
}

export default AttackResults
