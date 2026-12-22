import { useState, useEffect } from "react"
import "./featuremodal.css"
import type { Feature, Character } from "../../types"
import { formatDescription } from "@utils/formatDescription"
import Modal from "../Modal/Modal"
import { dependentFeatureChoices, featureDependencyMet } from "../../utilities/rules"
import { featurePreview, featureUnlocks } from "../../utilities/featurePreview"

interface FeatureModalProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    shouldOpenSpellModal?: boolean;
    setShouldOpenSpellModal?: (open: boolean) => void;
    spellModalOpen?: boolean;
    setSpellModalOpen?: (open: boolean) => void;
    addFeature: (feature: Feature) => void;
    classFeatures: Feature[];
    playerLevel: number;
    character: Character;
    choiceRoot?: Feature;
}

function ClassModal({ isOpen, setIsOpen, shouldOpenSpellModal, setShouldOpenSpellModal, spellModalOpen, setSpellModalOpen, addFeature, classFeatures, playerLevel, character, choiceRoot }: FeatureModalProps) {

    const tier1Features = classFeatures.filter(x => x.tier <= 1)
    const tier2Features = classFeatures.filter(x => x.tier <= 2)
    const tier3Features = classFeatures.filter(x => x.tier <= 3)
    const [featureChoices, setFeatureChoices] = useState<Feature[]>([])
    const choices = choiceRoot ? dependentFeatureChoices(character, choiceRoot.name) : featureChoices

    useEffect(() => {
        if (!choiceRoot) getRandomChoices()
    }, [isOpen, choiceRoot])

    const closeModal = () => {
        if (choiceRoot) {
            if (!choices.length) setIsOpen(false)
            return
        }
        setIsOpen(!isOpen)
        if (shouldOpenSpellModal && setSpellModalOpen) {
            setSpellModalOpen(!spellModalOpen)
            if (setShouldOpenSpellModal) {
                setShouldOpenSpellModal(!shouldOpenSpellModal)
                return
            }
        }
        if (setShouldOpenSpellModal) {
            setShouldOpenSpellModal(!shouldOpenSpellModal)
        }
    }

    const getRandomChoices = () => {
        let availableFeatures: Feature[];
        const choices: Feature[] = [];
        const target = 4;

        if (playerLevel >= 12) {
            availableFeatures = tier3Features;
        } else if (playerLevel >= 6) {
            availableFeatures = tier2Features;
        } else {
            availableFeatures = tier1Features;
        }

        const asi = classFeatures.find((e) => e.name === "Ability Score Improvement");
        if (asi) {
            const asiOwned = character.features.filter((f) => f.name === asi.name).length;
            const underCap = typeof asi.maxStacks !== "number" || asiOwned < asi.maxStacks;
            if (underCap) choices.push(asi);
        }

        const getParentName = (feature: Feature): string | null => {
            const dep = feature.dependency;
            return dep && dep.trim() !== "" ? dep : null;
        };

        const getRoot = (feature: Feature): Feature => {
            const visited = new Set<string>();
            let current = feature;
            while (true) {
                if (visited.has(current.name)) return current;
                visited.add(current.name);
                const parentName = getParentName(current);
                if (!parentName) return current;
                const parent = classFeatures.find((f) => f.name === parentName);
                if (!parent) return current;
                current = parent;
            }
        };

        let maxAttempts = 0;
        while (choices.length < target && maxAttempts < 100) {
            maxAttempts++;

            if (!availableFeatures || availableFeatures.length === 0) {
                alert("[BUG] NO AVAILABLE FEATURES FOR SELECTION");
                throw new Error("No available features for selection.");
            }

            const validCandidates = availableFeatures.filter((feat) => {
                if (feat.name === "Ability Score Improvement") return false;
                const ownedCount = character.features.filter((f) => f.name === feat.name).length;
                const chosenCount = choices.filter((c) => c.name === feat.name).length;
                if (chosenCount > 0) return false;
                const totalCount = ownedCount + chosenCount;
                if (!feat.stackable && totalCount > 0) return false;
                if (feat.stackable && typeof feat.maxStacks === "number" && totalCount >= feat.maxStacks) return false;
                if (!featureDependencyMet(character, feat)) return false;
                const conflicts = feat.conflicts.filter((c): c is string => !!c);
                if ([...character.features, ...choices].some((f) => conflicts.includes(f.name))) return false;
                return true;
            });

            if (validCandidates.length === 0) break;

            const groups: Record<string, Feature[]> = {};
            for (const feat of validCandidates) {
                const rootName = getRoot(feat).name;
                if (!groups[rootName]) groups[rootName] = [];
                groups[rootName].push(feat);
            }

            const groupKeys = Object.keys(groups);
            const pickedGroupKey = groupKeys[Math.floor(Math.random() * groupKeys.length)];

            const pickedGroup = groups[pickedGroupKey];
            const randoFeature = pickedGroup[Math.floor(Math.random() * pickedGroup.length)];

            choices.push(randoFeature);
        }

        setFeatureChoices(choices);
    };

    const handleClick = (feature: Feature) => {
        addFeature(feature)
        if (!choiceRoot) closeModal()
    }

    return isOpen ? (
        <Modal title={choiceRoot ? `Choose your ${choiceRoot.name}` : "Choose a feature"}
            onClose={choiceRoot ? closeModal : () => setIsOpen(false)} className="choice-modal" dismissible={!choiceRoot || !choices.length}>
            <div className="choice-grid">
                {choices.map((feature, i) => {
                    const ownedCount = character.features.filter((f) => f.name === feature.name).length;
                    const previewLevel = ownedCount + 1;
                    const isUpgrade = feature.stackable && ownedCount > 0;
                    const preview = featurePreview(feature, ownedCount);
                    const unlocks = featureUnlocks(feature, character.type);
                    return (
                        <div className="choice-modal-content" key={i}>
                            <div className="choice-name">{feature.name}</div>
                            {isUpgrade ? <div className="choice-upgrade-row">
                                <div className="choice-upgrade">Upgrade: rank {ownedCount} → {previewLevel}</div>
                                {preview.upgrade ? <span className="choice-upgrade-delta">{preview.upgrade}</span> : null}
                            </div> : null}
                            <div className="choice-details">
                                <div className="choice-desc">
                                    {formatDescription(feature.description, previewLevel)}
                                    {isUpgrade ? <div className="choice-current">Currently: {formatDescription(feature.description, ownedCount)}</div> : null}
                                </div>
                                {preview.eachRank ? <p className="choice-per-rank">{preview.eachRank}</p> : null}
                                {preview.progression.length ? <p className="choice-progression">
                                    {preview.progression.map(({ rank, value }, index) => <span key={rank}>
                                        {index > 0 ? ' · ' : ''}
                                        <span className={`choice-rank${rank === ownedCount ? ' choice-rank-current' : ''}${rank === previewLevel ? ' choice-rank-picked' : ''}`}
                                            aria-current={rank === ownedCount ? 'step' : undefined}
                                            title={rank === ownedCount ? 'Current rank' : rank === previewLevel ? 'Rank being picked' : undefined}>
                                            Rank {rank}: {value}
                                        </span>
                                    </span>)}
                                </p> : null}
                                {unlocks.summary ? unlocks.names.length > 3 ? <details className="choice-unlocks">
                                    <summary title={unlocks.names.join(', ')}>{unlocks.summary}</summary>
                                    <div>{unlocks.names.join(', ')}</div>
                                </details> : <div className="choice-unlocks">{unlocks.summary}</div> : null}
                            </div>
                            <div className="choice-tier">Tier {feature.tier}</div>
                            <button className="choice-btn" onClick={() => { handleClick(feature) }}>{isUpgrade ? "Upgrade" : "Choose"}</button>
                        </div>
                    )
                })}
            </div>
        </Modal>
    ) : null
}

export default ClassModal
