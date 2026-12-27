import type { Character, Feature, LevelPick, Spell } from '../types'
import { featureDependencyMet, featureSpellChoicePool } from './rules'
import spells from './spells_updated.json'

const allSpells = spells as Spell[]

export function picksForLevel(type: string, newLevel: number): LevelPick[] {
    const picks: LevelPick[] = []
    const odd = newLevel % 2 === 1
    if (type !== 'Mage' || odd) picks.push({ kind: 'feature' })
    const spellCount = type === 'Mage' ? (newLevel === 1 ? 3 : 1) : type === 'Hybrid' && odd ? 1 : 0
    for (let i = 0; i < spellCount; i++) picks.push({ kind: 'spell' })
    return picks
}

export function rollFeatureChoices(character: Character, classFeatures: Feature[]): Feature[] {
    const tier = character.level >= 12 ? 3 : character.level >= 6 ? 2 : 1;
    const availableFeatures = classFeatures.filter((feature) => feature.tier <= tier);
    const choices: Feature[] = [];
    const target = 4;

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
        while (!visited.has(current.name)) {
            visited.add(current.name);
            const parentName = getParentName(current);
            if (!parentName) return current;
            const parent = classFeatures.find((f) => f.name === parentName);
            if (!parent) return current;
            current = parent;
        }
        return current;
    };

    let maxAttempts = 0;
    while (choices.length < target && maxAttempts < 100) {
        maxAttempts++;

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

    return choices;
}

export function rollSpellChoices(character: Character, source: string | Spell[] = character.type): Spell[] {
    const level = character.level
    const availableSpells = Array.isArray(source) ? source : allSpells.filter((spell) => {
        if (source !== 'Hybrid') return spell.level <= Math.round(level / 2)
        if (level < 5) return spell.level === 1
        return spell.level <= (level < 9 ? 2 : level < 13 ? 3 : level < 17 ? 4 : 5)
    })
    const known = new Set(character.spells.map((spell) => spell.name))
    const candidates = new Map<string, Spell>()
    for (const spell of availableSpells) {
        if (spell.name !== 'Eldritch Blast' && !known.has(spell.name)) candidates.set(spell.name, spell)
    }
    const pool = [...candidates.values()]
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    return pool.slice(0, 6)
}

export function rollActivePick(character: Character, classFeatures: Feature[]): Character {
    const [pick, ...remaining] = character.pendingPicks ?? []
    if (!pick || pick.choices) return character
    const options = pick.kind === 'feature' ? rollFeatureChoices(character, classFeatures)
        : rollSpellChoices(character, pick.featureName ? featureSpellChoicePool(character, pick.featureName) : character.type)
    return { ...character, pendingPicks: [{ ...pick, choices: options.map((option) => option.name) }, ...remaining] }
}

export function resolveChoices<T extends Feature | Spell>(names: string[] = [], definitions: T[]): T[] {
    return names.map((name) => definitions.find((entry) => entry.name === name)).filter((entry): entry is T => !!entry)
}

export function resolveSpellChoices(names?: string[]): Spell[] {
    return resolveChoices(names, allSpells)
}
