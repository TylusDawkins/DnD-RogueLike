import "./featuremodal.css"
import type { Feature, Character } from "../../types"
import { formatDescription } from "@utils/formatDescription"
import Modal from "../Modal/Modal"
import { featurePreview, featureUnlocks } from "../../utilities/featurePreview"

interface FeatureModalProps {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    choices: Feature[];
    resolveEmpty: () => void;
    addFeature: (feature: Feature) => void;
    character: Character;
    choiceRoot?: Feature;
}

function ClassModal({ isOpen, setIsOpen, addFeature, choices, resolveEmpty, character, choiceRoot }: FeatureModalProps) {
    return isOpen ? (
        <Modal title={choiceRoot ? `Choose your ${choiceRoot.name}` : "Choose a feature"}
            onClose={() => setIsOpen(false)} className="choice-modal" dismissible={!choiceRoot || !choices.length}>
            {!choices.length ? <div className="choice-empty">No eligible features remain. <button type="button" onClick={resolveEmpty}>Close</button></div> : null}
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
                            <button className="choice-btn" onClick={() => { addFeature(feature) }}>{isUpgrade ? "Upgrade" : "Choose"}</button>
                        </div>
                    )
                })}
            </div>
        </Modal>
    ) : null
}

export default ClassModal
