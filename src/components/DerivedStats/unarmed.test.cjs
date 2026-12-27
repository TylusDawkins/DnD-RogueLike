const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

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

const rules = load(path.resolve(__dirname, '../../utilities/rules.ts'))

const shield = { id: 'shield', name: 'Shield', type: 'Shield', AC: 2, properties: '', effects: [], tier: 1, classes: [] }
const sword = { id: 'sword', name: 'Sword', type: 'Weapon', damage: '1d10 Slashing', properties: '', effects: [], tier: 1, classes: [] }

function character(names, equipped = {}) {
    return {
        id: 'test', name: 'Tester', description: '', type: 'Fighter', level: 1,
        stats: { physical: 14, fortitude: 12, mental: 10, maxHp: 30, currentHp: 30, speed: 30 },
        inventory: [shield, sword], equipped, features: names.map((name) => ({ name })),
        spells: [], spellSlotsUsed: {}, currentSpellPoints: 0, pointsLeft: 0, totalPoints: 0,
    }
}

const improved = (count) => ['Martial Arts', ...Array(count).fill('Improved Martial Arts')]

test.each([
    ['no unarmed feature', [], {}, undefined],
    ['empty hands', ['Unarmed Fighting'], {}, '1d8 Bludgeoning'],
    ['shield in off hand', ['Unarmed Fighting'], { offHand: 'shield' }, '1d6 Bludgeoning'],
    ['weapon in off hand', ['Unarmed Fighting'], { offHand: 'sword' }, '1d6 Bludgeoning'],
    ['weapon in main hand', ['Unarmed Fighting'], { mainHand: 'sword' }, '1d10 Slashing'],
    ['Martial Arts alone', improved(1), {}, '1d6 Bludgeoning'],
    ['larger Unarmed Fighting die', ['Unarmed Fighting', ...improved(1)], {}, '1d8 Bludgeoning'],
    ['larger Martial Arts die', ['Unarmed Fighting', ...improved(3)], {}, '1d10 Bludgeoning'],
])('unarmed die: %s', (_, names, equipped, expected) => {
    expect(rules.derivedStats(character(names, equipped)).weaponDice).toBe(expected)
})

test('unarmed attack rolls the d8 plus Physical modifier and doubles the die on a crit', () => {
    const roll = (natural) => {
        const values = [(natural - 1) / 20, 0.99, 0.99]
        return rules.rollAttacks(character(['Unarmed Fighting']), () => values.shift())[0].damage[0]
    }
    expect(roll(10)).toMatchObject({ label: 'Unarmed strike', rolls: [8], total: 10 })
    expect(roll(20)).toMatchObject({ rolls: [8, 8], total: 18 })
})
