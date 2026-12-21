import './rollresult.css'
import type { ActionResult, DiceRoll } from '../../utilities/rules'
import type { ReactNode } from 'react'

interface RollResultProps {
    result: ActionResult;
    onClose: () => void;
    children?: ReactNode;
}

const signed = (value: number) => value >= 0 ? `+${value}` : String(value)

function DiceLine({ roll }: { roll: DiceRoll }) {
    return (
        <li>
            <span>{roll.label}: <strong>{roll.total}</strong></span>
            {roll.condition ? <span className="roll-detail">Conditional: {roll.condition} (excluded from total)</span> : null}
            <span className="roll-detail">{roll.expression} [{roll.rolls.join(', ')}]{roll.bonus ? ` ${signed(roll.bonus)}` : ''}</span>
            {roll.rerolled ? <span className="roll-detail">Kept higher: [{roll.rolls.join(', ')}] = {roll.total}; other roll [{roll.rerolled.rolls.join(', ')}] = {roll.rerolled.total}</span> : null}
            {roll.originalRolls ? <span className="roll-detail">Before Empowered Spell: [{roll.originalRolls.join(', ')}]</span> : null}
        </li>
    )
}

function RollResult({ result, onClose, children }: RollResultProps) {
    const { toHit } = result
    const damageTotal = result.damage.filter((d) => !d.condition).reduce((sum, d) => sum + d.total, 0)
    return (
        <div className="roll-result" role="status">
            <div className="roll-header">
                <span>{result.title}</span>
                <button type="button" className="roll-close" onClick={onClose} aria-label="Dismiss roll">×</button>
            </div>
            {result.beams?.map((beam, i) => <RollResult key={i} result={beam} onClose={onClose} />)}
            {toHit ? (
                <div className={`roll-tohit${toHit.crit ? ' crit' : ''}${toHit.fumble ? ' fumble' : ''}`}>
                    To hit: <strong>{toHit.total}</strong> <span className="roll-detail">({toHit.advantage ? `2d20 [${toHit.naturals.join(', ')}], keep ${toHit.natural}` : `d20 ${toHit.natural}`} {signed(toHit.bonus)})</span>
                    {toHit.crit ? ' Critical hit!' : ''}{toHit.fumble ? ' Natural 1, miss.' : ''}
                </div>
            ) : null}
            {result.saveDC !== undefined ? (
                <div className="roll-save">Targets make a <strong>{result.saveStat}</strong> save against DC <strong>{result.saveDC}</strong></div>
            ) : null}
            {result.damage.length ? (
                <>
                    <ul className="roll-dice">{result.damage.map((d, i) => <DiceLine key={i} roll={d} />)}</ul>
                    {result.damage.length > 1 ? <div className="roll-total">Total damage: <strong>{damageTotal}</strong></div> : null}
                </>
            ) : null}
            {result.heal ? <ul className="roll-dice"><DiceLine roll={result.heal} /></ul> : null}
            {children}
            {result.reminders.length ? (
                <div className="roll-reminders">
                    <div>Also check:</div>
                    <ul>{result.reminders.map((r, i) => <li key={i}>{r}</li>)}</ul>
                </div>
            ) : null}
        </div>
    )
}

export default RollResult
