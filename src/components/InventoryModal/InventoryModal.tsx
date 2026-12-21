import './inventorymodal.css'
import type { Character, Reward, ItemEffect, Equipped, EquipSlot } from '../../types'
import { allowedSlots, derivedStats, equip, isTwoHanded, slotOf, unequip } from '../../utilities/rules'

interface InventoryModalProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    character: Character;
    setCharacter: (char: Character) => void;
    saveCharacter: (toSave?: Character) => void;
}

function InventoryModal({ isOpen, setIsOpen, character, setCharacter, saveCharacter }: InventoryModalProps) {

    const slotLabels: Record<EquipSlot, string> = {
        mainHand: 'Main hand',
        offHand: 'Off hand',
        armor: 'Armor',
    }

    const removeItem = (item: Reward) => {
        const characterCopy = { ...character, equipped: unequip(character.equipped, item.id) }
        characterCopy.inventory = [...characterCopy.inventory]
        characterCopy.inventory.splice(characterCopy.inventory.indexOf(item), 1)
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeEquipment = (nextEquipped: Equipped) => {
        const characterCopy = { ...character, equipped: nextEquipped }
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const equipmentPreview = (nextEquipped: Equipped, item: Reward) => {
        const before = derivedStats(character)
        const after = derivedStats(character, nextEquipped)
        const bonus = (value: number) => value >= 0 ? `+${value}` : String(value)
        const changes: string[] = []
        if (before.ac !== after.ac) changes.push(`AC ${before.ac} → ${after.ac}`)
        if (before.attack !== after.attack) changes.push(`To-hit ${bonus(before.attack)} → ${bonus(after.attack)}`)
        if (before.damage !== after.damage || before.weaponDice !== after.weaponDice) {
            const beforeDamage = [before.weaponDice, bonus(before.damage)].filter(Boolean).join(' ')
            const afterDamage = [after.weaponDice, bonus(after.damage)].filter(Boolean).join(' ')
            changes.push(`Damage ${beforeDamage} → ${afterDamage}`)
        }
        if (before.spellAttack !== after.spellAttack) changes.push(`Spell attack ${bonus(before.spellAttack)} → ${bonus(after.spellAttack)}`)
        if (before.spellSaveDC !== after.spellSaveDC) changes.push(`Spell save DC ${before.spellSaveDC} → ${after.spellSaveDC}`)
        if (before.spellDamage !== after.spellDamage) changes.push(`Spell damage ${bonus(before.spellDamage)} → ${bonus(after.spellDamage)}`)
        const nextIds = Object.values(nextEquipped)
        const displaced = character.inventory.filter((owned) => owned.id && owned.id !== item.id
            && slotOf(character.equipped, owned.id) && !nextIds.includes(owned.id))
        if (displaced.length) changes.push(`(unequips ${displaced.map((owned) => owned.name).join(', ')})`)
        return changes
    }

    const closeModal = () => {
        setIsOpen(!isOpen)
    }

    return isOpen ? (
        <div className="inventory-modal">
            <div className="inventory-title">Inventory</div>
            <div className="close-modal" onClick={closeModal}>X</div>
            <div className='inventory'>
                {character.inventory.map((item, index) => {
                    const equippedSlot = slotOf(character.equipped, item.id)
                    const slots = allowedSlots(item)
                    const options = equippedSlot
                        ? [{ label: 'Unequip', nextEquipped: unequip(character.equipped, item.id) }]
                        : slots.filter((slot) => character.equipped?.[slot] !== item.id).map((slot) => ({
                            label: slots.length === 1 ? 'Equip' : `Equip ${slotLabels[slot].toLowerCase()}`,
                            nextEquipped: equip(character, item, slot),
                        }))
                    return (
                    <div className={`item${equippedSlot ? ' equipped' : ''}`} key={item.id ?? index}>
                        <div onClick={() => { removeItem(item) }}>
                            X
                        </div>
                        <div style={{ fontWeight: "bold" }}>
                            {item.name}
                        </div>
                        <div>
                            type: {item.type}
                        </div>
                        <div>
                            <div>Properties:{item.properties}</div>

                            Effects: {item.effects.map((effect: ItemEffect, i: number) => {
                                const displayEffect = { ...effect };
                                if (displayEffect.special) {
                                    displayEffect.description = displayEffect.special;
                                }

                                return (
                                    <div key={i}>
                                        <div>{displayEffect.name}</div>
                                        <div>{displayEffect.description.replaceAll("{modifier}", String(item.tier))}</div>
                                    </div>
                                )
                            })}

                        </div>
                        {item.damage ? <div>{item.damage}</div> : null}
                        {item.AC ? <div>{item.AC}</div> : null}
                        <div>Tier: {item.tier}</div>
                        {equippedSlot ? <div className='equipped-label'>
                            Equipped: {slotLabels[equippedSlot]}{equippedSlot === 'mainHand' && isTwoHanded(item) ? ' (two-handed)' : ''}
                        </div> : null}
                        {options.length ? <div className='equipment-actions'>
                            {options.map(({ label, nextEquipped }) => {
                                const preview = equipmentPreview(nextEquipped, item)
                                return (
                                    <div className='equipment-option' key={label}>
                                        <button type='button' onClick={() => { changeEquipment(nextEquipped) }}>{label}</button>
                                        {preview.length ? <ul className='equipment-preview'>
                                            {preview.map((change) => <li key={change}>{change}</li>)}
                                        </ul> : null}
                                    </div>
                                )
                            })}
                        </div> : null}
                    </div>
                    )
                })}
            </div>
        </div>
    ) : null
}

export default InventoryModal
