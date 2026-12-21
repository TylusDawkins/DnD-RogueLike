import bookImage from '/assets/book_icon.png'
import backButtonImage from "/public/assets/back_scroll.png"
import restIcon from '@assets/rest_icon.png'
import deathIcon from '@assets/death_icon.png'
import inventoryIcon from '@assets/inventory_icon.png'
import "./Character.css"
import "/src/globals.css"
import { useEffect, useState } from "react"
import FeatureModal from "@components/featuremodal/FeatureModal"
import SpellModal from "@components/spellmodal/SpellModal"
import SpellBook from "@components/spellbook/SpellBook"
import classes from "@utils/classes"
import { useParams } from 'react-router-dom'
import InventoryModal from '../../components/InventoryModal/InventoryModal'
import DerivedStats from '../../components/DerivedStats/DerivedStats'
import Resources from '../../components/Resources/Resources'
import getRandomReward from '../../utilities/RewardsUtil'
import { formatDescription } from '@utils/formatDescription'
import { getProficiencyBonus, PROFICIENCY_TABLE } from '../../utilities/proficiency'
import { chooseFeatureSpell, featurePools, featureSpellChoicePool, gainFeature, grantFeatureSpells } from '../../utilities/rules'
import allFeatures from '../../utilities/features'
import type { Character as CharacterType, Feature, Spell, CharactersMap } from '../../types'

interface CharacterPageProps {
    character: CharacterType;
    setCharacter: (char: CharacterType) => void;
    characters: CharactersMap;
    getCharacters: () => void;
}

// Features renamed since characters were saved; keys are old names.
const RENAMED_FEATURES: Record<string, string> = {
    "Meta Magic": "Metamagic",
    "Physical of the Grave": "Fortitude of the Grave",
    "Eldritch Invocations": "Eldritch Connection",
}

function restoreFeatures(character: CharacterType): CharacterType {
    return grantFeatureSpells({
        ...character,
        features: (character.features ?? []).map((feature) => {
            const name = RENAMED_FEATURES[feature.name] ?? feature.name
            return allFeatures.find((definition) => definition.name === name) ?? feature
        }),
    })
}

export default function Character({ character, setCharacter, characters, getCharacters }: CharacterPageProps) {

    const [isFeatureModalOpen, setIsFeatureModalOpen] = useState(false)
    const [isSpellModalOpen, setIsSpellModalOpen] = useState(false)
    const [isSpellBookOpen, setIsSpellBookOpen] = useState(false)
    const [shouldOpenSpellModal, setShouldOpenSpellModal] = useState(true)
    const [isInventoryOpen, setIsInventoryOpen] = useState(false)
    const [pointsLeft, setPointsLeft] = useState(0)
    const [pendingSpellFeature, setPendingSpellFeature] = useState<string | null>(null)

    const { type, id } = useParams<{ type: string; id: string }>()

    const charClass = classes.find((c) => c.name === type)!
    const canUseSpells = charClass.canCast || !!character.spells?.length

    const openFeatureModal = () => {
        setIsFeatureModalOpen(!isFeatureModalOpen)
    }

    const openSpellModal = () => {
        setIsSpellModalOpen(!isSpellModalOpen)
    }

    const openSpellBook = () => {
        setIsSpellBookOpen(!isSpellBookOpen)
    }

    const addSpell = (spell: Spell) => {
        const characterCopy = { ...character }
        characterCopy.spells = [...characterCopy.spells, spell]
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const addFeature = (feature: Feature) => {
        const updated = gainFeature(character, feature)
        setCharacter(updated)
        saveCharacter(updated)
        if (allFeatures.find((definition) => definition.name === feature.name)?.grantsSpellChoice) setPendingSpellFeature(feature.name)
    }

    const addGrantedSpell = (spell: Spell) => {
        if (!pendingSpellFeature) return
        const updated = chooseFeatureSpell(character, pendingSpellFeature, spell)
        if (!updated) return
        setCharacter(updated)
        saveCharacter(updated)
        setPendingSpellFeature(null)
    }

    const rest = () => {
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        characterCopy.stats.currentHp = character.stats.maxHp
        characterCopy.currentSpellPoints = character.maxSpellPoints ?? 0
        characterCopy.poolsUsed = {}
        const powerSurge = featurePools(characterCopy).find((pool) => pool.resource === 'Power Surge')
        if (powerSurge) characterCopy.poolsUsed[powerSurge.resource] = powerSurge.max - 1
        characterCopy.activeToggles = []
        characterCopy.spellSlotsUsed = { ...characterCopy.spellSlotsUsed }
        for (const spellslot in characterCopy.spellSlotsUsed) {
            characterCopy.spellSlotsUsed[Number(spellslot)] = 0
        }
        setCharacter({ ...characterCopy })
        saveCharacter(characterCopy)
    }

    const reset = () => {
        const resetConfirmation = confirm("Are you sure that you want to reset your character's progress?")
        if (resetConfirmation) {
            const characterCopy = { ...character }
            characterCopy.stats = { ...characterCopy.stats }
            characterCopy.stats.physical = 10
            characterCopy.stats.fortitude = 10
            characterCopy.stats.mental = 10
            characterCopy.stats.maxHp = charClass.baseStats.baseHp + Math.floor((characterCopy.stats.fortitude - 10) / 2)
            characterCopy.stats.currentHp = characterCopy.stats.maxHp
            characterCopy.features = []
            characterCopy.spells = []
            characterCopy.featureSpellChoices = {}
            characterCopy.level = 0
            characterCopy.pointsLeft = 0
            characterCopy.totalPoints = 0
            if (charClass.canCast && charClass.spellPoints) {
                characterCopy.maxSpellPoints = charClass.spellPoints[characterCopy.level]
                characterCopy.currentSpellPoints = characterCopy.maxSpellPoints ?? 0
            }
            setCharacter(characterCopy)
        }
    }

    const openInventory = () => {
        setIsInventoryOpen(!isInventoryOpen)
    }

    const getReward = (characterCopy: CharacterType) => {
        const randomReward = getRandomReward(characterCopy)
        characterCopy.inventory = [...characterCopy.inventory]
        randomReward.id = crypto.randomUUID()
        characterCopy.inventory.push(randomReward)
        alert(`You have received ${randomReward.name}, please check your inventory for more info!`)
    }

    const initCharacter = () => {
        getCharacters()
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        const fortMod = Math.floor((characterCopy.stats.fortitude - 10) / 2)
        characterCopy.stats.maxHp = character.stats.maxHp || (charClass.baseStats.baseHp + fortMod)
        characterCopy.stats.currentHp = character.stats.currentHp || characterCopy.stats.maxHp
        characterCopy.type = type!
        if (charClass.canCast && charClass.spellPoints) {
            characterCopy.maxSpellPoints = charClass.spellPoints[character.level]
            characterCopy.currentSpellPoints = character.currentSpellPoints ?? charClass.spellPoints[character.level]
        }
        characterCopy.type = character.type || type!
        characterCopy.inventory = characterCopy.inventory || []
        characterCopy.inventory = characterCopy.inventory.map((item) => ({ ...item, id: item.id || crypto.randomUUID() }))
        characterCopy.equipped = characterCopy.equipped || {}
        setCharacter(restoreFeatures(characterCopy))
    }

    const saveCharacter = (toSave: CharacterType = character) => {
        if (!toSave.name) {
            alert("Please give your character a name, otherwise it fails to save")
            return
        }
        const stored = JSON.parse(localStorage.getItem("characters") || "{}") as CharactersMap
        stored[toSave.id] = toSave
        localStorage.setItem("characters", JSON.stringify(stored))
    }

    const changeCurrentSpellPoints = (e: React.ChangeEvent<HTMLInputElement>) => {
        const characterCopy = { ...character }
        characterCopy.currentSpellPoints = Number(e.target.value)
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeHp = (e: React.ChangeEvent<HTMLInputElement>) => {
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        characterCopy.stats.currentHp = Number(e.target.value)
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeName = (e: React.ChangeEvent<HTMLInputElement>) => {
        const characterCopy = { ...character }
        characterCopy.name = e.target.value
        setCharacter(characterCopy)
    }

    const changeDescription = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const characterCopy = { ...character }
        characterCopy.description = e.target.value
        setCharacter(characterCopy)
    }

    const changeStats = (stat: "physical" | "fortitude" | "mental", change: number) => {
        if (character.stats[stat] + change < 10) {
            alert("Stats cannot go below 10")
            return
        }
        if (change > 0 && character.pointsLeft < 1) {
            alert("No points available");
            return
        }
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        characterCopy.stats[stat] += change
        characterCopy.pointsLeft -= change
        setCharacter({ ...characterCopy })
        setPointsLeft(pointsLeft - change)
        saveCharacter(characterCopy)
    }

    const addStatPoint = () => {
        const characterCopy = { ...character }
        characterCopy.pointsLeft += 1
        setPointsLeft(character.pointsLeft)
        setCharacter({ ...characterCopy })
        saveCharacter(characterCopy)
    }

    const removeStatPoint = () => {
        const characterCopy = { ...character }
        characterCopy.pointsLeft -= 1
        setPointsLeft(character.pointsLeft)
        setCharacter({ ...characterCopy })
        saveCharacter(characterCopy)
    }

    const levelUp = () => {
        if (character.pointsLeft) {
            alert("Please spend all points before leveling")
            return
        }
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        characterCopy.level += 1
        if (character.level > 0) {
            const hpGain = Math.floor(charClass.baseStats.baseHp / 2) + Math.floor((characterCopy.stats.fortitude - 10) / 2)
            characterCopy.stats.maxHp += hpGain
            characterCopy.stats.currentHp += hpGain
        }
        getReward(characterCopy)
        if (charClass.canCast && charClass.spellPoints) {
            characterCopy.maxSpellPoints = charClass.spellPoints[characterCopy.level]
            characterCopy.currentSpellPoints += (charClass.spellPoints[characterCopy.level] - charClass.spellPoints[characterCopy.level - 1])
        }
        if (type === "Fighter") {
            characterCopy.pointsLeft += 2
            characterCopy.totalPoints += 2
            setCharacter(characterCopy)
            saveCharacter(characterCopy)
        } else {
            characterCopy.pointsLeft += 1
            characterCopy.totalPoints += 1
            setCharacter(characterCopy)
            saveCharacter(characterCopy)
        }
        if (type === "Mage") {
            if (character.level % 2 === 0) {
                openFeatureModal()
                return
            }
            openSpellModal()
            return
        }
        openFeatureModal()
    }

    useEffect(() => {
        initCharacter()
    }, [])

    useEffect(() => {
        if (!characters) return
        for (const charId in characters) {
            if (characters[charId].id === id) {
                setCharacter(restoreFeatures(characters[charId]))
            }
        }
    }, [characters])

    return (
        <div className="main">
            <a href="/">
                <img src={backButtonImage} className="backImage icon" />
            </a>

            <div className='topRight'>
                <div className='gameplayButtons'>
                    {canUseSpells ?
                        <>
                            <SpellBook
                                spells={character.spells}
                                isOpen={isSpellBookOpen}
                                setIsOpen={setIsSpellBookOpen}
                                character={character}
                                setCharacter={setCharacter}
                                saveCharacter={saveCharacter}
                            />
                            <img src={bookImage} className="spellBookIcon icon" onClick={openSpellBook} />
                        </> :
                        null
                    }
                    <img src={restIcon} onClick={rest} className='restIcon icon' alt='Rest Button' />
                    <img src={deathIcon} onClick={reset} className='deathIconb icon' alt="Death Icon" />
                    <img src={inventoryIcon} onClick={openInventory} className="icon" alt="Inventory Icon" />
                </div>
                <button onClick={() => saveCharacter()} className='saveButton'>Save</button>
            </div>

            <SpellModal
                playerLevel={character.level}
                type={type === "Hybrid" ? "halfcaster" : "mage"}
                isOpen={isSpellModalOpen && !pendingSpellFeature}
                setIsOpen={setIsSpellModalOpen}
                playerSpells={character.spells}
                addSpell={addSpell}
            />

            <SpellModal
                playerLevel={character.level}
                type={type === "Hybrid" ? "halfcaster" : "mage"}
                isOpen={!!pendingSpellFeature}
                setIsOpen={(open) => { if (!open) setPendingSpellFeature(null) }}
                playerSpells={character.spells}
                addSpell={addGrantedSpell}
                candidates={pendingSpellFeature ? featureSpellChoicePool(character, pendingSpellFeature) : []}
            />

            <FeatureModal
                classFeatures={charClass.features}
                isOpen={isFeatureModalOpen}
                setIsOpen={setIsFeatureModalOpen}
                addFeature={addFeature}
                spellModalOpen={isSpellModalOpen}
                setSpellModalOpen={setIsSpellModalOpen}
                shouldOpenSpellModal={type === "Mage" ? true : charClass.canCast ? shouldOpenSpellModal : false}
                setShouldOpenSpellModal={type === "Mage" || !charClass.canCast ? () => { } : setShouldOpenSpellModal}
                playerLevel={character.level}
                character={character}
            />

            <InventoryModal
                isOpen={isInventoryOpen}
                setIsOpen={setIsInventoryOpen}
                character={character}
                setCharacter={setCharacter}
                saveCharacter={saveCharacter}
            />

            <div className="characterCard">
                <img className="charImage" src={charClass.image} />
                <div className="cardText">
                    <div className="charName">Name: <input style={{ backgroundColor: "" }} onChange={(e) => { changeName(e) }} value={character.name}></input></div>
                    <div className="charDescription charText"> Description: <br></br> <textarea className='dark charTextArea' onChange={(e) => { changeDescription(e) }} value={character.description}></textarea></div>
                </div>
            </div>

            <div className="characterInfo">
                <h1>Stats</h1>
                <div className="topInfo">
                    <div className='levelInfo'>
                        <h1>Level: {character.level}</h1>
                        <h1>Stat Points Left: {character.pointsLeft}</h1>
                    </div>
                    <div className='proficiencyInfo'>
                        <h1>Proficiency Bonus: +{getProficiencyBonus(character.level)}</h1>
                        <details>
                            <summary>Proficiency table</summary>
                            <table className="proficiencyTable">
                                <thead>
                                    <tr><th>Level</th><th>Bonus</th></tr>
                                </thead>
                                <tbody>
                                    {PROFICIENCY_TABLE.map((row) => (
                                        <tr key={row.minLevel} className={getProficiencyBonus(character.level) === row.bonus ? 'current' : undefined}>
                                            <td>{row.minLevel}-{row.maxLevel}</td>
                                            <td>+{row.bonus}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </details>
                    </div>
                    <div className='hpInfo'>
                        <h1> Max HP: {character.stats.maxHp}</h1>
                        <h1>Current HP: <input type="number" min={0} max={character.stats.maxHp} value={character.stats.currentHp} className='hpInput' onChange={(e) => { changeHp(e) }}></input></h1>
                    </div>
                    {charClass.canCast ? <div className='spellPointsInfo'>
                        <h1>Max Spell Points: {character.maxSpellPoints}</h1>
                        <h1>Current Spell Points: <input type="number" className='hpInput' max={character.maxSpellPoints} value={character.currentSpellPoints} onChange={(e) => changeCurrentSpellPoints(e)} ></input></h1>
                    </div> : null}
                </div>
                <div className="stats">
                    <div id="stat">
                        <h2 id="physical">Physical: {character.stats.physical}</h2>
                        <div className="statButtons">
                            <button className="statButton" onClick={() => { changeStats("physical", 1) }}>&#8593;</button>
                            <button className="statButton" onClick={() => { changeStats("physical", -1) }}>&#8595;</button>
                        </div>
                    </div>
                    <div id="stat">
                        <h2>Fortitude: {character.stats.fortitude}</h2>
                        <div className="statButtons">
                            <button className="statButton" onClick={() => { changeStats("fortitude", 1) }}>&#8593;</button>
                            <button className="statButton" onClick={() => { changeStats("fortitude", -1) }}>&#8595;</button>
                        </div>
                    </div>
                    <div id="stat">
                        <h2>Mental: {character.stats.mental}</h2>
                        <div className="statButtons">
                            <button className="statButton" onClick={() => { changeStats("mental", 1) }}>&#8593;</button>
                            <button className="statButton" onClick={() => { changeStats("mental", -1) }}>&#8595;</button>
                        </div>
                        <button className="addStatButton" onClick={addStatPoint}> Add Stat </button>
                        <button className="addStatButton" onClick={removeStatPoint}> Remove Stat </button>
                    </div>
                </div>
                <DerivedStats character={character} canCast={canUseSpells} setCharacter={setCharacter} saveCharacter={saveCharacter} />
                <Resources character={character} setCharacter={setCharacter} saveCharacter={saveCharacter} />
                <button className="levelButton" onClick={levelUp}>Level up!</button>
                <div className="features">
                    {character.features.map((feature, i) => {
                        const featureLevel = character.features.filter((f) => f.name === feature.name).length;
                        return (
                            <div className="feature-row" key={i} tabIndex={0}>
                                <h3>Level {i + 1}: {feature.name}</h3>
                                <div className="feature-popup">
                                    {formatDescription(feature.description, featureLevel)}
                                </div>
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
