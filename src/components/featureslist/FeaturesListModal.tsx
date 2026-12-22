import './featureslist.css'
import Modal from '../Modal/Modal'
import { formatDescription } from '@utils/formatDescription'
import type { Character } from '../../types'

interface FeaturesListModalProps {
    isOpen: boolean;
    onClose: () => void;
    character: Character;
    levelUp: () => void;
}

function FeaturesListModal({ isOpen, onClose, character, levelUp }: FeaturesListModalProps) {
    let level = 0
    return (
        <Modal title="Features" open={isOpen} onClose={onClose} size="narrow" className="features-modal">
            <button type="button" className="level-button" onClick={levelUp}>Level up!</button>
            {character.features.length ? (
                <ol className="feature-list">
                    {character.features.map((feature, i) => {
                        const featureLevel = character.features.filter((f) => f.name === feature.name).length
                        const rank = character.features.slice(0, i + 1).filter((f) => f.name === feature.name).length
                        const label = feature.fromFeature ? `(from ${feature.fromFeature})` : `Level ${++level}`
                        return (
                            <li key={i}>
                                <details>
                                    <summary><span className={feature.fromFeature ? "feature-level feature-source" : "feature-level"}>{label}</span><span className="feature-name">{feature.name}{featureLevel > 1 ? ` (rank ${rank})` : ''}</span></summary>
                                    <p>{formatDescription(feature.description, featureLevel)}</p>
                                </details>
                            </li>
                        )
                    })}
                </ol>
            ) : <p className="feature-empty">No features yet. Level up to pick your first.</p>}
        </Modal>
    )
}

export default FeaturesListModal
