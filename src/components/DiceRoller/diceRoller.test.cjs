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

const { rollPool } = load(path.resolve(__dirname, 'dice.ts'))
const DiceRoller = load(path.resolve(__dirname, 'DiceRoller.tsx')).default

function sequence(values) {
    let index = 0
    return () => {
        if (index >= values.length) throw new Error('Random sequence exhausted')
        return values[index++]
    }
}

function textContent(node) {
    if (node == null) return ''
    if (typeof node === 'string') return node
    return (Array.isArray(node) ? node : node.children ?? []).map(textContent).join('')
}

test('a mixed pool sums each die and the signed modifier in ascending die order', () => {
    expect(rollPool({ 20: 1, 6: 2 }, 3, 'normal', sequence([0, 0.5, 0.99]))).toEqual({
        expression: '2d6 + 1d20 + 3', modifier: 3, total: 28,
        dice: [{ sides: 6, kept: 1 }, { sides: 6, kept: 4 }, { sides: 20, kept: 20 }],
    })
})

test.each([
    ['advantage', 20, 1, 16, 6, 66],
    ['disadvantage', 1, 20, 6, 16, 37],
])('%s pairs each d20 independently and rolls the other dice once', (mode, first, dropped, second, other, total) => {
    const result = rollPool({ 6: 1, 20: 2, 100: 1 }, 0, mode, sequence([0.5, 0, 0.99, 0.75, 0.25, 0.25]))
    expect(result.expression).toBe(`1d6 + 2d20 + 1d100 (${mode})`)
    expect(result.dice).toEqual([
        { sides: 6, kept: 4 }, { sides: 20, kept: first, dropped },
        { sides: 20, kept: second, dropped: other }, { sides: 100, kept: 26 },
    ])
    expect(result.total).toBe(total)
})

test('a pool without d20s rolls normally and can have a negative total', () => {
    expect(rollPool({ 4: 1 }, -2, 'advantage', sequence([0]))).toEqual({
        expression: '1d4 - 2', dice: [{ sides: 4, kept: 1 }], modifier: -2, total: -1,
    })
})

test.each([4, 6, 8, 10, 12, 20, 100])('d%i rolls from one through its number of sides', (sides) => {
    const result = rollPool({ [sides]: 2 }, 0, 'normal', sequence([0, 0.999999]))
    expect(result.dice.map((die) => die.kept)).toEqual([1, sides])
})

let renderer
function mount(element = React.createElement(DiceRoller, { open: true, onClose: () => {} })) {
    act(() => { renderer = create(element) })
    return renderer.root
}

afterEach(() => {
    jest.restoreAllMocks()
    if (renderer) act(() => renderer.unmount())
    renderer = undefined
})

const button = (label) => renderer.root.findAllByType('button').find((entry) =>
    entry.props['aria-label'] === label || textContent(entry) === label)
const click = (label) => act(() => button(label).props.onClick())
const radio = (name) => renderer.root.findAllByType('label').find((label) => textContent(label) === name).findByType('input')
const selectMode = (name) => act(() => radio(name).props.onChange())

test('add and remove one die at a time, disabling Roll for an empty pool', () => {
    mount()
    expect(button('Roll').props.disabled).toBe(true)
    click('Add d20')
    click('Add d6')
    click('Add d6')
    expect(textContent(button('Remove d6'))).toContain('2d6')
    expect(button('Roll 2d6 + 1d20').props.disabled).toBe(false)
    click('Remove d6')
    expect(button('Roll 1d6 + 1d20')).toBeDefined()
    click('Remove d6')
    expect(button('Remove d6')).toBeUndefined()
    click('Remove d20')
    expect(button('Roll').props.disabled).toBe(true)
})

test('die counts stop at 20 and the modifier ranges from -20 to +20', () => {
    const root = mount()
    for (let i = 0; i < 20; i++) {
        click('Add d8')
        click('Decrease modifier')
    }
    expect(button('Add d8').props.disabled).toBe(true)
    expect(button('Add d10').props.disabled).toBe(false)
    expect(button('Decrease modifier').props.disabled).toBe(true)
    expect(button('Roll 20d8 - 20')).toBeDefined()
    for (let i = 0; i < 40; i++) click('Increase modifier')
    expect(button('Increase modifier').props.disabled).toBe(true)
    expect(textContent(root.findByProps({ className: 'dice-modifier' }))).toContain('+20')
    expect(button('Roll 20d8 + 20')).toBeDefined()
})

test('modes are available only with a d20 and removing the last d20 restores normal rolls', () => {
    mount()
    click('Add d4')
    for (const name of ['Normal', 'Advantage', 'Disadvantage']) expect(radio(name).props.disabled).toBe(true)
    click('Add d20')
    expect(radio('Advantage').props.disabled).toBe(false)
    selectMode('Advantage')
    expect(button('Roll 1d4 + 1d20 (advantage)')).toBeDefined()
    click('Remove d20')
    expect(radio('Normal').props.checked).toBe(true)
    expect(radio('Advantage').props.disabled).toBe(true)
    expect(button('Roll 1d4')).toBeDefined()
})

test('repeat rolls keep the pool and Clear resets the controls while preserving results', () => {
    const root = mount()
    jest.spyOn(Math, 'random').mockImplementation(sequence([0, 0.5, 0.75, 0.25]))
    click('Add d20')
    click('Increase modifier')
    selectMode('Advantage')
    click('Roll 1d20 + 1 (advantage)')
    click('Roll 1d20 + 1 (advantage)')
    click('Clear')
    expect(button('Roll').props.disabled).toBe(true)
    expect(radio('Normal').props.checked).toBe(true)
    expect(textContent(root.findByProps({ className: 'dice-modifier' }))).toContain('+0')
    expect(textContent(root.findByProps({ className: 'dice-total' }))).toBe('17')
    expect(root.findAllByType('li').map(textContent)).toEqual(['1d20 + 1 (advantage) 12'])
})

test('history contains only the ten previous rolls in descending time order', () => {
    const root = mount()
    click('Add d100')
    for (let i = 0; i < 12; i++) {
        jest.spyOn(Math, 'random').mockReturnValue((i + 0.5) / 100)
        click('Roll 1d100')
    }
    expect(textContent(root.findByProps({ className: 'dice-total' }))).toBe('12')
    expect(root.findAllByType('li').map(textContent)).toEqual(
        [11, 10, 9, 8, 7, 6, 5, 4, 3, 2].map((total) => `1d100 ${total}`))
})

test.each([
    ['Advantage', 'Natural 20!', '1'],
    ['Disadvantage', 'Natural 1', '20'],
])('%s announces only the single kept natural and marks the dropped value', (mode, natural, dropped) => {
    const root = mount()
    jest.spyOn(Math, 'random').mockImplementation(sequence([0, 0.99, 0, 0.99, 0, 0.99]))
    click('Add d20')
    selectMode(mode)
    click(`Roll 1d20 (${mode.toLowerCase()})`)
    const status = root.findByProps({ role: 'status' })
    expect(textContent(status)).toContain(natural)
    expect(textContent(status)).toContain(`dropped ${dropped}`)
    expect(textContent(status.findByType('s'))).toBe(dropped)
    click('Add d20')
    click(`Roll 2d20 (${mode.toLowerCase()})`)
    expect(textContent(status)).not.toContain('Natural')
})

test('the character Dice button opens the roller and closing preserves the pool and history', () => {
    const { MemoryRouter, Routes, Route } = require('react-router-dom')
    const CharacterPage = load(path.resolve(__dirname, '../../pages/Character/Character.tsx')).default
    const character = {
        id: 'test', name: 'Tester', description: '', type: 'Hybrid', level: 5,
        stats: { physical: 14, fortitude: 12, mental: 14, maxHp: 30, currentHp: 30, speed: 30 },
        inventory: [], equipped: {}, features: [], spells: [], spellSlotsUsed: {},
        currentSpellPoints: 30, pointsLeft: 0, totalPoints: 0,
    }
    const root = mount(React.createElement(MemoryRouter, {
        initialEntries: ['/character/Hybrid/test'], future: { v7_startTransition: true, v7_relativeSplatPath: true },
    }, React.createElement(Routes, null, React.createElement(Route, { path: '/character/:type/:id',
        element: React.createElement(CharacterPage, { character, setCharacter: () => {},
            characters: { test: character }, getCharacters: () => {} }),
    }))))
    const dialog = root.findByProps({ role: 'dialog', 'aria-label': 'Dice' })
    expect(dialog.parent.props.hidden).toBe(true)
    click('Dice')
    expect(dialog.parent.props.hidden).toBe(false)
    jest.spyOn(Math, 'random').mockReturnValue(0)
    click('Add d6')
    click('Roll 1d6')
    click('Roll 1d6')
    act(() => dialog.findByProps({ 'aria-label': 'Close Dice' }).props.onClick())
    expect(dialog.parent.props.hidden).toBe(true)
    click('Dice')
    expect(button('Roll 1d6')).toBeDefined()
    expect(dialog.findAllByType('li').map(textContent)).toEqual(['1d6 1'])
})
