import Class from '@components/class/Class'
import classes from '@utils/classes'
import './Home.css'
import '/src/globals.css'
import charSelectorIcon from "@assets/char_selector_icon.png"
import CharSelectorModal from "@components/CharacterSelectorModal/CharacterSelectorModal"
import { useState } from 'react'
import type { Character, CharactersMap } from '../../types'

interface HomeProps {
    characters: CharactersMap;
    setCharacters: (chars: CharactersMap) => void;
    setCharacter: (char: Character) => void;
    character: Character;
}

function Home({ characters, setCharacters, setCharacter, character }: HomeProps) {

    const [isCharSelectorModalOpen, setIsCharSelectorModalOpen] = useState(false)

    return (
        <div className="home">
            <CharSelectorModal
                isOpen={isCharSelectorModalOpen}
                setIsOpen={setIsCharSelectorModalOpen}
                characters={characters}
                setCharacters={setCharacters}
                setCharacter={setCharacter}
            />
            <header className="home-head">
                <button type="button" className="charSelectorButton" aria-label="Saved characters" title="Saved characters"
                    onClick={() => { setIsCharSelectorModalOpen(!isCharSelectorModalOpen) }}>
                    <img src={charSelectorIcon} className='charSelectorIcon' alt="" />
                </button>
                <h1 className="home-title">Choose Your Character!</h1>
            </header>
            <div id="classes">
                {classes.map((classObj, i) => {
                    return (
                        <Class
                            image={classObj.image}
                            name={classObj.name}
                            description={classObj.description}
                            key={i}
                            character={character}
                        />)
                })}
            </div>
        </div>
    )
}

export default Home
