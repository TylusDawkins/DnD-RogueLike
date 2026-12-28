import './diceroller.css'
import { useState } from 'react'
import Modal from '../Modal/Modal'
import { DICE, poolExpression, rollPool, type Counts, type Mode } from './dice'

interface DiceRollerProps {
    open: boolean;
    onClose: () => void;
}

type PoolRoll = ReturnType<typeof rollPool>

const signed = (value: number) => value >= 0 ? `+${value}` : String(value)

function LatestRoll({ roll }: { roll: PoolRoll }) {
    const twenties = roll.dice.filter((die) => die.sides === 20)
    const natural = twenties.length === 1 ? twenties[0].kept : undefined
    return (
        <div className="dice-result">
            <strong className="dice-total">{roll.total}</strong>
            {natural === 20 ? <strong className="dice-crit">Natural 20!</strong> : null}
            {natural === 1 ? <strong className="dice-fumble">Natural 1</strong> : null}
            {DICE.map((sides) => {
                const dice = roll.dice.filter((die) => die.sides === sides)
                return dice.length ? (
                    <div className="dice-values" key={sides}>
                        <strong>d{sides}</strong>
                        {dice.map(({ kept, dropped }, i) => (
                            <span key={i}>{kept}{dropped !== undefined ? (
                                <> <span className="dice-dropped">dropped </span><s>{dropped}</s></>
                            ) : null}</span>
                        ))}
                    </div>
                ) : null
            })}
            {roll.modifier ? <div>Modifier {signed(roll.modifier)}</div> : null}
        </div>
    )
}

function DiceRoller({ open, onClose }: DiceRollerProps) {
    const [counts, setCounts] = useState<Counts>({})
    const [modifier, setModifier] = useState(0)
    const [mode, setMode] = useState<Mode>('normal')
    const [rolls, setRolls] = useState<PoolRoll[]>([])
    const [latest, ...history] = rolls
    const expression = poolExpression(counts, modifier, mode)

    const removeDie = (sides: typeof DICE[number]) => {
        const count = counts[sides]! - 1
        setCounts({ ...counts, [sides]: count })
        if (sides === 20 && !count) setMode('normal')
    }

    const clear = () => {
        setCounts({})
        setModifier(0)
        setMode('normal')
    }

    const roll = () => {
        const result = rollPool(counts, modifier, mode)
        setRolls([result, ...rolls.slice(0, 10)])
    }

    return (
        <Modal title="Dice" open={open} onClose={onClose} size="narrow" keepMounted>
            <div className="dice-roller">
                <div className="dice-add">
                    {DICE.map((sides) => (
                        <button type="button" key={sides} aria-label={`Add d${sides}`} disabled={counts[sides] === 20}
                            onClick={() => setCounts({ ...counts, [sides]: (counts[sides] ?? 0) + 1 })}>d{sides}</button>
                    ))}
                </div>
                {expression ? (
                    <div className="dice-pool">
                        {DICE.filter((sides) => counts[sides]).map((sides) => (
                            <button type="button" key={sides} aria-label={`Remove d${sides}`}
                                onClick={() => removeDie(sides)}>{counts[sides]}d{sides} −</button>
                        ))}
                    </div>
                ) : null}
                <div className="dice-modifier">
                    <span>Modifier</span>
                    <button type="button" aria-label="Decrease modifier" disabled={modifier === -20}
                        onClick={() => setModifier(modifier - 1)}>−</button>
                    <strong>{signed(modifier)}</strong>
                    <button type="button" aria-label="Increase modifier" disabled={modifier === 20}
                        onClick={() => setModifier(modifier + 1)}>+</button>
                </div>
                <div className="dice-modes" role="radiogroup" aria-label="d20 mode">
                    {(['normal', 'advantage', 'disadvantage'] as const).map((option) => (
                        <label key={option}>
                            <input type="radio" name="dice-mode" disabled={!counts[20]} checked={mode === option}
                                onChange={() => setMode(option)} />
                            <span>{option[0].toUpperCase() + option.slice(1)}</span>
                        </label>
                    ))}
                </div>
                <div className="dice-actions">
                    <button type="button" className="dice-roll" disabled={!expression} onClick={roll}>
                        {expression ? `Roll ${expression}` : 'Roll'}
                    </button>
                    <button type="button" onClick={clear}>Clear</button>
                </div>
                <div role="status">{latest ? <LatestRoll roll={latest} /> : null}</div>
                {history.length ? (
                    <section className="dice-history">
                        <h3>Previous rolls</h3>
                        <ol>{history.map((entry, i) => (
                            <li key={i}><span>{entry.expression}</span> <strong>{entry.total}</strong></li>
                        ))}</ol>
                    </section>
                ) : null}
            </div>
        </Modal>
    )
}

export default DiceRoller
