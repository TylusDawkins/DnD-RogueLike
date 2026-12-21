import './spellbook.css'
import { useState } from 'react'
import { rollSpell, spellDefinition, type ActionResult } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'
import spellLimits from '@utils/spellLimits'
import spellCosts from '@utils/spellCosts'
import type { Spell, Character } from '../../types'

interface SpellBookProps {
    spells: Spell[];
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    character: Character;
    setCharacter: (char: Character) => void;
    saveCharacter: (toSave?: Character) => void;
}

function SpellBook({ spells, isOpen, setIsOpen, character, setCharacter, saveCharacter }: SpellBookProps) {
    const [lastCast, setLastCast] = useState<{ spell: string; result: ActionResult } | null>(null)

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    const castSpell = (spell: Spell) => {
        const characterCopy = { ...character }
        characterCopy.spellSlotsUsed = { ...characterCopy.spellSlotsUsed }
        if ((character.currentSpellPoints - spellCosts[spell.level] >= 0)) {
            if (spellLimits[spell.level]) {
                if ((character.spellSlotsUsed?.[spell.level] ?? 0) >= spellLimits[spell.level]!) {
                    alert(`You can only use ${spellLimits[spell.level]} spells at that level before resting, please rest.`)
                    return
                }
                characterCopy.spellSlotsUsed[spell.level] = (characterCopy.spellSlotsUsed[spell.level] ?? 0) + 1
            }
            characterCopy.currentSpellPoints -= spellCosts[spell.level]
            saveCharacter(characterCopy)
            setCharacter(characterCopy)
            setLastCast({ spell: spell.name, result: rollSpell(characterCopy, spell) })
        } else {
            alert("Not enough points")
        }
    }

    const spellTags = (cast: Spell) => {
        const spell = spellDefinition(cast)
        return [
            spell.attack && `${spell.attack} spell attack`,
            spell.save && `${spell.save} save`,
            ...(spell.damage ?? []).map((d) => `${d.dice} ${d.type}`),
            spell.heal && `heals ${spell.heal}`,
        ].filter(Boolean).join(' · ')
    }

    return isOpen ? (
        <div className="spell-book-modal">
            <div className="spell-book-title">Spell Book</div>
            <div className="close-modal" onClick={closeModal}>X</div>
            <div className='spell-book'>
                {spells.map((spell) => (
                    <div className='spell' key={spell.name}>
                        <div className="spell-name">{spell.name}</div>
                        <div>level:{spell.level}</div>
                        <div className="spell-description"
                            style={{ color: 'black', WebkitTextFillColor: '' }}
                            dangerouslySetInnerHTML={{
                                __html: [...spell.description, ...spell.higherLevel].join("<br><br>")
                            }}>
                        </div>
                        <div className="spell-higherlevel" style={{ color: 'black', WebkitTextFillColor: '' }}>{spell.higherLevel}</div>
                        <div className="spell-tags">{spellTags(spell)}</div>
                        <button style={{ fontSize: "1em", marginTop: "1em" }} onClick={() => { castSpell(spell) }}>Cast</button>
                        {lastCast?.spell === spell.name ? <RollResult result={lastCast.result} onClose={() => setLastCast(null)} /> : null}
                    </div>
                ))}
            </div>
        </div>
    ) : null
}

export default SpellBook
