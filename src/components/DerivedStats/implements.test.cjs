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
const rewards = load(path.resolve(__dirname, '../../utilities/rewards.json'))

const saved = (name) => ({ ...rewards.find((item) => item.name === name), id: name })

function character(item, stats = {}) {
    return {
        id: 'test', name: 'Tester', description: '', type: 'Mage', level: 1,
        stats: { physical: 12, fortitude: 10, mental: 18, maxHp: 10, currentHp: 10, speed: 30, ...stats },
        inventory: [item], equipped: { mainHand: item.id }, features: [], spells: [], spellSlotsUsed: {},
        currentSpellPoints: 0, pointsLeft: 0, totalPoints: 0,
    }
}

const implementNames = rewards.filter((item) => ['Wand', 'Staff'].includes(item.type)).map((item) => item.name)

test('the reward list has four wands and four staves', () => {
    expect(implementNames).toHaveLength(8)
})

test.each(implementNames)('%s adds the Mental modifier to hit and damage', (name) => {
    const mage = character(saved(name))
    const stats = rules.derivedStats(mage)
    expect(stats).toMatchObject({ damage: 4, attack: 6 })
    expect(stats.breakdown.damage).toEqual([{ label: `Mental modifier (${name})`, value: 4 }])
    expect(stats.breakdown.attack).toEqual([{ label: 'Proficiency', value: 2 }, { label: `Mental modifier (${name})`, value: 4 }])
    const { damage, toHit } = rules.rollAttacks(mage, () => 0.5)[0]
    expect(toHit.bonus).toBe(6)
    expect(damage[0].bonus).toBe(4)
    expect(damage[0].total).toBe(damage[0].rolls[0] + 4)
})

test('the breakdowns match a negative or zero Mental modifier', () => {
    for (const [mental, value] of [[8, -1], [10, 0]]) {
        const stats = rules.derivedStats(character(saved('Fire Wand'), { mental }))
        expect(stats.damage).toBe(value)
        expect(stats.breakdown.damage.reduce((sum, part) => sum + part.value, 0)).toBe(value)
        expect(stats.attack).toBe(value + 2)
        expect(stats.breakdown.attack.reduce((sum, part) => sum + part.value, 0)).toBe(value + 2)
    }
})

test('ordinary weapons still add the Physical modifier', () => {
    const sword = { id: 'sword', name: 'Sword', type: 'Weapon', damage: '1d8 Slashing', properties: '', effects: [], tier: 1, classes: [] }
    expect(rules.derivedStats(character(sword))).toMatchObject({ attack: 3, damage: 1 })
})
