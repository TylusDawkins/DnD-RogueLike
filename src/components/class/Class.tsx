import './class.css'
import { useNavigate } from 'react-router-dom'
import type { Character } from '../../types'

interface ClassProps {
    image: string;
    description: string;
    name: string;
    character: Character;
}

function Class({ image, description, name, character }: ClassProps) {
    const navigate = useNavigate();

    return (
        <div className="card" role="link" tabIndex={0}
            onClick={() => { navigate(`character/${name}/${character.id}`) }}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`character/${name}/${character.id}`) } }}>
            <div className="card-name">{name}</div>
            <img src={image} className="card-image" alt={name + " portrait"} />
            <div className="card-description">
                <p>{description}</p>
            </div>
        </div>
    )
}

export default Class
