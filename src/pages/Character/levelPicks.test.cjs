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
                : name.startsWith('@components/') ? path.resolve(__dirname, '../../components', name.slice(12))
                : path.resolve(path.dirname(filename), name)
            const target = [base, `${base}.ts`, `${base}.tsx`].find((file) => fs.existsSync(file))
            return load(target)
        }
        new Function('module', 'exports', 'require', code)(module, module.exports, localRequire)
    }
    return module.exports
}

const { MemoryRouter, Routes, Route } = require('react-router-dom')
const { picksForLevel, rollFeatureChoices } = load(path.resolve(__dirname, '../../utilities/levelPicks.ts'))
const CharacterPage = load(path.resolve(__dirname, 'Character.tsx')).default
const FeatureModal = load(path.resolve(__dirname, '../../components/featuremodal/FeatureModal.tsx')).default
const SpellModal = load(path.resolve(__dirname, '../../components/spellmodal/SpellModal.tsx')).default
const catalog = load(path.resolve(__dirname, '../../utilities/spells_updated.json'))

function character(overrides = {}) {
    return {
        id: 'test', name: 'Tester', description: '', type: 'Hybrid', level: 0,
        stats: { physical: 14, fortitude: 12, mental: 14, maxHp: 16, currentHp: 16, speed: 30 },
        inventory: [], equipped: {}, features: [], spells: [], spellSlotsUsed: {},
        currentSpellPoints: 0, pointsLeft: 0, totalPoints: 0, ...overrides,
    }
}

const previous = { localStorage: global.localStorage, alert: global.alert, confirm: global.confirm, crypto: global.crypto }
let renderer
let stored
beforeEach(() => {
    stored = new Map()
    global.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: jest.fn((key, value) => stored.set(key, value)) }
    global.alert = jest.fn()
    global.confirm = () => true
    global.crypto ??= require('node:crypto').webcrypto
})

afterEach(() => {
    if (renderer) act(() => renderer.unmount())
    renderer = undefined
    for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete global[key]
        else global[key] = value
    }
})

function mount(initial = character()) {
    if (renderer) act(() => renderer.unmount())
    const loaded = JSON.parse(global.localStorage.getItem('characters') ?? '{}')
    const type = loaded.test?.type ?? initial.type
    function Harness() {
        const [current, setCurrent] = React.useState(initial)
        return React.createElement(MemoryRouter, { initialEntries: ['/' + type + '/test'], future: { v7_startTransition: true, v7_relativeSplatPath: true } },
            React.createElement(Routes, null, React.createElement(Route, { path: '/:type/:id', element:
                React.createElement(CharacterPage, { character: current, setCharacter: setCurrent, characters: loaded, getCharacters: () => {} }) })))
    }
    act(() => { renderer = create(React.createElement(Harness)) })
}

const saved = () => JSON.parse(stored.get('characters')).test
const current = () => renderer.root.findByType(CharacterPage).props.character
const feature = () => renderer.root.findByType(FeatureModal)
const spell = () => renderer.root.findByType(SpellModal)
const names = (picker, className) => picker().findAllByProps({ className }).map((node) => node.children.join(''))
const click = (node) => { act(() => node.props.onClick()) }
const action = (label) => click(renderer.root.findByProps({ 'aria-label': label }))
const levelButton = () => renderer.root.findByProps({ className: 'level-button' })
const reopen = () => click(renderer.root.findByProps({ className: 'pick-button' }))
const chooseFirst = (picker) => click(picker().findAllByType('button')[0])
const dismiss = (picker) => click(picker().findByProps({ className: 'modal-close' }))

test.each([
    ['Fighter', ['feature'], ['feature'], ['feature']],
    ['Hybrid', ['feature', 'spell'], ['feature'], ['feature', 'spell']],
    ['Mage', ['feature', 'spell'], ['spell'], ['feature', 'spell', 'spell', 'spell']],
])('level picks: %s cadence follows the new level', (type, odd, even, first) => {
    for (const level of [1, 2, 3, 4, 5]) {
        expect(picksForLevel(type, level)).toEqual((level === 1 ? first : level % 2 ? odd : even).map((kind) => ({ kind })))
    }
})

test('level picks: a new Mage must take three different spells before level 2', () => {
    mount(character({ type: 'Mage', level: 1, pendingPicks: picksForLevel('Mage', 1).slice(1) }))
    action('Features')
    for (const owed of [3, 2, 1]) {
        expect(current().pendingPicks).toHaveLength(owed)
        click(levelButton())
        expect(current().level).toBe(1)
        const known = current().spells.map((entry) => entry.name)
        const offered = names(spell, 'spell-choice-name')
        expect(offered).toHaveLength(6)
        expect(offered.filter((name) => known.includes(name))).toEqual([])
        chooseFirst(spell)
    }
    expect(new Set(saved().spells.map((entry) => entry.name)).size).toBe(3)
    expect(saved().pendingPicks).toEqual([])
    click(levelButton())
    expect(saved().level).toBe(2)
    expect(saved().pendingPicks).toHaveLength(1)
})

test('level picks: closing a feature preserves its order and the unrolled follow-on spell', () => {
    mount()
    action('Features')
    click(levelButton())
    const offered = names(feature, 'choice-name')
    expect(offered).toHaveLength(4)
    expect(offered[0]).toBe('Ability Score Improvement')
    dismiss(feature)
    expect(feature().props.isOpen).toBe(false)
    expect(spell().props.isOpen).toBe(false)
    expect(saved().pendingPicks).toEqual([{ kind: 'feature', choices: offered }, { kind: 'spell' }])
    expect(levelButton().children).toEqual(['Choose your feature'])
    action('Close Features')
    expect(renderer.root.findByProps({ className: 'pick-button' }).children).toEqual(['Choose your feature'])
    reopen()
    expect(names(feature, 'choice-name')).toEqual(offered)
    global.localStorage.setItem.mockClear()
    chooseFirst(feature)
    expect(global.localStorage.setItem).toHaveBeenCalledTimes(1)
    expect(saved().features[0].name).toBe(offered[0])
    expect(saved().pendingPicks).toEqual([{ kind: 'spell', choices: names(spell, 'spell-choice-name') }])
    expect(spell().props.isOpen).toBe(true)
})

test('level picks: an owed pick blocks levelling before the points check and after points are spent', () => {
    mount(character({ type: 'Fighter', level: 2 }))
    action('Features')
    click(levelButton())
    for (const points of [2, 0]) {
        dismiss(feature)
        if (!points) {
            action('Close Features')
            action('Increase Physical')
            action('Increase Physical')
            action('Features')
        }
        const before = current()
        expect(before.pointsLeft).toBe(points)
        global.alert.mockClear()
        click(levelButton())
        expect(feature().props.isOpen).toBe(true)
        expect(global.alert).not.toHaveBeenCalled()
        expect(current()).toEqual(before)
        expect(saved()).toMatchObject({ level: before.level, stats: before.stats, inventory: before.inventory,
            pointsLeft: before.pointsLeft, totalPoints: before.totalPoints })
    }
})

test('level picks: Escape and backdrop keep the spell offer and levelling resumes after selection', () => {
    mount(character({ type: 'Mage', level: 1 }))
    action('Features')
    click(levelButton())
    const offered = names(spell, 'spell-choice-name')
    expect(offered).toHaveLength(6)
    act(() => spell().findByProps({ role: 'dialog' }).props.onKeyDown({ key: 'Escape', stopPropagation: () => {} }))
    expect(spell().props.isOpen).toBe(false)
    expect(levelButton().children).toEqual(['Choose your spell'])
    click(levelButton())
    expect(names(spell, 'spell-choice-name')).toEqual(offered)
    const backdrop = spell().findByProps({ className: 'modal-backdrop' })
    act(() => backdrop.props.onMouseDown({ target: backdrop, currentTarget: backdrop }))
    expect(spell().props.isOpen).toBe(false)
    action('Close Features')
    action('Increase Mental')
    reopen()
    expect(names(spell, 'spell-choice-name')).toEqual(offered)
    chooseFirst(spell)
    expect(spell().props.isOpen).toBe(false)
    expect(saved().spells[0].name).toBe(offered[0])
    expect(saved().pendingPicks).toEqual([])
    action('Features')
    expect(levelButton().children).toEqual(['Level up!'])
    click(levelButton())
    expect(saved().level).toBe(3)
    expect(feature().props.isOpen).toBe(true)
})

test('level picks: remounting restores feature and spell offers in order without opening either', () => {
    mount()
    action('Features')
    click(levelButton())
    const features = names(feature, 'choice-name')
    mount()
    expect(feature().props.isOpen).toBe(false)
    reopen()
    expect(names(feature, 'choice-name')).toEqual(features)
    chooseFirst(feature)
    const spells = names(spell, 'spell-choice-name')
    expect(spells).toHaveLength(6)
    mount()
    expect(spell().props.isOpen).toBe(false)
    reopen()
    expect(names(spell, 'spell-choice-name')).toEqual(spells)
})

test('level picks: a feature spell can be dismissed and restored ahead of the normal spell', () => {
    mount(character({ level: 1, pendingPicks: [{ kind: 'feature', choices: ['Fey Touched'] }, { kind: 'spell' }] }))
    reopen()
    chooseFirst(feature)
    const offered = names(spell, 'spell-choice-name')
    expect(offered).toHaveLength(6)
    expect(saved().pendingPicks).toEqual([{ kind: 'featureSpell', featureName: 'Fey Touched', choices: offered }, { kind: 'spell' }])
    dismiss(spell)
    expect(spell().props.isOpen).toBe(false)
    reopen()
    expect(names(spell, 'spell-choice-name')).toEqual(offered)
    mount()
    expect(spell().props.isOpen).toBe(false)
    reopen()
    expect(names(spell, 'spell-choice-name')).toEqual(offered)
    chooseFirst(spell)
    expect(saved().featureSpellChoices['Fey Touched']).toEqual([offered[0]])
    expect(saved().pendingPicks).toHaveLength(1)
    expect(saved().pendingPicks[0].kind).toBe('spell')
    expect(names(spell, 'spell-choice-name')).not.toContain(offered[0])
    chooseFirst(spell)
    expect(saved().pendingPicks).toEqual([])
    expect(spell().props.isOpen).toBe(false)
})

test('level picks: old saves recover a missing grant exactly once without backfilling level picks', () => {
    stored.set('characters', JSON.stringify({ test: character({ level: 7, features: [{ name: 'Fey Touched' }] }) }))
    mount()
    const picks = saved().pendingPicks
    expect(picks).toEqual([{ kind: 'featureSpell', featureName: 'Fey Touched', choices: expect.any(Array) }])
    expect(picks[0].choices).toHaveLength(6)
    expect(spell().props.isOpen).toBe(false)
    mount()
    expect(current().pendingPicks).toEqual(picks)
    reopen()
    chooseFirst(spell)
    mount()
    expect(current().pendingPicks).toEqual([])
})

test('level picks: a recovered dependent must be taken before the next spell rolls', () => {
    stored.set('characters', JSON.stringify({ test: character({ level: 1, features: [{ name: 'Fighting Style' }], pendingPicks: [{ kind: 'spell' }] }) }))
    mount()
    expect(feature().props.choiceRoot.name).toBe('Fighting Style')
    expect(current().pendingPicks).toEqual([{ kind: 'spell' }])
    expect(spell().props.isOpen).toBe(false)
    chooseFirst(feature)
    expect(saved().features.at(-1).fromFeature).toBe('Fighting Style')
    expect(names(spell, 'spell-choice-name')).toHaveLength(6)
})

test('level picks: empty offers are dismissible and their Close buttons resolve them', () => {
    expect(rollFeatureChoices(character(), [])).toEqual([])
    mount(character({ level: 1, spells: catalog, pendingPicks: [{ kind: 'feature', choices: [] }, { kind: 'spell' }] }))
    reopen()
    dismiss(feature)
    expect(current().pendingPicks).toHaveLength(2)
    reopen()
    expect(feature().findByType('button').children).toEqual(['Close'])
    chooseFirst(feature)
    expect(saved().pendingPicks).toEqual([{ kind: 'spell', choices: [] }])
    expect(spell().findByType('button').children).toEqual(['Close'])
    chooseFirst(spell)
    expect(saved().pendingPicks).toEqual([])
    expect(spell().props.isOpen).toBe(false)
    expect(renderer.root.findAllByProps({ className: 'pick-button' })).toHaveLength(0)
})

test('level picks: reset clears outstanding picks and dependent prompts', () => {
    mount(character({ level: 1, pendingPicks: [{ kind: 'feature', choices: ['Fighting Style'] }, { kind: 'spell' }] }))
    reopen()
    chooseFirst(feature)
    expect(feature().props.choiceRoot.name).toBe('Fighting Style')
    expect(saved().pendingPicks).toEqual([{ kind: 'spell' }])
    const before = saved()
    action('Reset')
    expect(current()).toMatchObject({ level: 0, pendingPicks: [], features: [] })
    expect(saved()).toEqual(before)
    expect(feature().props.isOpen).toBe(false)
    expect(spell().props.isOpen).toBe(false)
    expect(renderer.root.findAllByProps({ className: 'pick-button' })).toHaveLength(0)
})

test('level picks: automatically rolling an unnamed character neither saves nor alerts', () => {
    mount(character({ name: '', level: 1, pendingPicks: [{ kind: 'feature' }] }))
    expect(current().pendingPicks[0].choices).toHaveLength(4)
    expect(global.localStorage.setItem).not.toHaveBeenCalled()
    expect(global.alert).not.toHaveBeenCalled()
})

test('level picks: levelling an unnamed character warns that it is not saved', () => {
    mount(character({ name: '' }))
    action('Features')
    click(levelButton())
    expect(global.alert).toHaveBeenCalledWith(expect.stringContaining('give your character a name'))
    expect(stored.has('characters')).toBe(false)
    expect(feature().props.isOpen).toBe(true)
})

const maxShown = () => renderer.root.findByProps({ 'aria-label': 'Current HP' }).props.max
const resilience = { name: 'Draconic Resilience' }

test('Draconic Resilience: an existing character gets 1 max HP per level, and Rest fills to it', () => {
    mount(character({ type: 'Mage', level: 5, features: [resilience] }))
    expect(maxShown()).toBe(21)
    expect(current().stats).toMatchObject({ maxHp: 16, currentHp: 16 })
    action('Rest')
    expect(saved().stats).toMatchObject({ maxHp: 16, currentHp: 21 })
    mount()
    expect(maxShown()).toBe(21)
})

test('Draconic Resilience: taking it and levelling raise current HP with the maximum', () => {
    mount(character({ type: 'Mage', level: 3, pendingPicks: [{ kind: 'feature', choices: ['Draconic Resilience'] }] }))
    expect(maxShown()).toBe(16)
    reopen()
    chooseFirst(feature)
    expect(maxShown()).toBe(19)
    expect(saved().stats.currentHp).toBe(19)
    action('Features')
    click(levelButton())
    expect(maxShown()).toBe(26)
    expect(saved().stats).toMatchObject({ maxHp: 22, currentHp: 26 })
})
