const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { act, create } = require('react-test-renderer')

const cache = new Map()
function load(filename) {
    if (filename.endsWith('.css')) return {}
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }
    cache.set(filename, module)
    const source = fs.readFileSync(filename, 'utf8')
    if (filename.endsWith('.json')) module.exports = JSON.parse(source)
    else {
        const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2021 } }).outputText
        const localRequire = (name) => {
            if (/\.(png|css)$/.test(name)) return name.endsWith('.css') ? {} : name
            if (!name.startsWith('.') && !name.startsWith('@utils/') && !name.startsWith('@components/')) return require(name)
            const base = name.startsWith('@utils/') ? path.resolve(__dirname, '../../utilities', name.slice(7))
                : name.startsWith('@components/') ? path.resolve(__dirname, '..', name.slice(12))
                : path.resolve(path.dirname(filename), name)
            const target = [base, `${base}.ts`, `${base}.tsx`].find((file) => fs.existsSync(file))
            return load(target)
        }
        new Function('module', 'exports', 'require', code)(module, module.exports, localRequire)
    }
    return module.exports
}

const { rollFeatureChoices } = load(path.resolve(__dirname, '../../utilities/levelPicks.ts'))
const { featurePreview, featureUnlocks } = load(path.resolve(__dirname, '../../utilities/featurePreview.ts'))
const features = load(path.resolve(__dirname, '../../utilities/features.ts')).default
const FeatureModal = load(path.resolve(__dirname, 'FeatureModal.tsx')).default
const FeaturesListModal = load(path.resolve(__dirname, '../featureslist/FeaturesListModal.tsx')).default
const feature = (name) => features.find((candidate) => candidate.name === name)

function textContent(node) {
    if (node == null) return ''
    if (typeof node === 'string') return node
    return (Array.isArray(node) ? node : node.children ?? []).map(textContent).join('')
}

function character(names = [], type = 'Fighter') {
    return {
        id: 'test', name: 'Tester', description: '', type, level: 5,
        stats: { physical: 14, fortitude: 12, mental: 14, maxHp: 30, currentHp: 30, speed: 30 },
        inventory: [], equipped: {}, features: names.map((name) => ({ name })),
        spells: [], spellSlotsUsed: {}, currentSpellPoints: 30, pointsLeft: 0, totalPoints: 0,
    }
}

test('Sneak Attack previews 1d6 through 4d6 and the upgrade from two ranks', () => {
    const preview = featurePreview(feature('Sneak Attack'), 2)
    expect(preview.eachRank).toBe('Each rank: +1d6 extra damage')
    expect(preview.progression).toEqual([1, 2, 3, 4].map((rank) => ({ rank, value: `${rank}d6` })))
    expect(preview.upgrade).toBe('2d6 → 3d6')
})

test.each(['Extra Attack Accuracy', 'numeric modifier'])('%s previews a bonus per rank', (name) => {
    const definition = name === 'numeric modifier' ? { ...feature('Extra Attack Accuracy'), modifiers: [{ stat: 'attack', amount: 1 }] } : feature(name)
    const preview = featurePreview(definition)
    expect(preview.eachRank).toBe('Each rank: +1 to attack rolls')
    expect(preview.progression.map(({ value }) => value)).toEqual(['+1', '+2', '+3', '+4'])
})

test('rank caps omit ranks past the cap and omit progression at maxStacks one', () => {
    expect(featurePreview(feature('Extra Spell Damage')).progression.map(({ rank }) => rank)).toEqual([1, 2, 3])
    const capped = { ...feature('Sneak Attack'), maxStacks: 1 }
    expect(featurePreview(capped).progression).toEqual([])
    expect(featurePreview(capped, 1).upgrade).toBeUndefined()
    expect(featurePreview({ ...capped, maxStacks: 3 }, 3).upgrade).toBeUndefined()
})

test('later upgrades include both owned and offered ranks without exceeding the cap', () => {
    const preview = featurePreview({ ...feature('Sneak Attack'), maxStacks: 6 }, 5)
    expect(preview.progression.map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5, 6])
    expect(preview.upgrade).toBe('5d6 → 6d6')
})

test('attack counts, weapon dice, and per-level pools describe the rank benefit', () => {
    expect(featurePreview(feature('Extra Attack')).eachRank).toBe('Each rank: +1 attack per Attack action')
    expect(featurePreview(feature('Extra Attack')).progression.map(({ value }) => value)).toEqual(['2 attacks', '3 attacks', '4 attacks', '5 attacks'])
    expect(featurePreview(feature('Brutal Critical')).eachRank).toBe('Each rank: +1 weapon die extra damage on critical hits')
    expect(featurePreview(feature('Extra Attack Damage')).progression[0].value).toBe('1 weapon die')
    expect(featurePreview(feature('Rage')).eachRank).toBe('Each rank: +1 use per long rest')
    expect(featurePreview(feature('Ki')).progression[1].value).toBe('2 × character level points')
    expect(featurePreview(feature('Lay on Hands')).eachRank).toBe('Each rank: +5 × character level HP per long rest')
})

test('attack options with stack dice derive their damage independently of the description', () => {
    const definition = { ...feature('Sneak Attack'), description: 'Deal extra damage.', rider: undefined,
        attackOption: { timing: 'onHit', label: 'Strike', dice: { dice: 'stacks', die: 8, damageType: 'force' }, cost: { resource: 'Ki', amount: 1 } } }
    expect(featurePreview(definition, 2).eachRank).toBe('Each rank: +1d8 extra force damage')
    expect(featurePreview(definition, 2).upgrade).toBe('2d8 → 3d8')
})

test('description fallback keeps only the scaling phrase and respects its cap', () => {
    const preview = featurePreview(feature('Eldritch Connection'))
    expect(preview.eachRank).toBe('Each rank: Each cast fires 1 beams, one per stack of this feature.')
    expect(preview.progression[3].value).toBe('Each cast fires 4 beams, one per stack of this feature.')
    expect(featurePreview(feature('Multitasking')).progression).toHaveLength(3)
    expect(featurePreview(feature('Ability Score Improvement')).progression).toEqual([])
    expect(featurePreview(feature('Improved Bardic Inspiration')).eachRank).toBe('Each rank: raises your Bardic Inspiration die one size: d6, d8, d10, d12.')
})

test('Fighting Style lists all its styles and truncates its visible summary', () => {
    const unlocks = featureUnlocks(feature('Fighting Style'), 'Hybrid')
    expect(unlocks.names).toEqual(features.filter((candidate) => candidate.dependency === 'Fighting Style' && candidate.classes.includes('Hybrid')).map((candidate) => candidate.name))
    expect(unlocks.names).toEqual(expect.arrayContaining(['Archery', 'Defense', 'Dueling']))
    expect(unlocks.summary).toBe(`Unlocks: ${unlocks.names.slice(0, 3).join(', ')} and ${unlocks.names.length - 3} more`)
})

test('unlocks include dependencyAnyOf and exclude other classes and duplicates', () => {
    const root = feature('Fighting Style')
    const dependent = { ...root, name: 'Shared style', dependency: null, dependencyAnyOf: [root.name], classes: ['Hybrid'] }
    const otherClass = { ...dependent, name: 'Mage style', classes: ['Mage'] }
    expect(featureUnlocks(root, 'Hybrid', [dependent, dependent, otherClass])).toEqual({ names: ['Shared style'], summary: 'Unlocks: Shared style' })
    expect(featureUnlocks(feature('Danger Sense'), 'Hybrid')).toEqual({ names: [], summary: undefined })
})

test('offer cards show the upgrade delta and distinguish current and offered ranks', () => {
    let renderer
    try {
        const current = character(['Sneak Attack', 'Sneak Attack'])
        act(() => { renderer = create(React.createElement(FeatureModal, { isOpen: true, setIsOpen: () => {}, addFeature: () => {},
            choices: rollFeatureChoices(current, [feature('Sneak Attack')]), character: current })) })
        expect(textContent(renderer.root.findByProps({ className: 'choice-upgrade' }))).toBe('Upgrade: rank 2 → 3')
        expect(textContent(renderer.root.findByProps({ className: 'choice-upgrade-delta' }))).toBe('2d6 → 3d6')
        expect(textContent(renderer.root.findByProps({ className: 'choice-per-rank' }))).toBe('Each rank: +1d6 extra damage')
        expect(textContent(renderer.root.findByProps({ className: 'choice-progression' }))).toBe('Rank 1: 1d6 · Rank 2: 2d6 · Rank 3: 3d6 · Rank 4: 4d6')
        expect(textContent(renderer.root.findByProps({ className: 'choice-rank choice-rank-current' }))).toBe('Rank 2: 2d6')
        expect(renderer.root.findByProps({ className: 'choice-rank choice-rank-current' }).props['aria-current']).toBe('step')
        expect(textContent(renderer.root.findByProps({ className: 'choice-rank choice-rank-picked' }))).toBe('Rank 3: 3d6')
        expect(renderer.root.findAllByProps({ className: 'choice-unlocks' })).toHaveLength(0)
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})

test('new offers show unlock details with the complete list', () => {
    let renderer
    try {
        const current = character([], 'Hybrid')
        act(() => { renderer = create(React.createElement(FeatureModal, { isOpen: true, setIsOpen: () => {}, addFeature: () => {},
            choices: rollFeatureChoices(current, [feature('Fighting Style')]), character: current })) })
        const details = renderer.root.findByProps({ className: 'choice-unlocks' })
        const unlocks = featureUnlocks(feature('Fighting Style'), 'Hybrid')
        expect(details.type).toBe('details')
        expect(textContent(details.findByType('summary'))).toBe(unlocks.summary)
        expect(details.findByType('summary').props.title).toBe(unlocks.names.join(', '))
        expect(textContent(details.findByType('div'))).toBe(unlocks.names.join(', '))
        expect(renderer.root.findAllByProps({ className: 'choice-upgrade' })).toHaveLength(0)
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})

test('owned feature entries show per-rank summaries from current feature data', () => {
    let renderer
    try {
        act(() => { renderer = create(React.createElement(FeaturesListModal, { isOpen: true, onClose: () => {}, levelUp: () => {}, character: character(['Sneak Attack']) })) })
        expect(textContent(renderer.root.findByProps({ className: 'feature-per-rank' }))).toBe('Each rank: +1d6 extra damage')
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})
