import "./spellmodal.css"
import '../../../src/globals.css'
import type { Spell } from "../../types"
import Modal from "../Modal/Modal"

interface SpellModalProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    choices: Spell[];
    resolveEmpty: () => void;
    addSpell: (spell: Spell) => void;
    candidates?: Spell[];
}

function SpellModal({ isOpen, setIsOpen, addSpell, choices, resolveEmpty }: SpellModalProps) {
    return isOpen ? (
        <Modal title="Choose a spell" onClose={() => setIsOpen(false)} className="spell-choice-modal">
            {!choices.length ? <div className="spell-choice-empty">No eligible spells remain. <button type="button" onClick={resolveEmpty}>Close</button></div> : null}
            <div className="spell-choice-grid">
                {choices.map((spell, i) => {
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
                            <button className="spell-choice-btn" onClick={() => { addSpell(spell) }}>Choose</button>
                        </div>
                    )
                })}
            </div>
        </Modal>
    ) : null
}

export default SpellModal
