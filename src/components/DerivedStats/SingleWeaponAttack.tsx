import { useState } from 'react'
import type { Character } from '../../types'
import { findItem, rollSingleAttack, type ActionResult } from '../../utilities/rules'
import AttackResults from './AttackResults'

interface SingleWeaponAttackProps {
    character: Character;
    attackCharacter?: Character;
    label: string;
    reminder?: string;
    once?: boolean;
    offHand?: boolean;
    setCharacter: (character: Character) => void;
    saveCharacter: (character?: Character) => void;
}

function SingleWeaponAttack({ character, attackCharacter, label, reminder, once, offHand, setCharacter, saveCharacter }: SingleWeaponAttackProps) {
    const [results, setResults] = useState<ActionResult[]>([])
    const [advantage, setAdvantage] = useState(false)
    const [used, setUsed] = useState(false)
    const context = attackCharacter ?? character
    const attack = () => {
        if (once && used) return
        const result = rollSingleAttack(context, { advantage, offHand })
        if (reminder) result.reminders.push(reminder)
        setResults([result])
        setAdvantage(false)
        setUsed(true)
    }
    return <div className="single-weapon-attack">
        <label><input type="checkbox" checked={advantage} onChange={(event) => setAdvantage(event.target.checked)} /> Advantage</label>
        <button type="button" title={reminder} disabled={(once && used) || findItem(context, context.equipped?.mainHand)?.type !== 'Weapon'} onClick={attack}>{label}</button>
        <AttackResults character={character} results={results} setResults={setResults} setCharacter={setCharacter} saveCharacter={saveCharacter} />
    </div>
}

export default SingleWeaponAttack
