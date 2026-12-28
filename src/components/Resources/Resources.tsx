import './resources.css'
import { useState } from 'react'
import type { Character, Feature } from '../../types'
import allFeatures from '../../utilities/features'
import { featureDependencyMet, featureDie, featurePools, featureReminders, featureStacks, itemReminders, recoverItemSpellPoints, rollDie, rollFeatureTable, type ActionResult } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'

interface ResourcesProps {
    character: Character;
    setCharacter: (char: Character) => void;
    saveCharacter: (toSave?: Character) => void;
}

function Resources({ character, setCharacter, saveCharacter }: ResourcesProps) {
    const pools = featurePools(character)
    const tables = allFeatures.filter((feature) => feature.table && character.features.some((owned) => owned.name === feature.name))
    const toggles = allFeatures.filter((feature) => feature.toggle && featureStacks(character, feature.name))
    const uses = allFeatures.filter((feature) => feature.useOption && featureStacks(character, feature.name) && featureDependencyMet(character, feature))
    const triggers: NonNullable<Feature['reminder']>['trigger'][] = ['hurt', 'save', 'turn', 'rest', 'check', 'initiative']
    const itemTriggers: typeof triggers = ['attack', 'hit', 'crit', 'cast', ...triggers]
    const reminders = itemTriggers.map((trigger) => ({ trigger, texts: [
        ...triggers.includes(trigger) ? featureReminders(character, [trigger]) : [], ...itemReminders(character, [trigger]),
    ] }))
        .filter((group) => group.texts.length)
    const dice = (['Bardic Inspiration', 'Martial Arts', 'Martial Adept'] as const)
        .filter((name) => featureStacks(character, name) || (name === 'Martial Adept' && featureStacks(character, 'Superior Technique')))
    const [results, setResults] = useState<Record<string, ActionResult>>({})

    if (!pools.length && !tables.length && !dice.length && !toggles.length && !uses.length && !reminders.length) return null

    const savePools = (poolsUsed: Record<string, number>) => {
        const characterCopy = { ...character, poolsUsed }
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeUsed = (resource: string, used: number, max: number) => {
        savePools({ ...character.poolsUsed, [resource]: Math.max(0, Math.min(max, used)) })
    }

    const recover = (resource: string) => {
        const characterCopy = recoverItemSpellPoints(character, resource)
        if (!characterCopy) return
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const shortRest = () => {
        const poolsUsed = { ...character.poolsUsed }
        for (const pool of pools) {
            if (pool.recharge === 'short') poolsUsed[pool.resource] = 0
            if (pool.resource === 'Power Surge' && pool.remaining === 0) poolsUsed[pool.resource] = pool.max - 1
        }
        const characterCopy = { ...character, poolsUsed, activeToggles: [] }
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeToggle = (feature: Feature) => {
        const active = character.activeToggles ?? []
        const wasActive = active.includes(feature.name)
        const pool = pools.find((pool) => pool.resource === feature.name)
        const spellPointCost = !wasActive && pool && pool.remaining <= 0 ? feature.toggle?.spellPointCost : undefined
        if (!wasActive && pool && pool.remaining <= 0 && (!spellPointCost || (character.currentSpellPoints ?? 0) < spellPointCost)) return
        const characterCopy = {
            ...character,
            activeToggles: wasActive ? active.filter((name) => name !== feature.name) : [...active, feature.name],
            poolsUsed: !wasActive && pool && !spellPointCost ? { ...character.poolsUsed, [pool.resource]: pool.used + 1 } : character.poolsUsed,
            currentSpellPoints: (character.currentSpellPoints ?? 0) - (spellPointCost ?? 0),
        }
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const performFeature = (feature: Feature) => {
        const option = feature.useOption!
        const pool = pools.find((pool) => pool.resource === option.cost.resource)
        if (!pool || pool.remaining < option.cost.amount) return
        savePools({ ...character.poolsUsed, [pool.resource]: pool.used + option.cost.amount })
        const die = featureDie(character, 'Martial Adept')
        setResults({ ...results, [feature.name]: { title: feature.name, damage: [],
            reminders: [`Superiority die: ${rollDie(die)} (1d${die}).`, option.reminder] } })
    }

    return (
        <div className="resources">
            <h2>Resources</h2>
            {toggles.map((feature) => {
                const active = character.activeToggles?.includes(feature.name) ?? false
                const pool = pools.find((pool) => pool.resource === feature.name)
                const label = feature.toggle!.label
                const spellPointCost = pool && pool.remaining <= 0 ? feature.toggle!.spellPointCost : undefined
                const affordable = !pool || pool.remaining > 0
                    || (!!spellPointCost && (character.currentSpellPoints ?? 0) >= spellPointCost)
                return (
                    <div className={`resource-toggle${active ? ' resource-active' : ''}`} key={feature.name}>
                        <div className="resource-summary">
                            <span>{label}{active ? ' (active)' : ''}</span>
                            {pool ? <strong>{pool.remaining}/{pool.max} {pool.unit}</strong> : null}
                        </div>
                        {pool ? <div className="resource-recharge">Recharges on a {pool.recharge} rest</div> : null}
                        <div className="resource-actions">
                            <button type="button" aria-label={`Use ${label}`} disabled={active || !affordable}
                                onClick={() => changeToggle(feature)}>Use{spellPointCost ? ` (${spellPointCost} spell points)` : ''}</button>
                            <button type="button" aria-label={`Turn off ${label}`} disabled={!active}
                                onClick={() => changeToggle(feature)}>Off</button>
                            {pool ? <button type="button" aria-label={`Regain one ${label} use`} disabled={pool.remaining >= pool.max}
                                onClick={() => changeUsed(pool.resource, pool.used - 1, pool.max)}>+1</button> : null}
                        </div>
                        {feature.toggle!.note ? <p className="resource-recharge">{feature.toggle!.note}</p> : null}
                    </div>
                )
            })}
            {dice.map((name) => (
                <div className="resource-summary" key={name}>
                    <span>{name === 'Martial Adept' ? 'Superiority die' : name}</span>
                    <strong>d{featureDie(character, name)}</strong>
                </div>
            ))}
            {pools.filter((pool) => !toggles.some((feature) => feature.name === pool.resource)).map((pool) => (
                <div className="resource-pool" key={pool.resource}>
                    <div className="resource-summary">
                        <span>{pool.label ?? pool.resource}</span>
                        <strong>{pool.counter ? `${pool.used} ${pool.unit} since last long rest`
                            : pool.max === Infinity ? `Unlimited ${pool.unit}` : `${pool.remaining}/${pool.max} ${pool.unit}`}</strong>
                    </div>
                    <div className="resource-recharge">{pool.resource === 'Power Surge'
                        ? 'Long rest: reset to 1; short rest: regain 1 if empty'
                        : `Recharges on a ${pool.recharge} rest`}</div>
                    <div className="resource-actions">
                        <button type="button" disabled={(!pool.counter && pool.remaining <= 0)
                            || (!!pool.recoverSpellPoints && (character.currentSpellPoints ?? 0) >= (character.maxSpellPoints ?? 0))}
                            onClick={() => pool.recoverSpellPoints ? recover(pool.resource)
                                : changeUsed(pool.resource, pool.used + 1, pool.counter ? Infinity : pool.max)}>{pool.recoverSpellPoints ? 'Recover' : 'Use'}</button>
                        <button type="button" disabled={pool.counter ? pool.used <= 0 : pool.remaining >= pool.max}
                            onClick={() => changeUsed(pool.resource, pool.used - 1, pool.counter ? Infinity : pool.max)}>{pool.counter ? 'Undo use' : '+1'}</button>
                    </div>
                </div>
            ))}
            {toggles.length || pools.some((pool) => pool.recharge === 'short' || pool.resource === 'Power Surge') ? (
                <button type="button" className="short-rest-button" onClick={shortRest}>Short rest</button>
            ) : null}
            {uses.map((feature) => {
                const option = feature.useOption!
                const pool = pools.find((pool) => pool.resource === option.cost.resource)
                return (
                    <div className="resource-table" key={feature.name}>
                        <div className="resource-summary">
                            <span>{feature.name}{option.timing === 'reaction' ? ' (Reaction)' : option.timing === 'bonusAction' ? ' (Bonus action)' : ''}</span>
                            <button type="button" aria-label={`Use ${feature.name}`} disabled={!pool || pool.remaining < option.cost.amount}
                                onClick={() => performFeature(feature)}>Use</button>
                        </div>
                        <p className="resource-recharge">{option.reminder}</p>
                        {results[feature.name] ? (
                            <RollResult result={results[feature.name]} onClose={() => setResults(Object.fromEntries(
                                Object.entries(results).filter(([name]) => name !== feature.name),
                            ))} />
                        ) : null}
                    </div>
                )
            })}
            {tables.map((feature) => (
                <div className="resource-table" key={feature.name}>
                    <div className="resource-summary">
                        <span>{feature.name}</span>
                        <button type="button" onClick={() => setResults({ ...results, [feature.name]: rollFeatureTable(feature, character) })}>Roll</button>
                    </div>
                    {results[feature.name] ? (
                        <RollResult result={results[feature.name]} onClose={() => setResults(Object.fromEntries(
                            Object.entries(results).filter(([name]) => name !== feature.name),
                        ))} />
                    ) : null}
                </div>
            ))}
            {reminders.length ? (
                <div className="resource-reminders">
                    <h3>Reminders</h3>
                    {reminders.map(({ trigger, texts }) => (
                        <details key={trigger}>
                            <summary>{trigger[0].toUpperCase() + trigger.slice(1)}</summary>
                            <ul>{texts.map((text, i) => <li key={i}>{text}</li>)}</ul>
                        </details>
                    ))}
                </div>
            ) : null}
        </div>
    )
}

export default Resources
