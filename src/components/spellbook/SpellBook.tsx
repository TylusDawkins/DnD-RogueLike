import './spellbook.css'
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

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    const castSpell = (spell: Spell) => {
        const characterCopy = { ...character }
        characterCopy.spellSlotsUsed = { ...characterCopy.spellSlotsUsed }
        if ((character.currentSpellPoints - spellCosts[spell.level] >= 0)) {
            if (spellLimits[spell.level]) {
                if (character.spellSlotsUsed[spell.level] >= spellLimits[spell.level]!) {
                    alert(`You can only use ${spellLimits[spell.level]} spells at that level before resting, please rest.`)
                    return
                }
                characterCopy.spellSlotsUsed[spell.level] += 1
            }
            characterCopy.currentSpellPoints -= spellCosts[spell.level]
            saveCharacter(characterCopy)
            setCharacter(characterCopy)
        } else {
            alert("Not enough points")
        }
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
                        <button style={{ fontSize: "1em", marginTop: "1em" }} onClick={() => { castSpell(spell) }}>Cast</button>
                    </div>
                ))}
            </div>
        </div>
    ) : null
}

export default SpellBook
