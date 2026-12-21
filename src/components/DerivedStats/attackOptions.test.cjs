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

const rules = load(path.resolve(__dirname, '../../utilities/rules.ts'))
const features = load(path.resolve(__dirname, '../../utilities/features.ts')).default
const DerivedStats = load(path.resolve(__dirname, 'DerivedStats.tsx')).default
const SpellBook = load(path.resolve(__dirname, '../spellbook/SpellBook.tsx')).default
const RollResult = load(path.resolve(__dirname, '../RollResult/RollResult.tsx')).default
const Resources = load(path.resolve(__dirname, '../Resources/Resources.tsx')).default

function character(names = [], properties = 'Finesse') {
    return {
        id: 'test', name: 'Tester', description: '', type: 'Hybrid', level: 5,
        stats: { physical: 14, fortitude: 12, mental: 14, maxHp: 30, currentHp: 30, speed: 30 },
        inventory: [{ id: 'weapon', name: 'Test weapon', type: 'Weapon', damage: '1d8 Slashing', properties, effects: [], tier: 1, classes: [] }],
        equipped: { mainHand: 'weapon' }, features: names.map((name) => ({ name })),
        spells: [], spellSlotsUsed: {}, currentSpellPoints: 30, pointsLeft: 0, totalPoints: 0,
    }
}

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

const spell = { name: 'Test spell', level: 0, description: [], higherLevel: [], damage: [{ dice: '3d6', type: 'fire' }] }

test('advantage keeps the higher natural and resolves criticals and misses from that die', () => {
    expect(rules.rollD20(5, 0, sequence([0, 0.99]), true)).toEqual({
        natural: 20, naturals: [1, 20], advantage: true, bonus: 5, total: 25, crit: true, fumble: false,
    })
})

test('legacy feature copies resolve current options; heavy options exclude ranged weapons', () => {
    const old = character(['Reckless Attack', 'Great Weapon Master', 'Divine Smite'], 'Heavy')
    old.activeToggles = ['Reckless Attack', 'Great Weapon Master']
    expect(rules.attackOptions(old).map((entry) => entry.feature)).toEqual(['Reckless Attack', 'Great Weapon Master', 'Divine Smite'])
    expect(rules.derivedStats(old).attack).toBe(5)
    old.inventory[0].properties = 'Heavy, Ammunition'
    expect(rules.attackOptions(old)).toEqual([])
})

test('advantage satisfies Sneak Attack and its damage is no longer conditional', () => {
    const rogue = character(['Sneak Attack', 'Sneak Attack', 'Extra Attack'])
    const normal = rules.rollAttacks(rogue, () => 0.5)
    const advantaged = rules.rollAttacks(rogue, { advantage: true }, () => 0.5)
    expect(normal[0].damage[1].condition).toMatch(/Advantage/)
    expect(advantaged[0].damage[1]).toMatchObject({ total: 8, condition: undefined })
    expect(advantaged[1].damage.map((roll) => roll.label)).not.toContain('Sneak Attack')
})

test('selected Reckless Attack and Great Weapon Master affect only the chosen press', () => {
    const fighter = character(['Reckless Attack', 'Great Weapon Master', 'Extra Attack'], 'Heavy')
    const options = { options: [{ feature: 'Reckless Attack' }, { feature: 'Great Weapon Master' }] }
    const results = rules.rollAttacks(fighter, options, () => 0.5)
    expect(results.map((result) => result.toHit.bonus)).toEqual([0, 0])
    expect(results.map((result) => result.toHit.naturals)).toEqual([[11, 11], [11, 11]])
    expect(results.map((result) => result.damage[0].total)).toEqual([17, 17])
    expect(results[1].reminders.join(' ')).toMatch(/until your next turn/)
    expect(rules.rollAttacks(fighter, () => 0.5)[0].toHit).toMatchObject({ advantage: false, bonus: 5 })
})

test('fifth-level Smite caps at 5d8 and critical hits double option dice', () => {
    const paladin = character(['Divine Smite'])
    const result = rules.rollAttacks(paladin, { options: [{ feature: 'Divine Smite', level: 5 }] }, () => 0.99)[0]
    expect(result.damage[1]).toMatchObject({ expression: '10d8 radiant', total: 80 })
    expect(result.reminders.join(' ')).toMatch(/undead or fiends/)
    expect(rules.payAttackOptions(paladin, [{ feature: 'Divine Smite', level: 5 }]).currentSpellPoints).toBe(23)
})

test('Savage Attacker keeps the better weapon roll on the first attack only', () => {
    const fighter = character(['Savage Attacker', 'Extra Attack'])
    const results = rules.rollAttacks(fighter, { options: [{ feature: 'Savage Attacker' }] }, sequence([0.5, 0, 0.99, 0.5, 0.25]))
    expect(results[0].damage[0]).toMatchObject({ rolls: [8], total: 10, rerolled: { rolls: [1], total: 3 } })
    expect(results[1].damage[0]).toMatchObject({ rolls: [3], total: 5 })
    expect(results[1].damage[0].rerolled).toBeUndefined()
})

test('Martial Adept with Extra Attack rolls one scaling die and pays once from a one-die pool', () => {
    const fighter = character(['Martial Adept', 'Improved Superiority Dice', 'Extra Attack'])
    const selection = [{ feature: 'Martial Adept' }]
    const results = rules.rollAttacks(fighter, { options: selection }, () => 0.5)
    expect(results[0].damage[1].expression).toBe('1d8 Slashing')
    expect(results[0].reminders.join(' ')).toContain("Apply your maneuver's effect.")
    expect(results[1].damage).toHaveLength(1)
    expect(results[1].reminders).toEqual([])
    expect(rules.attackOptionCost(fighter, selection[0])).toEqual({ resource: 'Superiority Dice', amount: 1 })
    expect(rules.payAttackOptions(fighter, selection).poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(fighter.poolsUsed).toBeUndefined()
    fighter.poolsUsed = { 'Superiority Dice': 1 }
    expect(rules.payAttackOptions(fighter, selection)).toBeNull()
})

test('combined spell and pool costs cannot overspend; zero-point legacy characters cannot Smite', () => {
    const monk = character(['Ki', 'Stunning Strike', 'Divine Smite', 'Extra Attack'])
    const selections = [{ feature: 'Stunning Strike' }, { feature: 'Divine Smite', level: 1 }]
    expect(rules.payAttackOptions(monk, selections)).toMatchObject({ currentSpellPoints: 28, poolsUsed: { Ki: 1 } })
    monk.poolsUsed = { Ki: 4 }
    expect(rules.payAttackOptions(monk, selections)).toMatchObject({ currentSpellPoints: 28, poolsUsed: { Ki: 5 } })
    monk.poolsUsed = { Ki: 5 }
    expect(rules.payAttackOptions(monk, selections)).toBeNull()
    monk.poolsUsed = {}
    monk.currentSpellPoints = 0
    expect(rules.payAttackOptions(monk, [{ feature: 'Divine Smite' }])).toBeNull()
})

test('Smite and Stunning Strike apply to the first attack while free options apply to every attack', () => {
    const fighter = character(['Ki', 'Stunning Strike', 'Divine Smite', 'Reckless Attack', 'Great Weapon Master', 'Extra Attack', 'Extra Attack'], 'Heavy')
    fighter.currentSpellPoints = 2
    fighter.poolsUsed = { Ki: 4 }
    const selections = [{ feature: 'Divine Smite', level: 1 }, { feature: 'Stunning Strike' }, { feature: 'Reckless Attack' }, { feature: 'Great Weapon Master' }]
    const results = rules.rollAttacks(fighter, { options: selections }, () => 0.5)
    expect(results).toHaveLength(3)
    expect(results[0].damage[1]).toMatchObject({ label: 'Divine Smite', expression: '2d8 radiant' })
    expect(results[0].reminders.join(' ')).toContain('Stunning Strike:')
    for (const result of results.slice(1)) {
        expect(result.damage).toHaveLength(1)
        expect(result.reminders.join(' ')).not.toMatch(/Divine Smite|Stunning Strike/)
    }
    for (const result of results) {
        expect(result.toHit).toMatchObject({ advantage: true, bonus: 0 })
        expect(result.damage[0].total).toBe(17)
        expect(result.reminders.join(' ')).toContain('Reckless Attack:')
    }
    expect(rules.payAttackOptions(fighter, selections)).toMatchObject({ currentSpellPoints: 0, poolsUsed: { Ki: 5 } })
})

test('Action Surge and Indomitable use stack counts at high levels', () => {
    const fighter = character(['Action Surge', 'Action Surge', 'Indomitable'])
    fighter.level = 20
    expect(rules.featurePools(fighter).map(({ resource, max }) => ({ resource, max }))).toEqual([
        { resource: 'Action Surge', max: 2 }, { resource: 'Indomitable', max: 1 },
    ])
    for (const name of ['Action Surge', 'Indomitable']) {
        expect(features.find((feature) => feature.name === name)).toMatchObject({ stackable: true, maxStacks: 999 })
        expect(features.find((feature) => feature.name === name).description).toContain('{level}')
    }
})

test('Rage damage is melee only and Unarmored Movement checks armor and shields', () => {
    const monk = character(['Rage', 'Unarmored Movement'])
    monk.activeToggles = ['Rage']
    expect(rules.derivedStats(monk)).toMatchObject({ damage: 4, speed: 40 })
    monk.inventory[0].properties = 'Ammunition'
    expect(rules.derivedStats(monk).damage).toBe(2)
    monk.inventory.push({ id: 'shield', name: 'Shield', type: 'Shield', properties: '', effects: [], tier: 1, classes: [] })
    monk.equipped.offHand = 'shield'
    expect(rules.derivedStats(monk).speed).toBe(30)
    monk.equipped.offHand = undefined
    monk.inventory.push({ id: 'armor', name: 'Armor', type: 'Armor', properties: '', effects: [], tier: 1, classes: [] })
    monk.equipped.armor = 'armor'
    expect(rules.derivedStats(monk).speed).toBe(30)
})

test('Empowered Spell rerolls the Mental-modifier lowest damage dice and keeps the replacements', () => {
    const mage = character(['Metamagic'])
    const result = rules.rollSpell(mage, spell, ['empower'], sequence([0, 0.17, 0.99, 0.5, 0.67]))
    expect(result.damage[0]).toMatchObject({ originalRolls: [1, 2, 6], rolls: [4, 5, 6], total: 15 })
    expect(rules.rollSpell(mage, spell, () => 0.5).damage[0].originalRolls).toBeUndefined()
})

test('all ten Metamagic options carry their costs and reminders; Twinned costs one for cantrips', () => {
    const mage = character(['Metamagic'])
    const options = rules.castOptions(mage)
    expect(options).toHaveLength(10)
    const twin = options.find((option) => option.effect === 'twin')
    expect(rules.castOptionCost(twin, spell)).toBe(1)
    expect(rules.castOptionCost(twin, { ...spell, level: 4 })).toBe(4)
    expect(options.find((option) => option.effect === 'heighten').cost).toBe(3)
    expect(rules.validCastOptions(options.filter((option) => ['quicken', 'twin'].includes(option.effect)))).toBe(false)
    expect(rules.validCastOptions(options.filter((option) => ['quicken', 'empower', 'seeking'].includes(option.effect)))).toBe(true)
    for (const option of options) {
        expect(rules.rollSpell(mage, spell, [option.effect], () => 0.5).reminders).toContain(`${option.label}: ${option.reminder}`)
    }
})

test('giant strikes form a unique root and dependent chain ending in Ember', () => {
    const strikes = ['Fire Strike', 'Frost Strike', 'Hill Strike', 'Stone Strike', 'Storm Strike', 'Cloud Strike']
    const root = features.find((feature) => feature.name === 'Strike of the Giants')
    expect(root).toMatchObject({ classes: ['Hybrid'], dependency: null, tier: 1, stackable: false, maxStacks: 1,
        description: "Choose a giant's strike; each strike is its own feature you can take afterwards." })
    expect(root.attackOption).toBeUndefined()
    expect(root.pool).toBeUndefined()
    for (const name of ['Strike of the Giants', ...strikes]) {
        expect(features.filter((feature) => feature.name === name)).toHaveLength(1)
    }
    for (const name of strikes) {
        expect(features.find((feature) => feature.name === name)).toMatchObject({ classes: ['Hybrid'],
            dependency: root.name, tier: 1, stackable: false, maxStacks: 1,
            pool: { resource: `${name} uses`, perStack: 'proficiency', recharge: 'long' },
            attackOption: { oncePerTurn: true, cost: { resource: `${name} uses`, amount: 1 } } })
    }
    const ember = features.find((feature) => feature.name === 'Ember of the Fire Giant')
    expect(ember.dependency).toBe('Fire Strike')
    expect(features.find((feature) => feature.name === ember.dependency)).toBeDefined()
    expect(ember.description).not.toContain('Prerequisites:')
})

test('Fire Strike adds 1d10 fire once per turn and spends one proficiency-based use', () => {
    const fighter = character(['Fire Strike', 'Extra Attack'])
    const selected = [{ feature: 'Fire Strike' }]
    const results = rules.rollAttacks(fighter, { options: selected }, () => 0.5)
    expect(results[0].damage[1]).toMatchObject({ label: 'Fire Strike', expression: '1d10 fire', total: 6 })
    expect(results[0].reminders.join(' ')).toContain('Only on a melee or thrown weapon hit, once per turn.')
    expect(results[1].damage).toHaveLength(1)
    expect(rules.featurePools(fighter)[0]).toMatchObject({ resource: 'Fire Strike uses', max: 3, recharge: 'long' })
    expect(rules.payAttackOptions(fighter, selected).poolsUsed).toEqual({ 'Fire Strike uses': 1 })
    expect(fighter.poolsUsed).toBeUndefined()
    fighter.poolsUsed = { 'Fire Strike uses': 3 }
    expect(rules.payAttackOptions(fighter, selected)).toBeNull()
})

test('Ember replaces the first attack and Eldritch Strike remains a hit reminder', () => {
    const fighter = character(['Ember of the Fire Giant', 'Extra Attack', 'Eldritch Strike'])
    const selected = [{ feature: 'Ember of the Fire Giant' }]
    const results = rules.rollAttacks(fighter, { options: selected }, () => 0.5)
    expect(results[0].toHit).toBeUndefined()
    expect(results[0].damage[0]).toMatchObject({ total: 8, expression: '1d8+3 fire' })
    expect(results[1].toHit.total).toBe(16)
    expect(rules.payAttackOptions(fighter, selected).poolsUsed).toEqual({ 'Ember of the Fire Giant uses': 1 })
    expect(features.find((feature) => feature.name === 'Eldritch Strike').reminder.trigger).toBe('hit')
})

test('attack UI saves payment and clears selections; changing an unchecked Smite level does not opt in', () => {
    const paladin = character(['Divine Smite', 'Extra Attack'])
    paladin.currentSpellPoints = 5
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(DerivedStats, { character: paladin, canCast: true, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    act(() => renderer.root.findByType('select').props.onChange({ target: { value: '3' } }))
    expect(renderer.root.findAllByType('input')[1].props.checked).toBe(false)
    expect(renderer.root.findAllByType('input')[1].props.disabled).toBe(false)
    expect(textContent(renderer.toJSON())).toContain('Divine Smite (5 Spell Points) — first attack only')
    act(() => renderer.root.findAllByType('input')[1].props.onChange({ target: { checked: true } }))
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    expect(saved[0].currentSpellPoints).toBe(0)
    expect(renderer.root.findAllByType('input').map((input) => input.props.checked)).toEqual([false, false])
    act(() => renderer.unmount())
})

test('attack UI makes Martial Adept selectable with Extra Attack and saves one die payment', () => {
    const fighter = character(['Martial Adept', 'Extra Attack'])
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(DerivedStats, { character: fighter, canCast: false, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    const maneuver = renderer.root.findAllByType('input')[1]
    expect(maneuver.props.disabled).toBe(false)
    expect(textContent(renderer.toJSON())).toContain('Martial Adept maneuver (1 Superiority Dice) — first attack only')
    act(() => maneuver.props.onChange({ target: { checked: true } }))
    expect(renderer.root.findByProps({ className: 'attack-button' }).props.disabled).toBe(false)
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    expect(saved).toHaveLength(1)
    expect(saved[0].poolsUsed).toEqual({ 'Superiority Dice': 1 })
    const results = renderer.root.findAllByType(RollResult)
    expect(results).toHaveLength(2)
    expect(results[1].props.result.damage.map((roll) => roll.label)).not.toContain('Martial Adept')
    expect(renderer.root.findAllByType('input')[1].props.checked).toBe(false)
    act(() => renderer.unmount())
})

test('casting UI pays base and Metamagic costs together and clears options', () => {
    const mage = character(['Metamagic'])
    mage.currentSpellPoints = 2
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(SpellBook, { character: mage, spells: [spell], isOpen: true, setIsOpen: () => {}, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    expect(renderer.root.findAllByType('input')[4].props.disabled).toBe(true)
    act(() => renderer.root.findAllByType('input')[2].props.onChange({ target: { checked: true } }))
    const cast = renderer.root.findAllByType('button').find((button) => String(button.props.children).startsWith('Cast'))
    act(() => cast.props.onClick())
    expect(saved[0].currentSpellPoints).toBe(1)
    expect(renderer.root.findAllByType('input').every((input) => !input.props.checked)).toBe(true)
    act(() => renderer.unmount())
})

test('roll results display both advantage naturals and both Savage Attacker damage rolls', () => {
    const fighter = character(['Savage Attacker'])
    const result = rules.rollAttacks(fighter, { advantage: true, options: [{ feature: 'Savage Attacker' }] }, sequence([0.1, 0.5, 0, 0.99]))[0]
    let renderer
    act(() => { renderer = create(React.createElement(RollResult, { result, onClose: () => {} })) })
    const rendered = textContent(renderer.toJSON())
    expect(rendered).toContain('2d20 [3, 11], keep 11')
    expect(rendered).toContain('Kept higher: [8] = 10; other roll [1] = 3')
    act(() => renderer.unmount())
})

test('tier-3 Primal Champion raises both scores on pick, caps at 24 and preserves the original stats', () => {
    const fighter = character()
    fighter.stats.physical = 23
    fighter.stats.fortitude = 18
    let updated
    features.find((feature) => feature.name === 'Primal Champion').cb(fighter, (next) => { updated = next })
    expect(updated.stats).toMatchObject({ physical: 24, fortitude: 22, mental: 14 })
    expect(fighter.stats).toMatchObject({ physical: 23, fortitude: 18 })
})

test('tier-3 Greater Portent replaces two dice with three in the existing pool and preserves expenditure', () => {
    const mage = character(['Portent'])
    expect(rules.featurePools(mage)[0].max).toBe(2)
    mage.features.push({ name: 'Greater Portent' })
    mage.poolsUsed = { 'Portent rolls': 1 }
    expect(rules.featurePools(mage)).toHaveLength(1)
    expect(rules.featurePools(mage)[0]).toMatchObject({ resource: 'Portent rolls', max: 3, used: 1, remaining: 2 })
    expect(rules.featureReminders(mage, ['check']).join(' ')).toContain('three d20s')
})

test('tier-3 Overchannel maximizes eligible spells and tracks escalating self-damage without a use cap', () => {
    let mage = character(['Overchannel'])
    const cast = { ...spell, level: 2 }
    expect(rules.castOptions(mage, spell)).toEqual([])
    expect(rules.castOptions(mage, { ...cast, level: 6 })).toEqual([])
    expect(rules.castOptions(mage, { ...cast, damage: [] })).toEqual([])
    for (let used = 0; used < 3; used++) {
        const result = rules.rollSpell(mage, cast, ['overchannel'], () => 0)
        expect(result.damage[0]).toMatchObject({ rolls: [6, 6, 6], total: 18 })
        expect(result.reminders.join(' ')).toContain(used ? `${(used + 1) * 2}d12 necrotic damage` : 'no self-damage')
        mage = rules.payCastOptions(mage, rules.castOptions(mage, cast))
        expect(mage.poolsUsed.Overchannel).toBe(used + 1)
    }
    expect(rules.featurePools(mage)[0]).toMatchObject({ counter: true, used: 3, recharge: 'long' })
})

test('tier-3 Chemical Mastery grants separate free casts without preparation and preserves spell points', () => {
    const mage = character(['Chemical Mastery'])
    mage.currentSpellPoints = 0
    const grants = rules.featureSpells(mage)
    expect(grants.map((spell) => spell.name)).toEqual(['Greater Restoration', 'Heal'])
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(SpellBook, { character: mage, spells: [], isOpen: true, setIsOpen: () => {}, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    const restoration = renderer.root.findAllByProps({ className: 'spell' })[0]
    expect(restoration.findByType('button').props.disabled).toBe(true)
    act(() => restoration.findByType('input').props.onChange({ target: { checked: true } }))
    expect(restoration.findByType('button').props.disabled).toBe(false)
    act(() => restoration.findByType('button').props.onClick())
    expect(saved[0]).toMatchObject({ currentSpellPoints: 0, poolsUsed: { 'Chemical Mastery: Greater Restoration': 1 }, spellSlotsUsed: {} })
    expect(rules.payCastOptions(saved[0], rules.castOptions(saved[0], grants[0]))).toBeNull()
    expect(rules.payCastOptions(saved[0], rules.castOptions(saved[0], grants[1])).poolsUsed).toEqual({
        'Chemical Mastery: Greater Restoration': 1, 'Chemical Mastery: Heal': 1,
    })
    act(() => renderer.unmount())
})

test('tier-3 casting Overchannel pays once and reports self-damage using the prior use count', () => {
    const mage = character(['Overchannel'])
    mage.poolsUsed = { Overchannel: 1 }
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(SpellBook, { character: mage, spells: [{ ...spell, level: 2 }], isOpen: true, setIsOpen: () => {}, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    act(() => renderer.root.findByType('input').props.onChange({ target: { checked: true } }))
    act(() => renderer.root.findByType('button').props.onClick())
    expect(saved[0]).toMatchObject({ currentSpellPoints: 27, poolsUsed: { Overchannel: 2 } })
    expect(renderer.root.findByType(RollResult).props.result.reminders.join(' ')).toContain('4d12 necrotic damage')
    act(() => renderer.unmount())
})

test('tier-3 resources allow repeated counter uses and paid Event Horizon reactivation', () => {
    const mage = character(['Overchannel', 'Event Horizon'])
    mage.poolsUsed = { Overchannel: 4, 'Event Horizon': 1 }
    mage.currentSpellPoints = 5
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(Resources, { character: mage, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    const counter = renderer.root.findAllByProps({ className: 'resource-pool' })[0]
    expect(counter.findAllByType('button')[0].props.disabled).toBe(false)
    act(() => counter.findAllByType('button')[0].props.onClick())
    expect(saved[0].poolsUsed.Overchannel).toBe(5)
    const toggle = renderer.root.findByProps({ role: 'switch' })
    expect(toggle.props.disabled).toBe(false)
    act(() => toggle.props.onClick())
    expect(saved[1]).toMatchObject({ currentSpellPoints: 0, poolsUsed: { 'Event Horizon': 1 }, activeToggles: ['Event Horizon'] })
    act(() => renderer.unmount())
})

test('tier-3 recovery defaults to one long-rest use and Archdruid removes the Wild Shape cap', () => {
    const druid = character(['Unearthly Recovery', 'Wild Shape', 'Archdruid'])
    expect(rules.featurePools(druid)).toEqual(expect.arrayContaining([
        expect.objectContaining({ resource: 'Unearthly Recovery', max: 1, recharge: 'long' }),
        expect.objectContaining({ resource: 'Wild Shape', max: Infinity, remaining: Infinity }),
    ]))
    const sorcerer = character(['Infectious Inspiration'])
    sorcerer.stats.mental = 8
    expect(rules.featurePools(sorcerer)[0].max).toBe(1)
})

test('tier-3 Demiurgic Colossus upgrades the conditional Cleaver rider only while toggled', () => {
    const fighter = character(['Elemental Cleaver', 'Demiurgic Colossus'])
    fighter.level = 20
    expect(rules.rollAttacks(fighter, () => 0.5)[0].damage[1].expression).toContain('1d6')
    fighter.activeToggles = ['Demiurgic Colossus']
    expect(rules.rollAttacks(fighter, () => 0.5)[0].damage[1].expression).toContain('2d6')
    expect(features.find((feature) => feature.name === 'Demiurgic Colossus').toggle.modifiers).toEqual([])
    expect(features.find((feature) => feature.name === 'Angelic Form').toggle.modifiers).toEqual([])
})

test('eldritch slice: all 58 pact and invocation features have distinct names, dependencies, tiers and conflicts', () => {
    const pacts = ['Pact of the Blade', 'Pact of the Chain', 'Pact of the Tome', 'Pact of the Talisman']
    const invocations = [
        'Agonizing Blast', 'Armor of Shadows', 'Ascendant Step', 'Aspect of the Moon', 'Beast Speech',
        'Beguiling Influence', 'Bewitching Whispers', 'Bond of the Talisman', 'Book of Ancient Secrets',
        'Chains of Carceri', 'Cloak of Flies', "Devil's Sight", 'Dreadful Word', 'Eldritch Mind',
        'Eldritch Sight', 'Eldritch Smite', 'Eldritch Spear', 'Eyes of the Rune Keeper', 'Far Scribe',
        'Fiendish Vigor', 'Gaze of Two Minds', 'Ghostly Gaze', 'Gift of the Depths',
        'Gift of the Ever-Living Ones', 'Gift of the Protectors', 'Grasp of Hadar', 'Improved Pact Weapon',
        'Investment of the Chain Master', 'Lance of Lethargy', 'Lifedrinker', 'Maddening Hex',
        'Mask of Many Faces', 'Master of Myriad Forms', 'Minions of Chaos', 'Mire the Mind', 'Misty Visions',
        'One with Shadows', 'Otherworldly Leap', 'Protection of the Talisman', 'Rebuke of the Talisman',
        'Relentless Hex', 'Repelling Blast', 'Sculptor of Flesh', 'Shroud of Shadow', 'Sign of Ill Omen',
        'Thief of Five Fates', 'Thirsting Blade', 'Tomb of Levistus', "Trickster's Escape", 'Undying Servitude',
        'Visions of Distant Realms', 'Voice of the Chain Master', 'Whispers of the Grave', 'Witch Sight',
    ]
    const tier2 = ['Ascendant Step', 'Bewitching Whispers', 'Dreadful Word', 'Ghostly Gaze', 'Gift of the Protectors',
        'Minions of Chaos', 'Otherworldly Leap', 'Protection of the Talisman', 'Relentless Hex', 'Sculptor of Flesh',
        "Trickster's Escape", 'Whispers of the Grave']
    const tier3 = ['Bond of the Talisman', 'Chains of Carceri', 'Lifedrinker', 'Master of Myriad Forms',
        'Shroud of Shadow', 'Visions of Distant Realms', 'Witch Sight']
    const pactDependencies = {
        'Pact of the Blade': ['Eldritch Smite', 'Improved Pact Weapon', 'Lifedrinker', 'Thirsting Blade'],
        'Pact of the Chain': ['Chains of Carceri', 'Gift of the Ever-Living Ones', 'Investment of the Chain Master', 'Voice of the Chain Master'],
        'Pact of the Tome': ['Aspect of the Moon', 'Book of Ancient Secrets', 'Far Scribe', 'Gift of the Protectors'],
        'Pact of the Talisman': ['Bond of the Talisman', 'Protection of the Talisman', 'Rebuke of the Talisman'],
    }
    expect([...pacts, ...invocations]).toHaveLength(58)
    for (const name of [...pacts, ...invocations]) {
        const matches = features.filter((feature) => feature.name === name)
        expect(matches).toHaveLength(1)
        const pact = Object.entries(pactDependencies).find(([, names]) => names.includes(name))?.[0]
        expect(matches[0]).toMatchObject({ classes: ['Hybrid'], dependency: pact ?? 'Eldritch Connection',
            tier: tier3.includes(name) ? 3 : tier2.includes(name) ? 2 : 1, stackable: false, maxStacks: 1 })
        expect(matches[0].conflicts).toEqual(pacts.includes(name) ? pacts.filter((other) => other !== name) : [])
    }
    expect(features.some((feature) => feature.name === 'Eldritch Invocations' || feature.dependency === 'Eldritch Invocations')).toBe(false)
    expect(features.find((feature) => feature.name === 'Maddening Hex').description).toContain('Requires Hex or curse feature.')
})

test('eldritch slice: name-based grants add canonical spells once and preserve legacy known spells', () => {
    const mage = character(['Eldritch Connection', 'Eldritch Connection', 'Pact of the Chain'])
    mage.spells = [spell]
    const granted = rules.grantFeatureSpells(mage)
    expect(granted.spells.map((known) => known.name)).toEqual(['Test spell', 'Eldritch Blast', 'Find Familiar'])
    expect(granted.spells[1]).toMatchObject({ level: 0, attack: 'ranged', damage: [{ dice: '1d10', type: 'force' }] })
    expect(rules.grantFeatureSpells(granted).spells).toEqual(granted.spells)
    expect(mage.spells).toEqual([spell])
    const legacy = { name: 'Eldritch Blast', level: 0, description: ['Old saved spell'], higherLevel: [] }
    mage.spells = [legacy]
    expect(rules.grantFeatureSpells(mage).spells.filter((known) => known.name === legacy.name)).toEqual([legacy])
    expect(features.find((feature) => feature.name === 'Eldritch Connection')).toMatchObject({
        dependency: null, classes: ['Hybrid'], tier: 1, stackable: true, maxStacks: 999, grantsSpells: ['Eldritch Blast'],
    })
})

test('eldritch slice: beams scale only with stacks and roll attacks, misses and critical damage independently', () => {
    const mage = character(['Eldritch Connection', 'Eldritch Connection', 'Eldritch Connection', 'Agonizing Blast'])
    mage.level = 20
    const result = rules.rollSpell(mage, { name: 'Eldritch Blast' }, sequence([0.5, 0.5, 0, 0.99, 0, 0.9]))
    expect(result.beams).toHaveLength(3)
    expect(result.beams[0]).toMatchObject({ title: 'Eldritch Blast beam 1 of 3', toHit: { natural: 11, crit: false },
        damage: [{ expression: '1d10+2 force', rolls: [6], total: 8 }] })
    expect(result.beams[1]).toMatchObject({ toHit: { natural: 1, fumble: true }, damage: [] })
    expect(result.beams[2]).toMatchObject({ toHit: { natural: 20, crit: true },
        damage: [{ expression: '2d10+2 force', rolls: [1, 10], total: 13 }] })
    expect(rules.rollSpell(character(), { name: 'Eldritch Blast' }, () => 0.5).beams).toHaveLength(1)
    mage.features = [{ name: 'Eldritch Connection' }]
    expect(rules.rollSpell(mage, { name: 'Eldritch Blast' }, () => 0.5).beams[0].damage[0].expression).toBe('1d10 force')
})

test('eldritch slice: Agonizing Blast never adds damage to other spells or weapons and supports negative Mental', () => {
    const mage = character(['Agonizing Blast'])
    expect(rules.derivedStats(mage)).toMatchObject({ spellDamage: 0, damage: 2 })
    expect(rules.derivedStats(mage).breakdown.spellDamage).toEqual([])
    expect(rules.rollSpell(mage, spell, () => 0.5).damage[0].total).toBe(12)
    mage.stats.mental = 8
    expect(rules.rollSpell(mage, { name: 'Eldritch Blast' }, () => 0.5).beams[0].damage[0]).toMatchObject({ bonus: -1, total: 5 })
    expect(rules.featureReminders(character(['Repelling Blast', 'Grasp of Hadar', 'Lance of Lethargy']), ['cast'])).toHaveLength(3)
})

test('eldritch slice: Eldritch Smite pays spell points once and rolls uncapped force dice on the first attack', () => {
    const fighter = character(['Eldritch Smite', 'Extra Attack'])
    const selection = [{ feature: 'Eldritch Smite', level: 5 }]
    const results = rules.rollAttacks(fighter, { options: selection }, () => 0.99)
    expect(results[0].damage[1]).toMatchObject({ expression: '12d8 force', total: 96 })
    expect(results[1].damage).toHaveLength(1)
    expect(results[0].reminders.join(' ')).toMatch(/pact weapon.*once per turn.*prone/)
    expect(rules.payAttackOptions(fighter, selection).currentSpellPoints).toBe(23)
    expect(rules.rollAttacks(fighter, { options: [{ feature: 'Eldritch Smite', level: 1 }] }, () => 0.5)[0].damage[1].expression).toBe('2d8 force')
    fighter.currentSpellPoints = 6
    expect(rules.payAttackOptions(fighter, selection)).toBeNull()
})

test('eldritch slice: Lifedrinker is a conditional melee pact-weapon rider with a minimum flat bonus', () => {
    const fighter = character(['Lifedrinker', 'Extra Attack'])
    const results = rules.rollAttacks(fighter, () => 0.99)
    for (const result of results) expect(result.damage[1]).toMatchObject({ label: 'Lifedrinker', total: 2,
        rolls: [], bonus: 2, condition: 'only with your pact weapon' })
    fighter.stats.mental = 8
    expect(rules.rollAttacks(fighter, () => 0.5)[0].damage[1].total).toBe(1)
    fighter.inventory[0].properties = 'Ammunition'
    expect(rules.rollAttacks(fighter, () => 0.5)[0].damage).toHaveLength(1)
})

test('eldritch slice: all free-cast invocations get a long-rest counter and available spells can be cast free', () => {
    const free = ['Armor of Shadows', 'Ascendant Step', 'Beast Speech', 'Bewitching Whispers', 'Chains of Carceri',
        'Dreadful Word', 'Eldritch Sight', 'Far Scribe', 'Fiendish Vigor', 'Gift of the Depths', 'Mask of Many Faces',
        'Master of Myriad Forms', 'Minions of Chaos', 'Mire the Mind', 'Misty Visions', 'Otherworldly Leap',
        'Sculptor of Flesh', 'Shroud of Shadow', 'Sign of Ill Omen', 'Thief of Five Fates', "Trickster's Escape",
        'Undying Servitude', 'Visions of Distant Realms', 'Whispers of the Grave']
    for (const name of free) {
        expect(rules.featurePools(character([name]))[0]).toMatchObject({ resource: name, max: 1, recharge: 'long' })
        expect(features.find((feature) => feature.name === name).reminder).toMatchObject({ trigger: 'cast' })
    }
    const mage = character(['Armor of Shadows'])
    mage.currentSpellPoints = 0
    const saved = []
    let renderer
    act(() => { renderer = create(React.createElement(SpellBook, { character: mage, spells: [], isOpen: true,
        setIsOpen: () => {}, setCharacter: () => {}, saveCharacter: (next) => saved.push(next) })) })
    const armor = renderer.root.findByProps({ className: 'spell' })
    act(() => armor.findByType('input').props.onChange({ target: { checked: true } }))
    expect(armor.findByType('button').props.disabled).toBe(false)
    act(() => armor.findByType('button').props.onClick())
    expect(saved[0]).toMatchObject({ currentSpellPoints: 0, poolsUsed: { 'Armor of Shadows': 1 }, spellSlotsUsed: {} })
    expect(rules.payCastOptions(saved[0], rules.castOptions(saved[0], rules.featureSpells(saved[0])[0]))).toBeNull()
    act(() => renderer.unmount())
})

test('eldritch slice: all 11 published fighting styles depend on the single-pick root', () => {
    expect(features.find((feature) => feature.name === 'Fighting Style')).toMatchObject({ stackable: false, maxStacks: 1,
        description: 'Choose a fighting style; each style is its own feature you can take afterwards.' })
    const styles = features.filter((feature) => feature.dependency === 'Fighting Style')
    expect(styles.map((feature) => feature.name)).toEqual(['Archery', 'Defense', 'Dueling', 'Great Weapon Fighting',
        'Protection', 'Two-Weapon Fighting', 'Blind Fighting', 'Interception', 'Superior Technique', 'Thrown Weapon Fighting', 'Unarmed Fighting'])
    for (const style of styles) expect(style).toMatchObject({ classes: ['Fighter', 'Hybrid'], tier: 1, stackable: false, maxStacks: 1 })
    expect(features.some((feature) => ['Close Quarters Shooter', 'Mariner', 'Tunnel Fighter'].includes(feature.name))).toBe(false)
})

test('eldritch slice: Archery applies only to ranged weapons and Defense applies only in armor', () => {
    const fighter = character(['Archery', 'Defense'])
    expect(rules.derivedStats(fighter)).toMatchObject({ attack: 5, ac: 12 })
    fighter.inventory[0].properties = 'Ranged'
    expect(rules.derivedStats(fighter).attack).toBe(7)
    fighter.inventory.push({ id: 'armor', name: 'Armor', type: 'Armor', AC: 3, properties: '', effects: [], tier: 1, classes: [] })
    fighter.equipped.armor = 'armor'
    expect(rules.derivedStats(fighter).ac).toBe(16)
    expect(rules.derivedStats(fighter).breakdown.ac).toContainEqual({ label: 'Defense', value: 1 })
    expect(rules.armorClass(fighter, fighter.inventory[1])).toBe(16)
    fighter.equipped.mainHand = undefined
    expect(rules.derivedStats(fighter).attack).toBe(5)
})

test('eldritch slice: Dueling checks handedness, weapon range and off-hand equipment', () => {
    const fighter = character(['Dueling'])
    expect(rules.derivedStats(fighter).damage).toBe(4)
    fighter.inventory.push({ id: 'shield', name: 'Shield', type: 'Shield', properties: '', effects: [], tier: 1, classes: [] })
    fighter.equipped.offHand = 'shield'
    expect(rules.derivedStats(fighter).damage).toBe(4)
    fighter.inventory[0].properties = 'Versatile (1d10)'
    expect(rules.derivedStats(fighter)).toMatchObject({ damage: 4, weaponDice: '1d8 Slashing' })
    fighter.equipped.offHand = undefined
    expect(rules.derivedStats(fighter)).toMatchObject({ damage: 2, weaponDice: '1d10 Slashing' })
    for (const properties of ['Two-Handed', 'Ammunition', 'Ranged']) {
        fighter.inventory[0].properties = properties
        expect(rules.derivedStats(fighter).damage).toBe(2)
    }
    fighter.inventory[0].properties = 'Finesse'
    fighter.inventory.push({ ...fighter.inventory[0], id: 'other' })
    fighter.equipped.offHand = 'other'
    expect(rules.derivedStats(fighter).damage).toBe(2)
})

test('eldritch slice: Superior Technique adds a short-rest superiority die and a paid maneuver', () => {
    const fighter = character(['Superior Technique'])
    const selections = [{ feature: 'Superior Technique' }]
    expect(rules.featurePools(fighter)[0]).toMatchObject({ resource: 'Superiority Dice', max: 1, recharge: 'short' })
    expect(rules.rollAttacks(fighter, { options: selections }, () => 0.5)[0].damage[1].expression).toBe('1d6 Slashing')
    expect(rules.payAttackOptions(fighter, selections).poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(rules.featureReminders(character(['Great Weapon Fighting', 'Two-Weapon Fighting', 'Thrown Weapon Fighting', 'Unarmed Fighting']), ['attack'])).toHaveLength(4)
})

test('eldritch slice: equipment previews apply style bonuses to the proposed equipment', () => {
    const fighter = character(['Dueling', 'Archery'])
    fighter.inventory[0].properties = 'Versatile (1d10)'
    fighter.inventory.push({ id: 'shield', name: 'Shield', type: 'Shield', properties: '', effects: [], tier: 1, classes: [] })
    expect(rules.derivedStats(fighter, { mainHand: 'weapon', offHand: 'shield' })).toMatchObject({ damage: 4, weaponDice: '1d8 Slashing' })
    fighter.equipped.offHand = 'shield'
    expect(rules.derivedStats(fighter, { mainHand: 'weapon' })).toMatchObject({ damage: 2, weaponDice: '1d10 Slashing' })
    expect(rules.derivedStats(fighter, {})).toMatchObject({ attack: 5, damage: 2 })
    expect(fighter.equipped).toEqual({ mainHand: 'weapon', offHand: 'shield' })
})

test('eldritch slice: Empowered Spell rerolls a single Mental-modifier budget across all beams', () => {
    const mage = character(['Eldritch Connection', 'Eldritch Connection', 'Eldritch Connection', 'Metamagic'])
    const result = rules.rollSpell(mage, { name: 'Eldritch Blast' }, ['empower'],
        sequence([0.5, 0, 0.5, 0.1, 0.5, 0.2, 0.9, 0.8]))
    expect(result.beams[0].damage[0]).toMatchObject({ originalRolls: [1], rolls: [10], total: 10 })
    expect(result.beams[1].damage[0]).toMatchObject({ originalRolls: [2], rolls: [9], total: 9 })
    expect(result.beams[2].damage[0]).toMatchObject({ rolls: [3], total: 3 })
    expect(result.beams[2].damage[0].originalRolls).toBeUndefined()
})

test('eldritch slice: spell picker excludes Eldritch Blast even when every other offered spell is known', () => {
    const SpellModal = load(path.resolve(__dirname, '../spellmodal/SpellModal.tsx')).default
    const catalog = load(path.resolve(__dirname, '../../utilities/spells_updated.json'))
    let renderer
    act(() => { renderer = create(React.createElement(SpellModal, { isOpen: true, setIsOpen: () => {}, addSpell: () => {},
        playerSpells: catalog.filter((known) => known.name !== 'Eldritch Blast'), playerLevel: 20, type: 'mage' })) })
    expect(renderer.root.findAllByProps({ className: 'spell-choice-name' })).toHaveLength(0)
    act(() => renderer.unmount())
})

test('eldritch slice: casting UI shows separate beam results and stack-based rules', () => {
    const mage = rules.grantFeatureSpells(character(['Eldritch Connection', 'Eldritch Connection', 'Agonizing Blast']))
    let renderer
    act(() => { renderer = create(React.createElement(SpellBook, { character: mage, spells: mage.spells, isOpen: true,
        setIsOpen: () => {}, setCharacter: () => {}, saveCharacter: () => {} })) })
    expect(renderer.root.findByProps({ className: 'spell-description' }).props.dangerouslySetInnerHTML.__html).toContain('Fire 2 beams')
    act(() => renderer.root.findAllByType('button').find((button) => String(button.props.children).startsWith('Cast')).props.onClick())
    const rendered = textContent(renderer.toJSON())
    expect(rendered).toContain('Eldritch Blast beam 1 of 2')
    expect(rendered).toContain('Eldritch Blast beam 2 of 2')
    expect(renderer.root.findAllByProps({ className: 'roll-tohit' }).length
        + renderer.root.findAllByProps({ className: 'roll-tohit crit' }).length
        + renderer.root.findAllByProps({ className: 'roll-tohit fumble' }).length).toBe(2)
    act(() => renderer.unmount())
})

test('eldritch slice: character loads migrate invocations and adding the root grants Eldritch Blast', () => {
    const { MemoryRouter, Routes, Route } = require('react-router-dom')
    const CharacterPage = load(path.resolve(__dirname, '../../pages/Character/Character.tsx')).default
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    const previousStorage = global.localStorage
    global.localStorage = { getItem: () => '{}', setItem: jest.fn() }
    const legacy = character(['Eldritch Invocations'])
    const updates = []
    let renderer
    try {
        act(() => { renderer = create(React.createElement(MemoryRouter, {
            initialEntries: ['/character/Hybrid/test'], future: { v7_startTransition: true, v7_relativeSplatPath: true },
        }, React.createElement(Routes, null, React.createElement(Route, { path: '/character/:type/:id',
            element: React.createElement(CharacterPage, { character: legacy, setCharacter: (next) => updates.push(next),
                characters: { test: legacy }, getCharacters: () => {} }),
        })))) })
        expect(updates).toHaveLength(2)
        for (const update of updates) {
            expect(update.features[0].name).toBe('Eldritch Connection')
            expect(update.spells.map((known) => known.name)).toEqual(['Eldritch Blast'])
        }
        act(() => renderer.root.findByType(FeatureModal).props.addFeature(features.find((feature) => feature.name === 'Eldritch Connection')))
        expect(updates.at(-1).spells.map((known) => known.name)).toEqual(['Eldritch Blast'])
        expect(JSON.parse(global.localStorage.setItem.mock.calls[0][1]).test.spells[0].name).toBe('Eldritch Blast')
    } finally {
        if (renderer) act(() => renderer.unmount())
        global.localStorage = previousStorage
    }
})
