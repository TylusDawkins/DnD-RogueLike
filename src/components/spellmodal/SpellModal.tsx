import { useState, useEffect } from "react"
import "./spellmodal.css"
import '../../../src/globals.css'
import spells from "@utils/spells_updated.json"
import type { Spell } from "../../types"
import Modal from "../Modal/Modal"

const typedSpells = spells as Spell[];

interface SpellModalProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    playerSpells: Spell[];
    addSpell: (spell: Spell) => void;
    playerLevel: number;
    type: string;
    candidates?: Spell[];
}

function SpellModal({ isOpen, setIsOpen, playerSpells, addSpell, playerLevel, type, candidates }: SpellModalProps) {

    const [spellChoices, setSpellChoices] = useState<Spell[]>([])

    let availableSpells: Spell[]

    const getAvailableSpells = () => {
        if (candidates) {
            availableSpells = candidates
            return
        }
        if (type === "halfcaster") {
            if (playerLevel < 5) {
                availableSpells = typedSpells.filter(x => x.level === 1)
            } else if (playerLevel < 9) {
                availableSpells = typedSpells.filter(x => x.level <= 2)
            } else if (playerLevel < 13) {
                availableSpells = typedSpells.filter(x => x.level <= 3)
            } else if (playerLevel < 17) {
                availableSpells = typedSpells.filter(x => x.level <= 4)
            } else {
                availableSpells = typedSpells.filter(x => x.level <= 5)
            }
        }
        else if (type === "mage") {
            availableSpells = typedSpells.filter(x => x.level <= (Math.round(playerLevel / 2)))
        }
    }

    useEffect(() => {
        getRandomChoices()
    }, [isOpen])

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    const getRandomChoices = () => {
        getAvailableSpells()
        const known = new Set(playerSpells.map((spell) => spell.name))
        const candidates = new Map<string, Spell>()
        for (const spell of availableSpells ?? []) {
            if (spell.name !== 'Eldritch Blast' && !known.has(spell.name)) candidates.set(spell.name, spell)
        }
        const pool = [...candidates.values()]
        for (let i = pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[pool[i], pool[j]] = [pool[j], pool[i]]
        }
        setSpellChoices(pool.slice(0, 6))
    }

    const handleClick = (spell: Spell) => {
        addSpell(spell)
        closeModal()
    }

    return isOpen ? (
        <Modal title="Choose a spell" onClose={closeModal} className="spell-choice-modal">
            {!spellChoices.length ? <div className="spell-choice-empty">No eligible spells remain. <button type="button" onClick={closeModal}>Close</button></div> : null}
            <div className="spell-choice-grid">
                {spellChoices.map((spell, i) => {
                    return (
                        <div className="spell-choice-modal-content" key={i}>
                            <div className="spell-choice-name">{spell.name}</div>
                            <div
                                className="spell-choice-desc"
                                dangerouslySetInnerHTML={{
                                    __html: [...spell.description, ...spell.higherLevel].join("<br><br>")
                                }}
                            ></div>
                            <div className="spell-choice-tier">{spell.level === 0 ? 'Cantrip' : `Level ${spell.level}`}</div>
                            <button className="spell-choice-btn" onClick={() => { handleClick(spell) }}>Choose</button>
                        </div>
                    )
                })}
            </div>
        </Modal>
    ) : null
}

export default SpellModal
