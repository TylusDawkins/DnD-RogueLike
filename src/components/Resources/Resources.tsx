import './resources.css'
import { useState } from 'react'
import type { Character } from '../../types'
import allFeatures from '../../utilities/features'
import { featureDie, featurePools, featureStacks, rollFeatureTable, type ActionResult } from '../../utilities/rules'
import RollResult from '../RollResult/RollResult'

interface ResourcesProps {
    character: Character;
    setCharacter: (char: Character) => void;
    saveCharacter: (toSave?: Character) => void;
}

function Resources({ character, setCharacter, saveCharacter }: ResourcesProps) {
    const pools = featurePools(character)
    const tables = allFeatures.filter((feature) => feature.table && character.features.some((owned) => owned.name === feature.name))
    const dice = (['Bardic Inspiration', 'Martial Arts', 'Martial Adept'] as const)
        .filter((name) => featureStacks(character, name))
    const [results, setResults] = useState<Record<string, ActionResult>>({})

    if (!pools.length && !tables.length && !dice.length) return null

    const savePools = (poolsUsed: Record<string, number>) => {
        const characterCopy = { ...character, poolsUsed }
        setCharacter(characterCopy)
        saveCharacter(characterCopy)
    }

    const changeUsed = (resource: string, used: number, max: number) => {
        savePools({ ...character.poolsUsed, [resource]: Math.max(0, Math.min(max, used)) })
    }

    const shortRest = () => {
        const poolsUsed = { ...character.poolsUsed }
        for (const pool of pools) {
            if (pool.recharge === 'short') poolsUsed[pool.resource] = 0
        }
        savePools(poolsUsed)
    }

    return (
        <div className="resources">
            <h2>Resources</h2>
            {dice.map((name) => (
                <div className="resource-summary" key={name}>
                    <span>{name === 'Martial Adept' ? 'Superiority die' : name}</span>
                    <strong>d{featureDie(character, name)}</strong>
                </div>
            ))}
            {pools.map((pool) => (
                <div className="resource-pool" key={pool.resource}>
                    <div className="resource-summary">
                        <span>{pool.resource}</span>
                        <strong>{pool.remaining}/{pool.max} {pool.unit}</strong>
                    </div>
                    <div className="resource-recharge">Recharges on a {pool.recharge} rest</div>
                    <div className="resource-actions">
                        <button type="button" disabled={pool.remaining <= 0}
                            onClick={() => changeUsed(pool.resource, pool.used + 1, pool.max)}>Use</button>
                        <button type="button" disabled={pool.remaining >= pool.max}
                            onClick={() => changeUsed(pool.resource, pool.used - 1, pool.max)}>+1</button>
                    </div>
                </div>
            ))}
            {pools.some((pool) => pool.recharge === 'short') ? (
                <button type="button" className="short-rest-button" onClick={shortRest}>Short rest</button>
            ) : null}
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
        </div>
    )
}

export default Resources
