import './spellbook.css'
import { useState } from 'react'
import { castOptions, castOptionCost, selectedCastOptions, validCastOptions, payCastOptions, featureSpells, featureStacks, followUpAttack, freeSpellCasts, payFreeSpellCast, rollSpell, spellDefinition, type ActionResult } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'
import Modal from '../Modal/Modal'
import SingleWeaponAttack from '../DerivedStats/SingleWeaponAttack'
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
    const [lastCast, setLastCast] = useState<{ spell: string; result: ActionResult; id: number } | null>(null)
    const [selections, setSelections] = useState<Record<string, CastOption['effect'][]>>({})
    const availableSpells = [...spells, ...featureSpells(character).filter((spell) => !spells.some((known) => known.name === spell.name))]
    const blastDescription = `Fire ${Math.max(1, featureStacks(character, 'Eldritch Connection'))} beams, one per Eldritch Connection stack. Each beam makes its own ranged spell attack and deals 1d10 force damage on a hit. You can aim the beams at the same target or different targets.`
    const chosen = (spell: Spell) => selectedCastOptions(character, selections[spell.name] ?? [], spell)
    const totalCost = (spell: Spell, selected = chosen(spell), free = false) => (free || selected.some((option) => option.spell === spell.name) ? 0 : spellCosts[spell.level] ?? 0)
        + selected.reduce((sum, option) => sum + castOptionCost(option, spell), 0)

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    const castSpell = (spell: Spell, free = false) => {
        const selected = chosen(spell)
        if (!validCastOptions(selected)) return
        const payment = payCastOptions(character, selected)
        const characterCopy = payment && free ? payFreeSpellCast(payment, spell) : payment
        if (!characterCopy) return
        if (!availableSpells.some((known) => known.name === spell.name)) return
        characterCopy.spellSlotsUsed = { ...characterCopy.spellSlotsUsed }
        if (((character.currentSpellPoints ?? 0) - totalCost(spell, selected, free) >= 0)) {
            if (!free && spellLimits[spell.level] && !selected.some((option) => option.spell === spell.name)) {
                if ((character.spellSlotsUsed?.[spell.level] ?? 0) >= spellLimits[spell.level]!) {
                    alert(`You can only use ${spellLimits[spell.level]} spells at that level before resting, please rest.`)
                    return
                }
                characterCopy.spellSlotsUsed[spell.level] = (characterCopy.spellSlotsUsed[spell.level] ?? 0) + 1
            }
            characterCopy.currentSpellPoints = (character.currentSpellPoints ?? 0) - totalCost(spell, selected, free)
            saveCharacter(characterCopy)
            setCharacter(characterCopy)
            setLastCast({ spell: spell.name, result: rollSpell(character, spell, selected.map((option) => option.effect)), id: (lastCast?.id ?? 0) + 1 })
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

    const levels = [...new Set(availableSpells.map((spell) => spell.level))].sort((a, b) => a - b)

    return isOpen ? (
        <Modal title="Spell Book" onClose={closeModal} className="spell-book-modal">
            <div className='spell-book'>
                {levels.map((level) => (
                    <section className="spell-group" key={level}>
                        <h3 className="spell-group-title">{level === 0 ? 'Cantrips' : `Level ${level}`}</h3>
                        {availableSpells.filter((spell) => spell.level === level).map((spell) => (
                            <div className='spell' key={spell.name}>
                                <div className="spell-head">
                                    <div className="spell-name">{spell.name}</div>
                                    <div className="spell-tags">{spellTags(spell)}</div>
                                </div>
                                <div className="spell-actions">
                                    <button
                                        disabled={totalCost(spell) > (character.currentSpellPoints ?? 0) || !validCastOptions(chosen(spell)) || !payCastOptions(character, chosen(spell))}
                                        onClick={() => { castSpell(spell) }}>Cast ({totalCost(spell)} points)</button>
                                    {freeSpellCasts(character, spell).length ? <button type="button"
                                        disabled={!freeSpellCasts(character, spell).some((entry) => entry.remaining > 0)
                                            || totalCost(spell, chosen(spell), true) > (character.currentSpellPoints ?? 0)
                                            || !validCastOptions(chosen(spell)) || !payCastOptions(character, chosen(spell))}
                                        onClick={() => castSpell(spell, true)}>
                                        Cast free ({freeSpellCasts(character, spell).reduce((sum, entry) => sum + entry.remaining, 0)} left)
                                    </button> : null}
                                </div>
                                <div className="cast-options">
                                    {castOptions(character, spell).map((option) => {
                                        const selected = chosen(spell)
                                        const checked = selected.some((entry) => entry.effect === option.effect)
                                        const next = [...selected, option]
                                        return (
                                            <div key={option.effect}>
                                                <label title={option.reminder}>
                                                    <input type="checkbox" checked={checked}
                                                        disabled={!checked && (!validCastOptions(next) || !payCastOptions(character, next)
                                                            || totalCost(spell, next, freeSpellCasts(character, spell).some((entry) => entry.remaining > 0)) > (character.currentSpellPoints ?? 0))}
                                                        onChange={(e) => setSelections({ ...selections, [spell.name]: e.target.checked
                                                            ? [...selected.map((entry) => entry.effect), option.effect]
                                                            : selected.filter((entry) => entry.effect !== option.effect).map((entry) => entry.effect) })} />
                                                    {option.label} ({castOptionCost(option, spell)} spell points{option.spell ? ', once per long rest' : ''})
                                                </label>
                                            </div>
                                        )
                                    })}
                                </div>
                                <details className="spell-more">
                                    <summary>Description</summary>
                                    <div className="spell-description"
                                        dangerouslySetInnerHTML={{
                                            __html: spell.name === 'Eldritch Blast' ? blastDescription : [...spell.description, ...spell.higherLevel].join("<br><br>")
                                        }}>
                                    </div>
                                </details>
                                {lastCast?.spell === spell.name ? <RollResult result={lastCast.result} onClose={() => setLastCast(null)}>
                                    {followUpAttack(character, spell) ? <SingleWeaponAttack key={lastCast.id} character={character}
                                        label={followUpAttack(character, spell)!.label} once reminder="Bonus action after casting with your action."
                                        setCharacter={setCharacter} saveCharacter={saveCharacter} /> : null}
                                </RollResult> : null}
                            </div>
                        ))}
                    </section>
                ))}
            </div>
        </Modal>
    ) : null
}

export default SpellBook
