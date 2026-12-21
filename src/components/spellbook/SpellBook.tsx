import './spellbook.css'
import { useState } from 'react'
import { castOptions, castOptionCost, selectedCastOptions, validCastOptions, payCastOptions, featureSpells, featureStacks, rollSpell, spellDefinition, type ActionResult } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'
import spellLimits from '@utils/spellLimits'
import spellCosts from '@utils/spellCosts'
import type { Spell, Character, CastOption } from '../../types'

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
    const [selections, setSelections] = useState<Record<string, CastOption['effect'][]>>({})
    const availableSpells = [...spells, ...featureSpells(character).filter((spell) => !spells.some((known) => known.name === spell.name))]
    const blastDescription = `Fire ${Math.max(1, featureStacks(character, 'Eldritch Connection'))} beams, one per Eldritch Connection stack. Each beam makes its own ranged spell attack and deals 1d10 force damage on a hit. You can aim the beams at the same target or different targets.`
    const chosen = (spell: Spell) => selectedCastOptions(character, selections[spell.name] ?? [], spell)
    const totalCost = (spell: Spell, selected = chosen(spell)) => (selected.some((option) => option.spell === spell.name) ? 0 : spellCosts[spell.level] ?? 0)
        + selected.reduce((sum, option) => sum + castOptionCost(option, spell), 0)

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    const castSpell = (spell: Spell) => {
        const selected = chosen(spell)
        if (!validCastOptions(selected)) return
        const characterCopy = payCastOptions(character, selected)
        if (!characterCopy) return
        if (!spells.some((known) => known.name === spell.name) && !selected.some((option) => option.spell === spell.name)) return
        characterCopy.spellSlotsUsed = { ...characterCopy.spellSlotsUsed }
        if (((character.currentSpellPoints ?? 0) - totalCost(spell, selected) >= 0)) {
            if (spellLimits[spell.level] && !selected.some((option) => option.spell === spell.name)) {
                if ((character.spellSlotsUsed?.[spell.level] ?? 0) >= spellLimits[spell.level]!) {
                    alert(`You can only use ${spellLimits[spell.level]} spells at that level before resting, please rest.`)
                    return
                }
                characterCopy.spellSlotsUsed[spell.level] = (characterCopy.spellSlotsUsed[spell.level] ?? 0) + 1
            }
            characterCopy.currentSpellPoints = (character.currentSpellPoints ?? 0) - totalCost(spell, selected)
            saveCharacter(characterCopy)
            setCharacter(characterCopy)
            setLastCast({ spell: spell.name, result: rollSpell(character, spell, selected.map((option) => option.effect)) })
            setSelections({})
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
                {availableSpells.map((spell) => (
                    <div className='spell' key={spell.name}>
                        <div className="spell-name">{spell.name}</div>
                        <div>level:{spell.level}</div>
                        <div className="spell-description"
                            style={{ color: 'black', WebkitTextFillColor: '' }}
                            dangerouslySetInnerHTML={{
                                __html: spell.name === 'Eldritch Blast' ? blastDescription : [...spell.description, ...spell.higherLevel].join("<br><br>")
                            }}>
                        </div>
                        <div className="spell-higherlevel" style={{ color: 'black', WebkitTextFillColor: '' }}>{spell.higherLevel}</div>
                        <div className="spell-tags">{spellTags(spell)}</div>
                        <div className="cast-options" style={{ textAlign: 'left', fontSize: '0.75em' }}>
                            {castOptions(character, spell).map((option) => {
                                const selected = chosen(spell)
                                const checked = selected.some((entry) => entry.effect === option.effect)
                                const next = [...selected, option]
                                return (
                                    <div key={option.effect}>
                                        <label title={option.reminder}>
                                            <input type="checkbox" checked={checked}
                                                disabled={!checked && (!validCastOptions(next) || !payCastOptions(character, next) || totalCost(spell, next) > (character.currentSpellPoints ?? 0))}
                                                onChange={(e) => setSelections({ ...selections, [spell.name]: e.target.checked
                                                    ? [...selected.map((entry) => entry.effect), option.effect]
                                                    : selected.filter((entry) => entry.effect !== option.effect).map((entry) => entry.effect) })} />
                                            {option.label} ({castOptionCost(option, spell)} spell points{option.spell ? ', once per long rest' : ''})
                                        </label>
                                    </div>
                                )
                            })}
                        </div>
                        <button style={{ fontSize: "1em", marginTop: "1em" }}
                            disabled={totalCost(spell) > (character.currentSpellPoints ?? 0) || !validCastOptions(chosen(spell)) || !payCastOptions(character, chosen(spell))
                                || (!spells.some((known) => known.name === spell.name) && !chosen(spell).some((option) => option.spell === spell.name))}
                            onClick={() => { castSpell(spell) }}>Cast ({totalCost(spell)} points)</button>
                        {lastCast?.spell === spell.name ? <RollResult result={lastCast.result} onClose={() => setLastCast(null)} /> : null}
                    </div>
                ))}
            </div>
        </div>
    ) : null
}

export default SpellBook
