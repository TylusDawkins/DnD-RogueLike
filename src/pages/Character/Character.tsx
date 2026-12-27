import bookImage from '/assets/book_icon.png'
import backButtonImage from "/public/assets/back_scroll.png"
import restIcon from '@assets/rest_icon.png'
import deathIcon from '@assets/death_icon.png'
import inventoryIcon from '@assets/inventory_icon.png'
import "./Character.css"
import "/src/globals.css"
import { useEffect, useRef, useState } from "react"
import FeatureModal from "@components/featuremodal/FeatureModal"
import SpellModal from "@components/spellmodal/SpellModal"
import SpellBook from "@components/spellbook/SpellBook"
import classes from "@utils/classes"
import { useParams } from 'react-router-dom'
import InventoryModal from '../../components/InventoryModal/InventoryModal'
import DerivedStats from '../../components/DerivedStats/DerivedStats'
import Resources from '../../components/Resources/Resources'
import getRandomReward from '../../utilities/RewardsUtil'
import ScrollButton from '../../components/ScrollButton/ScrollButton'
import FeaturesListModal from '../../components/featureslist/FeaturesListModal'
import Modal from '../../components/Modal/Modal'
import DiceRoller from '../../components/DiceRoller/DiceRoller'
import { getProficiencyBonus, PROFICIENCY_TABLE } from '../../utilities/proficiency'
import { chooseDependentFeature, chooseFeatureSpell, dependentFeatureChoices, featurePools, featureSpellChoicePool, gainFeature, grantFeatureSpells, pendingDependentFeatures, totalMaxHp } from '../../utilities/rules'
import { picksForLevel, resolveChoices, resolveSpellChoices, rollActivePick } from '../../utilities/levelPicks'
import allFeatures from '../../utilities/features'
import type { Character as CharacterType, Feature, Spell, CharactersMap } from '../../types'

interface CharacterPageProps {
    character: CharacterType;
    setCharacter: (char: CharacterType) => void;
    characters: CharactersMap;
    getCharacters: () => void;
}

interface FeatureChoicePrompt {
    featureName: string;
    migration?: true;
}

function queueFeatureSpell(character: CharacterType, featureName: string): CharacterType {
    const picks = character.pendingPicks ?? []
    if (picks.some((pick) => pick.kind === 'featureSpell' && pick.featureName === featureName)
        || !featureSpellChoicePool(character, featureName).length) return character
    return { ...character, pendingPicks: [{ kind: 'featureSpell', featureName }, ...picks] }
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
            const definition = allFeatures.find((definition) => definition.name === name) ?? feature
            return feature.fromFeature ? { ...definition, fromFeature: feature.fromFeature } : definition
        }),
    })
}

export default function Character({ character, setCharacter, characters, getCharacters }: CharacterPageProps) {

    const [isPickerOpen, setIsPickerOpen] = useState(false)
    const [isSpellBookOpen, setIsSpellBookOpen] = useState(false)
    const [initialized, setInitialized] = useState(false)
    const [isInventoryOpen, setIsInventoryOpen] = useState(false)
    const [isCombatOpen, setIsCombatOpen] = useState(false)
    const [isDiceOpen, setIsDiceOpen] = useState(false)
    const [isFeaturesListOpen, setIsFeaturesListOpen] = useState(false)
    const [pointsLeft, setPointsLeft] = useState(0)
    const [pendingFeatureChoices, setPendingFeatureChoices] = useState<FeatureChoicePrompt[]>([])
    const checkedChoiceRoots = useRef(new Set<string>())
    const pendingChoice = pendingFeatureChoices[0]
    const pendingFeatureRoot = pendingChoice
        ? allFeatures.find((feature) => feature.name === pendingChoice.featureName) : undefined
    const activePick = character.pendingPicks?.[0]
    const pickLabel = activePick ? activePick.kind === 'feature' ? 'Choose your feature' : 'Choose your spell' : undefined
    const showPick = isPickerOpen && !pendingChoice && !!activePick?.choices

    const { type, id } = useParams<{ type: string; id: string }>()

    const charClass = classes.find((c) => c.name === type)!
    const canUseSpells = charClass.canCast || !!character.spells?.length

    const openSpellBook = () => {
        setIsSpellBookOpen(!isSpellBookOpen)
    }

    const updatePicks = (updated: CharacterType, prompts: FeatureChoicePrompt[] = []) => {
        const next = prompts.length ? updated : rollActivePick(updated, charClass.features)
        setCharacter(next)
        saveCharacter(next)
        setPendingFeatureChoices(prompts)
        setIsPickerOpen(!!next.pendingPicks?.length)
    }

    const finishPick = (updated: CharacterType) => {
        updatePicks({ ...updated, pendingPicks: updated.pendingPicks?.slice(1) })
    }

    const addSpell = (spell: Spell) => {
        const updated = activePick?.featureName ? chooseFeatureSpell(character, activePick.featureName, spell)
            : { ...character, spells: [...character.spells, spell] }
        if (updated) finishPick(updated)
    }

    const finishFeature = (updated: CharacterType, feature: Feature, prompts: FeatureChoicePrompt[]) => {
        if (dependentFeatureChoices(updated, feature.name).length) prompts.unshift({ featureName: feature.name })
        updatePicks(queueFeatureSpell(updated, feature.name), prompts)
    }

    const addFeature = (feature: Feature) => {
        const updated = gainFeature(character, feature)
        if (activePick?.kind === 'feature') updated.pendingPicks = character.pendingPicks?.slice(1)
        finishFeature(updated, feature, [...pendingFeatureChoices])
    }

    const addDependentFeature = (feature: Feature) => {
        if (!pendingFeatureRoot) return
        const updated = chooseDependentFeature(character, pendingFeatureRoot.name, feature)
        if (!updated) return
        const needsMore = pendingDependentFeatures(updated).some((root) => root.name === pendingFeatureRoot.name)
            && dependentFeatureChoices(updated, pendingFeatureRoot.name).length > 0
        finishFeature(updated, feature, pendingFeatureChoices.slice(needsMore ? 0 : 1))
    }

    const rest = () => {
        const characterCopy = { ...character }
        characterCopy.stats = { ...characterCopy.stats }
        characterCopy.stats.currentHp = totalMaxHp(character)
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
            characterCopy.pendingPicks = []
            characterCopy.level = 0
            characterCopy.pointsLeft = 0
            characterCopy.totalPoints = 0
            if (charClass.canCast && charClass.spellPoints) {
                characterCopy.maxSpellPoints = charClass.spellPoints[characterCopy.level]
                characterCopy.currentSpellPoints = characterCopy.maxSpellPoints ?? 0
            }
            checkedChoiceRoots.current.clear()
            setCharacter(characterCopy)
            setPendingFeatureChoices([])
            setIsPickerOpen(false)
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

    const restoreCharacter = (saved: CharacterType) => {
        let restored = restoreFeatures(saved)
        for (const feature of restored.features) {
            if (feature.grantsSpellChoice) restored = queueFeatureSpell(restored, feature.name)
        }
        setCharacter(restored)
        if (restored.name && restored.pendingPicks !== saved.pendingPicks) saveCharacter(restored)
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
        restoreCharacter(characterCopy)
        setInitialized(true)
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
        if (activePick) {
            setIsPickerOpen(true)
            return
        }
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
            characterCopy.stats.currentHp += totalMaxHp(characterCopy) - totalMaxHp(character)
        }
        getReward(characterCopy)
        if (charClass.canCast && charClass.spellPoints) {
            characterCopy.maxSpellPoints = charClass.spellPoints[characterCopy.level]
            characterCopy.currentSpellPoints += (charClass.spellPoints[characterCopy.level] - charClass.spellPoints[characterCopy.level - 1])
        }
        const points = type === "Fighter" ? 2 : 1
        characterCopy.pointsLeft += points
        characterCopy.totalPoints += points
        characterCopy.pendingPicks = picksForLevel(charClass.name, characterCopy.level)
        updatePicks(characterCopy)
    }

    useEffect(() => {
        initCharacter()
    }, [])

    useEffect(() => {
        if (!characters) return
        for (const charId in characters) {
            if (characters[charId].id === id) {
                restoreCharacter(characters[charId])
            }
        }
    }, [characters])

    useEffect(() => {
        const roots = pendingDependentFeatures(character).filter((root) => {
            const key = `${character.id}:${root.name}`
            if (checkedChoiceRoots.current.has(key)) return false
            checkedChoiceRoots.current.add(key)
            return dependentFeatureChoices(character, root.name).length > 0
        })
        if (roots.length) setPendingFeatureChoices((pending) => [...pending, ...roots
            .filter((root) => !pending.some((prompt) => prompt.featureName === root.name))
            .map((root): FeatureChoicePrompt => ({ featureName: root.name, migration: true }))])
        else if (initialized && !pendingChoice && activePick && !activePick.choices) {
            const updated = rollActivePick(character, charClass.features)
            setCharacter(updated)
            if (updated.name) saveCharacter(updated)
        }
    }, [character, initialized, pendingChoice])

    useEffect(() => {
        if (pendingChoice && (!dependentFeatureChoices(character, pendingChoice.featureName).length
            || (pendingChoice.migration && !pendingDependentFeatures(character).some((root) => root.name === pendingChoice.featureName)))) {
            setPendingFeatureChoices((pending) => pending[0] === pendingChoice ? pending.slice(1) : pending)
        }
    }, [character, pendingChoice])

    const statNames = { physical: 'Physical', fortitude: 'Fortitude', mental: 'Mental' } as const
    const meterPercent = (current: number | undefined, max: number | undefined) =>
        max ? Math.max(0, Math.min(100, ((current ?? 0) / max) * 100)) : 0
    const proficiency = getProficiencyBonus(character.level)
    const maxHp = totalMaxHp(character)

    return (
        <div className="page">
            <aside className="portrait-col">
                <a href="/" className="back-link" aria-label="Back to character selection">
                    <img src={backButtonImage} className="backImage" alt="" />
                </a>
                <img className="charImage" src={charClass.image} alt={`${type} portrait`} />
                <div className="cardText">
                    <label className="charName">
                        <span className="field-label">Name</span>
                        <input type="text" placeholder="Name" onChange={(e) => { changeName(e) }} value={character.name} />
                    </label>
                    <label className="charDescription">
                        <span className="field-label">Description</span>
                        <textarea className="charTextArea" placeholder="Description" onChange={(e) => { changeDescription(e) }} value={character.description}></textarea>
                    </label>
                </div>
            </aside>

            <section className="sheet">
                <header className="sheet-head">
                    <h1 className="level-title">Level {character.level}</h1>
                    <details className="proficiencyInfo">
                        <summary>Proficiency +{proficiency}</summary>
                        <table className="proficiencyTable">
                            <thead>
                                <tr><th>Level</th><th>Bonus</th></tr>
                            </thead>
                            <tbody>
                                {PROFICIENCY_TABLE.map((row) => (
                                    <tr key={row.minLevel} className={proficiency === row.bonus ? 'current' : undefined}>
                                        <td>{row.minLevel}-{row.maxLevel}</td>
                                        <td>+{row.bonus}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                    {pickLabel ? <button type="button" className="pick-button" onClick={levelUp}>{pickLabel}</button> : null}
                </header>

                <nav className="icon-bar" aria-label="Character actions">
                    {canUseSpells ? <ScrollButton src={bookImage} label="Spells" onClick={openSpellBook} /> : null}
                    <ScrollButton glyph="combat" label="Combat" onClick={() => setIsCombatOpen(true)} />
                    <ScrollButton glyph="dice" label="Dice" onClick={() => setIsDiceOpen(true)} />
                    <ScrollButton glyph="features" label="Features" onClick={() => setIsFeaturesListOpen(true)} />
                    <ScrollButton src={restIcon} label="Rest" onClick={rest} />
                    <ScrollButton src={deathIcon} label="Reset" onClick={reset} />
                    <ScrollButton src={inventoryIcon} label="Inventory" onClick={openInventory} />
                    <button onClick={() => saveCharacter()} className="saveButton">Save</button>
                </nav>

                <section className="vitals" aria-label="Vitals">
                    <div className="meter hp">
                        <div className="meter-head">
                            <span className="meter-label"><span className="meter-full">Hit points</span><span className="meter-short" aria-hidden="true">HP</span></span>
                            <span className="meter-value">
                                <input type="number" min={0} max={maxHp} value={character.stats.currentHp} className="hpInput" aria-label="Current HP" onChange={(e) => { changeHp(e) }}></input>
                                <span> / {maxHp}</span>
                            </span>
                        </div>
                        <div className="meter-track"><div className="meter-fill" style={{ width: `${meterPercent(character.stats.currentHp, maxHp)}%` }}></div></div>
                    </div>
                    {charClass.canCast ? <div className="meter sp">
                        <div className="meter-head">
                            <span className="meter-label"><span className="meter-full">Spell points</span><span className="meter-short" aria-hidden="true">SP</span></span>
                            <span className="meter-value">
                                <input type="number" className="hpInput" aria-label="Current spell points" max={character.maxSpellPoints} value={character.currentSpellPoints} onChange={(e) => changeCurrentSpellPoints(e)} ></input>
                                <span> / {character.maxSpellPoints}</span>
                            </span>
                        </div>
                        <div className="meter-track"><div className="meter-fill" style={{ width: `${meterPercent(character.currentSpellPoints, character.maxSpellPoints)}%` }}></div></div>
                    </div> : null}
                </section>

                <section className="stats" aria-label="Ability scores">
                    {(Object.keys(statNames) as (keyof typeof statNames)[]).map((stat) => (
                        <div className="stat-tile" key={stat}>
                            <div className="stat-name">{statNames[stat]}</div>
                            <div className="stat-value">{character.stats[stat]}</div>
                            <div className="statButtons">
                                <button className="statButton" aria-label={`Increase ${statNames[stat]}`} onClick={() => { changeStats(stat, 1) }}>&#8593;</button>
                                <button className="statButton" aria-label={`Decrease ${statNames[stat]}`} onClick={() => { changeStats(stat, -1) }}>&#8595;</button>
                            </div>
                        </div>
                    ))}
                    <div className="points-box">
                        <div className="points-left">Stat points left <strong>{character.pointsLeft}</strong></div>
                        <div className="points-buttons">
                            <button className="addStatButton" onClick={addStatPoint}>Add Stat</button>
                            <button className="addStatButton" onClick={removeStatPoint}>Remove Stat</button>
                        </div>
                    </div>
                </section>

                <div className="resources-slot">
                    <Resources character={character} setCharacter={setCharacter} saveCharacter={saveCharacter} />
                </div>
            </section>

            {canUseSpells ? <SpellBook
                spells={character.spells}
                isOpen={isSpellBookOpen}
                setIsOpen={setIsSpellBookOpen}
                character={character}
                setCharacter={setCharacter}
                saveCharacter={saveCharacter}
            /> : null}

            <Modal title="Combat" open={isCombatOpen} keepMounted onClose={() => setIsCombatOpen(false)} size="wide" className="combat-modal">
                <DerivedStats character={character} canCast={canUseSpells} setCharacter={setCharacter} saveCharacter={saveCharacter} />
            </Modal>
            <DiceRoller open={isDiceOpen} onClose={() => setIsDiceOpen(false)} />

            <InventoryModal
                isOpen={isInventoryOpen}
                setIsOpen={setIsInventoryOpen}
                character={character}
                setCharacter={setCharacter}
                saveCharacter={saveCharacter}
            />

            <FeaturesListModal
                isOpen={isFeaturesListOpen}
                onClose={() => setIsFeaturesListOpen(false)}
                character={character}
                levelUp={levelUp}
                pickLabel={pickLabel}
            />

            <SpellModal
                isOpen={showPick && activePick.kind !== 'feature'}
                setIsOpen={setIsPickerOpen}
                choices={activePick?.kind === 'feature' ? [] : resolveSpellChoices(activePick?.choices)}
                candidates={activePick?.featureName ? featureSpellChoicePool(character, activePick.featureName) : undefined}
                addSpell={addSpell}
                resolveEmpty={() => finishPick(character)}
            />

            <FeatureModal
                isOpen={!!pendingFeatureRoot || (showPick && activePick.kind === 'feature')}
                setIsOpen={pendingFeatureRoot ? (open) => {
                    if (!open && !dependentFeatureChoices(character, pendingFeatureRoot.name).length) {
                        setPendingFeatureChoices((pending) => pending.slice(1))
                    }
                } : setIsPickerOpen}
                choices={pendingFeatureRoot ? dependentFeatureChoices(character, pendingFeatureRoot.name)
                    : activePick?.kind === 'feature' ? resolveChoices(activePick.choices, charClass.features) : []}
                addFeature={pendingFeatureRoot ? addDependentFeature : addFeature}
                choiceRoot={pendingFeatureRoot}
                resolveEmpty={pendingFeatureRoot ? () => setPendingFeatureChoices((pending) => pending.slice(1))
                    : () => finishPick(character)}
                character={character}
            />
        </div>
    )
}
