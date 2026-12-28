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

const { rollFeatureChoices, rollSpellChoices } = load(path.resolve(__dirname, '../../utilities/levelPicks.ts'))
const rules = load(path.resolve(__dirname, '../../utilities/rules.ts'))
const features = load(path.resolve(__dirname, '../../utilities/features.ts')).default
const DerivedStats = load(path.resolve(__dirname, 'DerivedStats.tsx')).default
const SpellBook = load(path.resolve(__dirname, '../spellbook/SpellBook.tsx')).default
const RollResult = load(path.resolve(__dirname, '../RollResult/RollResult.tsx')).default
const Resources = load(path.resolve(__dirname, '../Resources/Resources.tsx')).default
const InventoryModal = load(path.resolve(__dirname, '../InventoryModal/InventoryModal.tsx')).default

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

test.each([1, 2])('feature upgrades: picker previews the next rank with %i owned copies', (count) => {
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    const feature = features.find((feature) => feature.name === 'Extra Attack')
    const current = character(Array.from({ length: count }, () => feature.name))
    const addFeature = jest.fn()
    let renderer
    try {
        act(() => { renderer = create(React.createElement(FeatureModal, { isOpen: true, setIsOpen: () => {},
            addFeature, choices: rollFeatureChoices(current, [feature]), character: current })) })
        expect(textContent(renderer.root.findByProps({ className: 'choice-upgrade' }))).toBe(`Upgrade: rank ${count} → ${count + 1}`)
        const next = `You can attack ${count + 2} times, instead of once, whenever you take the Attack action on your turn.`
        const previous = `Currently: You can attack ${count + 1} times, instead of once, whenever you take the Attack action on your turn.`
        expect(textContent(renderer.root.findByProps({ className: 'choice-desc' }))).toBe(next + previous)
        expect(textContent(renderer.root.findByProps({ className: 'choice-current' }))).toBe(previous)
        const button = renderer.root.findByProps({ className: 'choice-btn' })
        expect(textContent(button)).toBe('Upgrade')
        act(() => button.props.onClick())
        expect(addFeature).toHaveBeenCalledWith(feature)
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})

test.each(['Extra Attack', 'Danger Sense'])('feature upgrades: unowned %s remains a new choice', (name) => {
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    const feature = features.find((feature) => feature.name === name)
    const current = character()
    let renderer
    try {
        act(() => { renderer = create(React.createElement(FeatureModal, { isOpen: true, setIsOpen: () => {},
            addFeature: () => {}, choices: rollFeatureChoices(current, [feature]), character: current })) })
        expect(renderer.root.findAllByProps({ className: 'choice-upgrade' })).toHaveLength(0)
        expect(renderer.root.findAllByProps({ className: 'choice-current' })).toHaveLength(0)
        expect(textContent(renderer.root.findByProps({ className: 'choice-btn' }))).toBe('Choose')
        expect(textContent(renderer.root.findByProps({ className: 'choice-desc' }))).toBe(name === 'Extra Attack'
            ? 'You can attack 2 times, instead of once, whenever you take the Attack action on your turn.' : feature.description)
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})

test('feature upgrades: feature history shows the rank at each repeated pick', () => {
    const FeaturesListModal = load(path.resolve(__dirname, '../featureslist/FeaturesListModal.tsx')).default
    const current = character()
    current.features = ['Extra Attack', 'Danger Sense', 'Extra Attack', 'Extra Attack']
        .map((name) => features.find((feature) => feature.name === name))
    let renderer
    try {
        act(() => { renderer = create(React.createElement(FeaturesListModal, { isOpen: true, onClose: () => {},
            character: current, levelUp: () => {} })) })
        expect(renderer.root.findAllByType('summary').map(textContent)).toEqual([
            'Level 1Extra Attack (rank 1)', 'Level 2Danger Sense', 'Level 3Extra Attack (rank 2)', 'Level 4Extra Attack (rank 3)',
        ])
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})


function mountControlled(Component, initial, extras = {}) {
    const saved = []
    function Harness() {
        const [current, setCurrent] = React.useState(initial)
        return React.createElement(Component, { character: current, spells: current.spells, isOpen: true,
            setIsOpen: () => {}, setCharacter: setCurrent, saveCharacter: (next) => saved.push(next), ...extras })
    }
    let renderer
    act(() => { renderer = create(React.createElement(Harness)) })
    return { renderer, saved }
}

const spell = { name: 'Test spell', level: 0, description: [], higherLevel: [], damage: [{ dice: '3d6', type: 'fire' }] }

test('advantage keeps the higher natural and resolves criticals and misses from that die', () => {
    expect(rules.rollD20(5, 0, sequence([0, 0.99]), true)).toEqual({
        natural: 20, naturals: [1, 20], advantage: true, bonus: 5, total: 25, crit: true, fumble: false,
    })
})

test('turn rules: catalog on-hit options are once per turn except maneuvers', () => {
    for (const feature of features.filter((entry) => entry.attackOption?.timing === 'onHit')) {
        const maneuver = [feature.dependency, ...feature.dependencyAnyOf ?? []]
            .some((dependency) => ['Martial Adept', 'Superior Technique'].includes(dependency))
        expect(feature.attackOption.oncePerTurn).toBe(!maneuver)
        if (!maneuver) expect(feature.description).toMatch(/once per turn/i)
    }
    expect(features.find((feature) => feature.name === 'Two-Weapon Fighting').bonusAttack).toBeUndefined()
})

test('turn rules: maneuvers remain available on other hits with one maneuver per attack', () => {
    const fighter = character(['Martial Adept', 'Superior Technique', 'Trip Attack', 'Disarming Attack', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, () => 0.5)
    const applied = rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Trip Attack' }, () => 0.5)
    expect(rules.onHitOptions(applied.character, applied.results, 0).map((entry) => entry.feature)).toEqual(['Disarming Attack', 'Trip Attack'])
    expect(rules.onHitOptions(applied.character, applied.results, 1)).toEqual([])
    const second = rules.applyOnHitOption(applied.character, applied.results, 0, { feature: 'Trip Attack' }, () => 0.5)
    expect(second.results.map((result) => result.damage[1].label)).toEqual(['Trip Attack', 'Trip Attack'])
    expect(second.character.poolsUsed['Superiority Dice']).toBe(2)
})

test.each(['Divine Smite', 'Stunning Strike'])('turn rules: %s is hidden across a roll after use despite remaining resources', (feature) => {
    const current = character(['Ki', feature, 'Extra Attack'])
    const applied = rules.applyOnHitOption(current, rules.rollAttacks(current, () => 0.5), 1, { feature }, () => 0.5)
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    expect(rules.onHitOptions(applied.character, rules.rollAttacks(applied.character, () => 0.5), 0)).toHaveLength(1)
})

test.each(['Sneak Attack', 'Divine Strike', 'Divine Fury'])('turn rules: %s is optional, hidden on natural one, and doubled on a critical hit', (feature) => {
    const current = character([feature, 'Extra Attack'])
    const rolled = rules.rollAttacks(current, sequence([0, 0.99, 0.5, 0.5]))
    expect(rules.onHitOptions(current, rolled, 0)).toEqual([])
    expect(rolled[1].damage).toHaveLength(1)
    const applied = rules.applyOnHitOption(current, rolled, 1, { feature }, () => 0.5)
    expect(applied.results[1].damage[1].rolls).toHaveLength(2)
    expect(applied.results[1].damage[1].condition).toBeUndefined()
})

test('turn rules: attack UI offers two Sneak Attack buttons and applies the selected later hit', () => {
    const { renderer, saved } = mountControlled(DerivedStats, character(['Sneak Attack', 'Extra Attack']), { canCast: false })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    try {
        act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
        const buttons = renderer.root.findAllByType('button').filter((button) => textContent(button) === 'Sneak Attack')
        expect(buttons).toHaveLength(2)
        expect(textContent(renderer.toJSON())).toMatch(/Requires a finesse or ranged weapon.*Advantage, or an ally/)
        act(() => buttons[1].props.onClick())
        expect(renderer.root.findAllByType('button').filter((button) => textContent(button) === 'Sneak Attack')).toHaveLength(0)
        expect(renderer.root.findAllByType(RollResult)[0].props.result.damage).toHaveLength(1)
        expect(renderer.root.findAllByType(RollResult)[1].props.result.damage[1]).toMatchObject({ label: 'Sneak Attack', total: 4 })
        expect(saved.at(-1).currentSpellPoints).toBe(30)
    } finally {
        random.mockRestore()
        act(() => renderer.unmount())
    }
})

test('turn rules: Single attack rolls once with Extra Attack and resets once-per-turn options on each press', () => {
    const { renderer } = mountControlled(DerivedStats, character(['Extra Attack', 'Extra Attack', 'Sneak Attack']), { canCast: false })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    try {
        const single = () => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Single attack')
        expect(textContent(renderer.root.findByProps({ className: 'attack-button' }))).toBe('Attack (×3)')
        act(() => single().props.onClick())
        expect(renderer.root.findAllByType(RollResult)).toHaveLength(1)
        const sneak = () => renderer.root.findAllByType('button').filter((button) => textContent(button) === 'Sneak Attack')
        act(() => sneak()[0].props.onClick())
        expect(sneak()).toHaveLength(0)
        act(() => single().props.onClick())
        expect(renderer.root.findAllByType(RollResult)).toHaveLength(1)
        expect(sneak()).toHaveLength(1)
    } finally {
        random.mockRestore()
        act(() => renderer.unmount())
    }
})

test.each([
    [[], 14, 0, 3],
    [['Two-Weapon Fighting'], 14, 2, 5],
    [[], 8, -1, 2],
])('turn rules: off-hand UI with features %j and Physical %i applies bonus %i', (names, physical, bonus, total) => {
    const current = character([...names, 'Extra Attack', 'Sneak Attack'], 'Light, Finesse')
    current.stats.physical = physical
    current.inventory.push({ ...current.inventory[0], id: 'off', name: 'Off-hand dagger', damage: '1d4 Piercing' })
    current.equipped.offHand = 'off'
    const { renderer } = mountControlled(DerivedStats, current, { canCast: false })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    try {
        const button = () => renderer.root.findAllByType('button').find((entry) => textContent(entry) === 'Off-hand attack')
        expect(button().props.disabled).toBe(false)
        act(() => button().props.onClick())
        expect(renderer.root.findAllByType(RollResult)).toHaveLength(1)
        expect(renderer.root.findByType(RollResult).props.result.damage[0]).toMatchObject({ label: 'Off-hand dagger', bonus, total })
        const sneak = () => renderer.root.findAllByType('button').filter((entry) => textContent(entry) === 'Sneak Attack')
        expect(sneak()).toHaveLength(1)
        act(() => sneak()[0].props.onClick())
        act(() => button().props.onClick())
        expect(sneak()).toHaveLength(1)
    } finally {
        random.mockRestore()
        act(() => renderer.unmount())
    }
})

test.each([
    [[], 'Light, Finesse', 'Light, Finesse', true],
    [[], 'Finesse', 'Finesse', false],
    [['Dual Wielder'], 'Finesse', 'Versatile (1d10)', true],
    [['Dual Wielder'], 'Two-Handed', 'Light', false],
    [['Dual Wielder'], 'Light', 'Two-Handed', false],
    [['Dual Wielder'], 'Light, Ranged', 'Light', false],
    [['Dual Wielder'], 'Light', 'Light, Ammunition', false],
    [[], 'Light', null, false],
])('turn rules: off-hand eligibility with %j, main %s, off %s is %s', (names, main, off, eligible) => {
    const current = character(names, main)
    if (off !== null) {
        current.inventory.push({ ...current.inventory[0], id: 'off', name: 'Off-hand weapon', properties: off })
        current.equipped.offHand = 'off'
    }
    expect(rules.bonusAttacks(current).some((entry) => entry.attack.label === 'Off-hand attack')).toBe(eligible)
    const { renderer } = mountControlled(DerivedStats, current, { canCast: false })
    try {
        expect(renderer.root.findAllByType('button').some((button) => textContent(button) === 'Off-hand attack')).toBe(eligible)
    } finally {
        act(() => renderer.unmount())
    }
})

test('legacy feature copies resolve current options; heavy options exclude ranged weapons', () => {
    const old = character(['Reckless Attack', 'Great Weapon Master', 'Divine Smite'], 'Heavy')
    old.activeToggles = ['Reckless Attack', 'Great Weapon Master']
    expect(rules.attackOptions(old).map((entry) => entry.feature)).toEqual(['Reckless Attack', 'Great Weapon Master', 'Divine Smite'])
    expect(rules.derivedStats(old).attack).toBe(5)
    old.inventory[0].properties = 'Heavy, Ammunition'
    expect(rules.attackOptions(old)).toEqual([])
})

test('turn rules: Sneak Attack is a free button on each eligible hit and applies to attack two', () => {
    const rogue = character(['Sneak Attack', 'Sneak Attack', 'Extra Attack'])
    const normal = rules.rollAttacks(rogue, () => 0.5)
    const advantaged = rules.rollAttacks(rogue, { advantage: true }, () => 0.5)
    for (const result of [...normal, ...advantaged]) expect(result.damage).toHaveLength(1)
    for (const index of [0, 1]) {
        expect(rules.onHitOptions(rogue, normal, index)[0]).toMatchObject({ feature: 'Sneak Attack',
            option: { oncePerTurn: true, reminder: expect.stringMatching(/finesse or ranged.*Advantage, or an ally/) } })
    }
    const applied = rules.applyOnHitOption(rogue, normal, 1, { feature: 'Sneak Attack' }, () => 0.5)
    expect(applied.results[1].damage[1]).toMatchObject({ label: 'Sneak Attack', expression: '2d6 Slashing', total: 8 })
    expect(applied.results[1].damage[1].condition).toBeUndefined()
    expect(applied.results[0]).toEqual(normal[0])
    expect(applied.character.currentSpellPoints).toBe(rogue.currentSpellPoints)
    expect(applied.character.poolsUsed).toEqual({})
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    expect(rules.onHitOptions(applied.character, applied.results, 1)).toEqual([])
    expect(rules.applyOnHitOption(applied.character, applied.results, 0, { feature: 'Sneak Attack' })).toBeNull()
    expect(rules.onHitOptions(applied.character, rules.rollAttacks(applied.character, () => 0.5), 0)).toHaveLength(1)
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

test('approved rules: Smite is paid on the chosen critical hit and caps at 5d8', () => {
    const paladin = character(['Divine Smite', 'Extra Attack'])
    const rolled = rules.rollAttacks(paladin, { options: [{ feature: 'Divine Smite', level: 5 }] }, () => 0.99)
    expect(rolled.every((result) => result.damage.length === 1)).toBe(true)
    const applied = rules.applyOnHitOption(paladin, rolled, 1, { feature: 'Divine Smite', level: 5 }, () => 0.99)
    expect(applied.results[1].damage[1]).toMatchObject({ expression: '10d8 radiant', total: 80 })
    expect(applied.results[1].reminders.join(' ')).toMatch(/undead or fiends/)
    expect(applied.character.currentSpellPoints).toBe(23)
    expect(applied.results[0]).toEqual(rolled[0])
    expect(paladin.currentSpellPoints).toBe(30)
})

test('approved rules: Savage Attacker rerolls a chosen attack and is then hidden across the press', () => {
    const fighter = character(['Savage Attacker', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, {}, sequence([0.5, 0, 0.5, 0.25]))
    const applied = rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Savage Attacker' }, () => 0.99)
    expect(applied.results[1].damage[0]).toMatchObject({ rolls: [8], total: 10, rerolled: { rolls: [3], total: 5 } })
    expect(applied.results[0].damage[0]).toMatchObject({ rolls: [1], total: 3 })
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    expect(rules.applyOnHitOption(applied.character, applied.results, 0, { feature: 'Savage Attacker' })).toBeNull()
})

test('maneuvers: Trip Attack pays and adds its scaling die to any selected hit', () => {
    const fighter = character(['Martial Adept', 'Trip Attack', 'Improved Superiority Dice', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, () => 0.5)
    const applied = rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Trip Attack' }, () => 0.5)
    expect(applied.results[1].damage[1].expression).toBe('1d8 Slashing')
    expect(applied.results[1].reminders.join(' ')).toContain('Physical save or falls prone')
    expect(applied.results[1].reminders.join(' ')).toContain('Save DC = 8 + proficiency bonus + Physical modifier.')
    expect(applied.results[0].damage).toHaveLength(1)
    expect(applied.character.poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(fighter.poolsUsed).toBeUndefined()
    expect(rules.applyOnHitOption(applied.character, applied.results, 0, { feature: 'Trip Attack' })).toBeNull()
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

test('approved rules: on-hit costs affect a chosen later hit while pre-roll options affect every attack', () => {
    const fighter = character(['Ki', 'Stunning Strike', 'Divine Smite', 'Reckless Attack', 'Great Weapon Master', 'Extra Attack', 'Extra Attack'], 'Heavy')
    fighter.currentSpellPoints = 2
    fighter.poolsUsed = { Ki: 4 }
    const rolled = rules.rollAttacks(fighter, { options: [{ feature: 'Reckless Attack' }, { feature: 'Great Weapon Master' }] }, () => 0.5)
    expect(rolled).toHaveLength(3)
    for (const result of rolled) {
        expect(result.toHit).toMatchObject({ advantage: true, bonus: 0 })
        expect(result.damage).toHaveLength(1)
        expect(result.damage[0].total).toBe(17)
    }
    const smite = rules.applyOnHitOption(fighter, rolled, 2, { feature: 'Divine Smite', level: 1 }, () => 0.5)
    const stun = rules.applyOnHitOption(smite.character, smite.results, 2, { feature: 'Stunning Strike' })
    expect(stun.results[2].damage[1].expression).toBe('2d8 radiant')
    expect(stun.results[2].reminders.join(' ')).toContain('Stunning Strike:')
    expect(stun.results[0].damage).toHaveLength(1)
    expect(stun.character).toMatchObject({ currentSpellPoints: 0, poolsUsed: { Ki: 5 } })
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

test('approved rules: Fire Strike adds damage to a chosen hit once per press and pays one use', () => {
    const fighter = character(['Fire Strike', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, () => 0.5)
    const applied = rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Fire Strike' }, () => 0.5)
    expect(applied.results[1].damage[1]).toMatchObject({ label: 'Fire Strike', expression: '1d10 fire', total: 6 })
    expect(applied.results[1].reminders.join(' ')).toContain('Only on a melee or thrown weapon hit, once per turn.')
    expect(applied.results[0].damage).toHaveLength(1)
    expect(applied.character.poolsUsed).toEqual({ 'Fire Strike uses': 1 })
    expect(rules.featurePools(applied.character)[0]).toMatchObject({ max: 3, remaining: 2 })
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    expect(rules.onHitOptions(applied.character, rules.rollAttacks(applied.character, () => 0.5), 0)).toHaveLength(1)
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

test('approved rules: attack UI offers Smite levels on results and saves only when the hit is declared', () => {
    const paladin = character(['Divine Smite', 'Extra Attack'])
    paladin.currentSpellPoints = 5
    const { renderer, saved } = mountControlled(DerivedStats, paladin, { canCast: true })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    random.mockRestore()
    expect(saved[0].currentSpellPoints).toBe(5)
    expect(renderer.root.findAllByType('select')).toHaveLength(2)
    act(() => renderer.root.findAllByType('select')[1].props.onChange({ target: { value: '3' } }))
    expect(saved).toHaveLength(1)
    const smite = renderer.root.findAllByType('button').find((button) => textContent(button).includes('Divine Smite (5 Spell Points)'))
    act(() => smite.props.onClick())
    expect(saved[1].currentSpellPoints).toBe(0)
    expect(renderer.root.findAllByType('select')).toHaveLength(0)
    expect(renderer.root.findAllByType(RollResult)[1].props.result.damage[1].label).toBe('Divine Smite')
    act(() => renderer.unmount())
})

test('maneuvers: result buttons spend a maneuver die and vanish when unaffordable', () => {
    const { renderer, saved } = mountControlled(DerivedStats, character(['Martial Adept', 'Trip Attack', 'Extra Attack']), { canCast: false })
    expect(renderer.root.findAllByType('input')).toHaveLength(1)
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    const maneuvers = renderer.root.findAllByType('button').filter((button) => textContent(button).includes('Trip Attack'))
    expect(maneuvers).toHaveLength(2)
    act(() => maneuvers[1].props.onClick())
    random.mockRestore()
    expect(saved[1].poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(renderer.root.findAllByType('button').filter((button) => textContent(button).includes('Trip Attack'))).toHaveLength(0)
    expect(renderer.root.findAllByType(RollResult)[1].props.result.damage[1].label).toBe('Trip Attack')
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

test('approved rules: roll results display advantage and the declared Savage Attacker reroll', () => {
    const fighter = character(['Savage Attacker'])
    const rolled = rules.rollAttacks(fighter, { advantage: true }, sequence([0.1, 0.5, 0]))
    const applied = rules.applyOnHitOption(fighter, rolled, 0, { feature: 'Savage Attacker' }, () => 0.99)
    let renderer
    act(() => { renderer = create(React.createElement(RollResult, { result: applied.results[0], onClose: () => {} })) })
    expect(textContent(renderer.toJSON())).toContain('2d20 [3, 11], keep 11')
    expect(textContent(renderer.toJSON())).toContain('Kept higher: [8] = 10; other roll [1] = 3')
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

test('approved rules: Chemical Mastery grants separate free casts with paid casting still available', () => {
    const mage = character(['Chemical Mastery'])
    mage.currentSpellPoints = 0
    expect(rules.featureSpells(mage).map((spell) => spell.name)).toEqual(['Greater Restoration', 'Heal'])
    const { renderer, saved } = mountControlled(SpellBook, mage)
    let restoration = renderer.root.findAllByProps({ className: 'spell' })[0]
    expect(restoration.findAllByType('button')[0].props.disabled).toBe(true)
    expect(restoration.findAllByType('button')[1].props.disabled).toBe(false)
    act(() => restoration.findAllByType('button')[1].props.onClick())
    expect(saved[0]).toMatchObject({ currentSpellPoints: 0, poolsUsed: { 'Chemical Mastery: Greater Restoration': 1 }, spellSlotsUsed: {} })
    restoration = renderer.root.findAllByProps({ className: 'spell' })[0]
    expect(textContent(restoration)).toContain('Cast free (0 left)')
    expect(restoration.findAllByType('button')[1].props.disabled).toBe(true)
    const heal = renderer.root.findAllByProps({ className: 'spell' })[1]
    expect(heal.findAllByType('button')[1].props.disabled).toBe(false)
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
    const toggle = renderer.root.findByProps({ 'aria-label': 'Use Event Horizon' })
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

test('approved rules: Eldritch Smite applies uncapped critical dice to the selected hit once per press', () => {
    const fighter = character(['Eldritch Smite', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, () => 0.99)
    const applied = rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Eldritch Smite', level: 5 }, () => 0.99)
    expect(applied.results[1].damage[1]).toMatchObject({ expression: '12d8 force', total: 96 })
    expect(applied.results[0].damage).toHaveLength(1)
    expect(applied.results[1].reminders.join(' ')).toMatch(/pact weapon.*once per turn.*prone/)
    expect(applied.character.currentSpellPoints).toBe(23)
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    fighter.currentSpellPoints = 6
    expect(rules.applyOnHitOption(fighter, rolled, 1, { feature: 'Eldritch Smite', level: 5 })).toBeNull()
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

test('approved rules: catalog-backed invocations grant free spells and missing spells retain counters', () => {
    const converted = ['Armor of Shadows', 'Ascendant Step', 'Beast Speech', 'Bewitching Whispers', 'Chains of Carceri',
        'Dreadful Word', 'Far Scribe', 'Fiendish Vigor', 'Gift of the Depths', 'Master of Myriad Forms',
        'Minions of Chaos', 'Mire the Mind', 'Misty Visions', 'Otherworldly Leap', 'Sculptor of Flesh',
        'Shroud of Shadow', 'Sign of Ill Omen', 'Thief of Five Fates', "Trickster's Escape", 'Undying Servitude',
        'Visions of Distant Realms', 'Whispers of the Grave']
    for (const name of converted) {
        const mage = character([name])
        const granted = rules.featureSpells(mage)
        expect(granted).toHaveLength(1)
        expect(rules.featurePools(mage)).toEqual([])
        expect(rules.freeSpellCasts(mage, granted[0])[0].remaining).toBe(1)
        expect(rules.freeSpellCasts(rules.payFreeSpellCast(mage, granted[0]), granted[0])[0].remaining).toBe(0)
    }
    for (const name of ['Eldritch Sight', 'Mask of Many Faces']) {
        expect(rules.featurePools(character([name]))[0]).toMatchObject({ resource: name, max: 1, recharge: 'long' })
    }
    const mage = character(['Armor of Shadows'])
    mage.currentSpellPoints = 0
    const { renderer, saved } = mountControlled(SpellBook, mage)
    act(() => renderer.root.findAllByType('button').find((button) => textContent(button).startsWith('Cast free')).props.onClick())
    expect(saved[0]).toMatchObject({ currentSpellPoints: 0, poolsUsed: { 'Armor of Shadows: Mage Armor': 1 }, spellSlotsUsed: {} })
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

test('maneuvers: Superior Technique adds a short-rest die for its chosen maneuver', () => {
    const fighter = character(['Superior Technique', 'Trip Attack'])
    expect(rules.featurePools(fighter)[0]).toMatchObject({ resource: 'Superiority Dice', max: 1, recharge: 'short' })
    const applied = rules.applyOnHitOption(fighter, rules.rollAttacks(fighter, () => 0.5), 0, { feature: 'Trip Attack' }, () => 0.5)
    expect(applied.results[0].damage[1].expression).toBe('1d6 Slashing')
    expect(applied.character.poolsUsed).toEqual({ 'Superiority Dice': 1 })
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
        choices: rollSpellChoices({ spells: catalog.filter((known) => known.name !== 'Eldritch Blast'), level: 20 }, 'Mage') })) })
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

test('maneuvers: every attack option has an explicit timing classification', () => {
    const timing = Object.fromEntries(features.filter((feature) => feature.attackOption).map((feature) => [feature.name, feature.attackOption.timing]))
    expect(timing).toEqual({
        'Reckless Attack': 'before', 'Stunning Strike': 'onHit',
        'Savage Attacker': 'onHit', 'Great Weapon Master': 'before', 'Infectious Fury': 'onHit',
        'Raging Storm': 'onHit', 'Totemic Attunement': 'onHit', 'Arcane Jolt': 'onHit', 'Blade Flourish': 'onHit',
        'Divine Smite': 'onHit', 'Eldritch Smite': 'onHit',
        'Disarming Attack': 'onHit', 'Distracting Strike': 'onHit', 'Goading Attack': 'onHit',
        'Grappling Strike': 'onHit', 'Lunging Attack': 'before', 'Maneuvering Attack': 'onHit',
        'Menacing Attack': 'onHit', 'Precision Attack': 'before', 'Pushing Attack': 'onHit',
        'Sweeping Attack': 'onHit', 'Trip Attack': 'onHit',
        'Fire Strike': 'onHit', 'Frost Strike': 'onHit', 'Hill Strike': 'onHit', 'Stone Strike': 'onHit',
        'Storm Strike': 'onHit', 'Cloud Strike': 'onHit', 'Ember of the Fire Giant': 'before', 'Violent Attraction': 'onHit', 'Infiltrator Model': 'onHit',
    })
})

test('approved rules: natural ones and spell results never offer weapon on-hit options', () => {
    const fighter = character(['Divine Smite', 'Extra Attack'])
    const rolled = rules.rollAttacks(fighter, sequence([0, 0.5, 0.5]))
    expect(rules.onHitOptions(fighter, rolled, 0)).toEqual([])
    expect(rules.applyOnHitOption(fighter, rolled, 0, { feature: 'Divine Smite' })).toBeNull()
    expect(rules.onHitOptions(fighter, rolled, 1).map((entry) => entry.feature)).toEqual(['Divine Smite'])
    expect(rules.onHitOptions(fighter, [rules.rollSpell(fighter, { ...spell, attack: 'melee' }, () => 0.5)], 0)).toEqual([])
    const { renderer } = mountControlled(DerivedStats, fighter, { canCast: true })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0)
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    random.mockRestore()
    expect(renderer.root.findAllByType('select')).toHaveLength(0)
    act(() => renderer.unmount())
})

test('approved rules: dismissing a spent once-per-turn result does not restore the option on other attacks', () => {
    const { renderer } = mountControlled(DerivedStats, character(['Savage Attacker', 'Extra Attack']), { canCast: false })
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    act(() => renderer.root.findByProps({ className: 'attack-button' }).props.onClick())
    act(() => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Savage Attacker').props.onClick())
    act(() => renderer.root.findAllByProps({ 'aria-label': 'Dismiss roll' })[0].props.onClick())
    random.mockRestore()
    expect(renderer.root.findAllByType(RollResult)).toHaveLength(1)
    expect(renderer.root.findAllByType('button').some((button) => textContent(button) === 'Savage Attacker')).toBe(false)
    act(() => renderer.unmount())
})

test('approved rules: Ember stays pre-roll and replaces exactly one attack', () => {
    const fighter = character(['Ember of the Fire Giant', 'Extra Attack'])
    const results = rules.rollAttacks(fighter, { options: [{ feature: 'Ember of the Fire Giant' }] }, () => 0.5)
    expect(results[0].toHit).toBeUndefined()
    expect(results[0].damage[0]).toMatchObject({ total: 8, expression: '1d8+3 fire' })
    expect(results[1].toHit.total).toBe(16)
    expect(rules.payAttackOptions(fighter, [{ feature: 'Ember of the Fire Giant' }]).poolsUsed).toEqual({ 'Ember of the Fire Giant uses': 1 })
    expect(rules.onHitOptions(fighter, results, 0)).toEqual([])
})

test('turn rules: a single weapon attack retains advantage and offers critical Sneak Attack with Extra Attack', () => {
    const fighter = character(['Extra Attack', 'Extra Attack', 'Sneak Attack', 'Divine Smite'])
    const result = rules.rollSingleAttack(fighter, { advantage: true }, () => 0.99)
    expect(result.toHit).toMatchObject({ natural: 20, naturals: [20, 20], bonus: 5, crit: true })
    expect(result.damage[0]).toMatchObject({ expression: '2d8+2 Slashing', total: 18 })
    expect(result.damage).toHaveLength(1)
    expect(result.title).not.toMatch(/of 3/)
    expect(rules.onHitOptions(fighter, [result], 0).map((entry) => entry.feature)).toEqual(['Sneak Attack', 'Divine Smite'])
    const applied = rules.applyOnHitOption(fighter, [result], 0, { feature: 'Sneak Attack' }, () => 0.5)
    expect(applied.results[0].damage[1]).toMatchObject({ label: 'Sneak Attack', expression: '2d6 Slashing', total: 8 })
    expect(applied.results[0].damage[1].condition).toBeUndefined()
})

test('approved rules: follow-up features distinguish cantrips from spells and upgrades have no level gates', () => {
    const leveled = { ...spell, level: 1 }
    const war = character(['War Magic'])
    expect(rules.followUpAttack(war, spell)).toMatchObject({ after: 'cantrip', label: 'Bonus weapon attack' })
    expect(rules.followUpAttack(war, leveled)).toBeUndefined()
    war.level = 1
    war.features.push({ name: 'Improved War Magic' })
    expect(rules.followUpAttack(war, leveled)).toMatchObject({ after: 'spell' })
    expect(rules.followUpAttack(character(['Battle Magic']), leveled)).toMatchObject({ after: 'spell' })
    expect(rules.followUpAttack(character(), spell)).toBeUndefined()
    for (const name of ['War Magic', 'Improved War Magic', 'Battle Magic']) {
        expect(features.find((feature) => feature.name === name).description).not.toMatch(/level 7|level 18/)
    }
})

test('approved rules: a spell cast exposes one bonus attack with advantage and declared-hit costs', () => {
    const mage = character(['War Magic', 'Extra Attack', 'Divine Smite'])
    mage.spells = [spell]
    const { renderer, saved } = mountControlled(SpellBook, mage)
    const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
    act(() => renderer.root.findAllByType('button').find((button) => textContent(button).startsWith('Cast (')).props.onClick())
    const bonus = renderer.root.findAllByType('button').find((button) => textContent(button) === 'Bonus weapon attack')
    expect(bonus.props.disabled).toBe(false)
    act(() => renderer.root.findByType('input').props.onChange({ target: { checked: true } }))
    act(() => bonus.props.onClick())
    expect(renderer.root.findAllByType(RollResult)).toHaveLength(2)
    expect(renderer.root.findAllByType(RollResult)[1].props.result.toHit.advantage).toBe(true)
    expect(renderer.root.findAllByType('button').find((button) => textContent(button) === 'Bonus weapon attack').props.disabled).toBe(true)
    act(() => renderer.root.findAllByType('button').find((button) => textContent(button).includes('Divine Smite')).props.onClick())
    random.mockRestore()
    expect(saved[1].currentSpellPoints).toBe(28)
    act(() => renderer.unmount())
})

test('turn rules: Polearm Master off-hand and psychic bonus attacks use their own weapon dice', () => {
    const polearm = character(['Polearm Master', 'Extra Attack'])
    polearm.inventory[0].name = 'Quarterstaff'
    polearm.inventory[0].properties = 'Versatile (1d10)'
    const butt = rules.bonusAttacks(polearm)[0]
    expect(butt.attack.label).toBe('Polearm butt-end attack')
    expect(rules.rollSingleAttack(butt.character, {}, () => 0.5).damage[0]).toMatchObject({ expression: '1d4+2 Bludgeoning', total: 5 })
    expect(polearm.inventory[0].damage).toBe('1d8 Slashing')
    polearm.inventory[0].name = 'Dagger'
    expect(rules.bonusAttacks(polearm)).toEqual([])
    const dual = character(['Two-Weapon Fighting', 'Divine Smite'], 'Light, Finesse')
    dual.inventory.push({ ...dual.inventory[0], id: 'off', name: 'Off-hand dagger', damage: '1d4 Piercing' })
    dual.equipped.offHand = 'off'
    const off = rules.bonusAttacks(dual)[0]
    const rolled = rules.rollSingleAttack(off.character, {}, () => 0.5)
    expect(rolled.damage[0]).toMatchObject({ label: 'Off-hand dagger', expression: '1d4+2 Piercing' })
    expect(rules.applyOnHitOption(dual, [rolled], 0, { feature: 'Divine Smite' }, () => 0.5).results[0].damage[1].expression).toBe('2d8 radiant')
    const psychic = rules.bonusAttacks(character(['Psychic Blades']))[0]
    expect(rules.rollSingleAttack(psychic.character, {}, () => 0.5).damage[0].expression).toBe('1d4+2 Psychic')
    dual.features = [{ name: 'Psychic Blades' }]
    expect(rules.bonusAttacks(dual).map((entry) => entry.attack.label)).toEqual(['Off-hand attack'])
})

test('approved rules: every catalog spell has its supplied school and legacy copies resolve school by name', () => {
    const catalog = load(path.resolve(__dirname, '../../utilities/spells_updated.json'))
    expect(catalog).toHaveLength(294)
    const schools = ['Abjuration', 'Conjuration', 'Divination', 'Enchantment', 'Evocation', 'Illusion', 'Necromancy', 'Transmutation']
    for (const entry of catalog) expect(schools).toContain(entry.school)
    expect(catalog.find((entry) => entry.name === 'Invisibility').school).toBe('Illusion')
    expect(rules.spellDefinition({ name: 'Misty Step' }).school).toBe('Conjuration')
})

test('approved rules: Fey and Shadow Touched raise Mental only on addition and record eligible spell choices', () => {
    for (const [name, granted, schools] of [
        ['Fey Touched', 'Misty Step', ['Divination', 'Enchantment']],
        ['Shadow Touched', 'Invisibility', ['Illusion', 'Necromancy']],
    ]) {
        const initial = character()
        initial.stats.mental = 19
        const picked = rules.gainFeature(initial, { name })
        expect(picked.stats.mental).toBe(20)
        expect(initial.stats.mental).toBe(19)
        expect(picked.spells.map((entry) => entry.name)).toEqual([granted])
        const restored = rules.grantFeatureSpells(JSON.parse(JSON.stringify(picked)))
        expect(restored.stats.mental).toBe(20)
        const pool = rules.featureSpellChoicePool(restored, name)
        expect(pool.length).toBeGreaterThan(0)
        expect(pool.every((entry) => entry.level === 1 && schools.includes(entry.school))).toBe(true)
        const chosen = rules.chooseFeatureSpell(restored, name, pool[0])
        expect(chosen.featureSpellChoices[name]).toEqual([pool[0].name])
        expect(chosen.spells.map((entry) => entry.name)).toEqual([granted, pool[0].name])
        expect(rules.freeSpellCasts(chosen, pool[0])[0].remaining).toBe(1)
        expect(rules.chooseFeatureSpell(chosen, name, pool[1] || pool[0])).toBeNull()
        expect(rules.chooseFeatureSpell(restored, name, spell)).toBeNull()
    }
    const aboveCap = character()
    aboveCap.stats.mental = 22
    expect(rules.gainFeature(aboveCap, { name: 'Fey Touched' }).stats.mental).toBe(22)
})

test('approved rules: the existing spell picker offers six eligible unknown spells or the smaller pool', () => {
    const SpellModal = load(path.resolve(__dirname, '../spellmodal/SpellModal.tsx')).default
    const mage = rules.gainFeature(character(), { name: 'Fey Touched' })
    const pool = rules.featureSpellChoicePool(mage, 'Fey Touched')
    expect(pool.length).toBeGreaterThanOrEqual(6)
    const picked = []
    let renderer
    act(() => { renderer = create(React.createElement(SpellModal, { isOpen: true, setIsOpen: () => {}, addSpell: (entry) => picked.push(entry),
        choices: rollSpellChoices({ ...mage, level: 1 }, pool) })) })
    const offered = renderer.root.findAllByProps({ className: 'spell-choice-name' }).map((node) => textContent(node))
    expect(offered).toHaveLength(6)
    expect(new Set(offered).size).toBe(6)
    expect(offered.every((name) => pool.some((entry) => entry.name === name))).toBe(true)
    act(() => renderer.root.findAllByType('button')[0].props.onClick())
    expect(picked[0].name).toBe(offered[0])
    act(() => renderer.unmount())
    act(() => { renderer = create(React.createElement(SpellModal, { isOpen: true, setIsOpen: () => {}, addSpell: () => {},
        choices: rollSpellChoices({ ...mage, spells: [pool[0]], level: 1 }, pool.slice(0, 3)) })) })
    expect(renderer.root.findAllByProps({ className: 'spell-choice-name' })).toHaveLength(2)
    act(() => renderer.unmount())
})

test('approved rules: granted spells have independent free casts paid casting and long-rest refresh', () => {
    let mage = rules.gainFeature(character(), { name: 'Fey Touched' })
    const choice = rules.featureSpellChoicePool(mage, 'Fey Touched')[0]
    mage = rules.chooseFeatureSpell(mage, 'Fey Touched', choice)
    const { renderer, saved } = mountControlled(SpellBook, mage)
    const misty = () => renderer.root.findAllByProps({ className: 'spell' }).find((node) => textContent(node).includes('Misty Step'))
    act(() => misty().findAllByType('button')[1].props.onClick())
    expect(saved[0].currentSpellPoints).toBe(30)
    expect(textContent(misty())).toContain('Cast free (0 left)')
    expect(misty().findAllByType('button')[1].props.disabled).toBe(true)
    expect(misty().findAllByType('button')[0].props.disabled).toBe(false)
    expect(rules.freeSpellCasts(saved[0], choice)[0].remaining).toBe(1)
    act(() => misty().findAllByType('button')[0].props.onClick())
    expect(saved[1].currentSpellPoints).toBe(27)
    expect(rules.freeSpellCasts({ ...saved[1], poolsUsed: {} }, mage.spells[0])[0].remaining).toBe(1)
    act(() => renderer.unmount())
})

test('approved rules: free-cast migration preserves old expenditure and differing feature limits', () => {
    const mage = character(['Armor of Shadows'])
    mage.poolsUsed = { 'Armor of Shadows': 1 }
    expect(rules.freeSpellCasts(mage, { name: 'Mage Armor' })[0].remaining).toBe(0)
    expect(rules.payFreeSpellCast(mage, { name: 'Mage Armor' })).toBeNull()
    const alchemist = character(['Restorative Reagents'])
    alchemist.poolsUsed = { 'Restorative Reagents': 1 }
    expect(rules.freeSpellCasts(alchemist, { name: 'Lesser Restoration' })[0].remaining).toBe(1)
    expect(rules.payFreeSpellCast(alchemist, { name: 'Lesser Restoration' }).poolsUsed['Restorative Reagents: Lesser Restoration']).toBe(2)
    const necromancer = character(['Undead Thralls'])
    const first = rules.payFreeSpellCast(necromancer, { name: 'Animate Dead' })
    expect(rules.freeSpellCasts(first, { name: 'Animate Dead' })[0].remaining).toBe(Infinity)
    expect(rules.payFreeSpellCast(first, { name: 'Animate Dead' }).poolsUsed['Undead Thralls: Animate Dead']).toBe(2)
})

test('approved rules: Blade Flourish adds the inspiration die and Masters Flourish uses a free d6', () => {
    const bard = character(['Bardic Inspiration', 'Improved Bardic Inspiration', 'Blade Flourish'])
    const rolled = rules.rollAttacks(bard, () => 0.99)
    const flourish = rules.applyOnHitOption(bard, rolled, 0, { feature: 'Blade Flourish' }, () => 0.5)
    expect(flourish.results[0].damage[1].expression).toBe('2d8 Slashing')
    expect(flourish.character.poolsUsed).toEqual({ 'Bardic Inspiration': 1 })
    bard.level = 14
    bard.features.push({ name: "Master's Flourish" })
    const free = rules.applyOnHitOption(bard, rolled, 0, { feature: 'Blade Flourish' }, () => 0.5)
    expect(free.results[0].damage[1].expression).toBe('2d6 Slashing')
    expect(free.character.poolsUsed).toEqual({})
})

test('approved rules: adding a Touched feature opens the shared picker and saves its selected grant', () => {
    const { MemoryRouter, Routes, Route } = require('react-router-dom')
    const CharacterPage = load(path.resolve(__dirname, '../../pages/Character/Character.tsx')).default
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    const SpellModal = load(path.resolve(__dirname, '../spellmodal/SpellModal.tsx')).default
    const previousStorage = global.localStorage
    const stored = new Map()
    global.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) }
    const initial = character()
    function Harness() {
        const [current, setCurrent] = React.useState(initial)
        return React.createElement(MemoryRouter, { initialEntries: ['/Hybrid/test'], future: { v7_startTransition: true, v7_relativeSplatPath: true } },
            React.createElement(Routes, null, React.createElement(Route, { path: '/:type/:id', element:
                React.createElement(CharacterPage, { character: current, setCharacter: setCurrent, characters: {}, getCharacters: () => {} }) })))
    }
    let renderer
    try {
        act(() => { renderer = create(React.createElement(Harness)) })
        act(() => renderer.root.findByType(FeatureModal).props.addFeature(features.find((feature) => feature.name === 'Fey Touched')))
        const picker = renderer.root.findAllByType(SpellModal).find((node) => node.props.isOpen)
        expect(picker.props.candidates.every((entry) => entry.level === 1 && ['Divination', 'Enchantment'].includes(entry.school))).toBe(true)
        expect(picker.findAllByProps({ className: 'spell-choice-name' })).toHaveLength(6)
        const name = textContent(picker.findAllByProps({ className: 'spell-choice-name' })[0])
        act(() => picker.findAllByType('button')[0].props.onClick())
        const saved = JSON.parse(stored.get('characters')).test
        expect(saved.stats.mental).toBe(15)
        expect(saved.featureSpellChoices['Fey Touched']).toEqual([name])
        expect(saved.spells.map((entry) => entry.name)).toEqual(['Misty Step', name])
        expect(renderer.root.findAllByType(SpellModal).every((node) => !node.props.isOpen)).toBe(true)
    } finally {
        if (renderer) act(() => renderer.unmount())
        if (previousStorage === undefined) delete global.localStorage
        else global.localStorage = previousStorage
    }
})

test('approved rules: Pact of the Chain offers repeated free ritual casts and normal paid casting', () => {
    const mage = rules.grantFeatureSpells(character(['Pact of the Chain']))
    const { renderer, saved } = mountControlled(SpellBook, mage)
    const freeCast = () => renderer.root.findAllByType('button').find((button) => textContent(button).startsWith('Cast free'))
    act(() => freeCast().props.onClick())
    expect(saved[0].currentSpellPoints).toBe(30)
    expect(saved[0].poolsUsed['Pact of the Chain: Find Familiar']).toBe(1)
    expect(freeCast().props.disabled).toBe(false)
    expect(renderer.root.findByType(RollResult).props.result.reminders.join(' ')).toContain('cast it as a ritual')
    act(() => freeCast().props.onClick())
    expect(saved[1].poolsUsed['Pact of the Chain: Find Familiar']).toBe(2)
    act(() => renderer.root.findAllByType('button').find((button) => textContent(button).startsWith('Cast (')).props.onClick())
    expect(saved[2].currentSpellPoints).toBe(28)
    act(() => renderer.unmount())
})

test('armor and infusion catalog: roots keep saved names and all supplied choices are unique dependents', () => {
    const root = features.find((feature) => feature.name === 'Infusion')
    expect(root.description).toBe('Learn to infuse items; each infusion is its own feature you can take afterwards.')
    const tiers = {
        'Arcane Propulsion Armor': 3, 'Armor of Magical Strength': 1, 'Boots of the Winding Path': 2,
        'Enhanced Arcane Focus': 1, 'Enhanced Defense': 1, 'Enhanced Weapon': 1, 'Helm of Awareness': 2,
        'Homunculus Servant': 1, 'Mind Sharpener': 1, 'Radiant Weapon': 2, 'Repeating Shot': 1,
        'Replicate Magic Item': 1, 'Repulsion Shield': 2, 'Resistant Armor': 2, 'Returning Weapon': 1,
        'Spell-Refueling Ring': 2,
    }
    expect(features.filter((feature) => feature.dependency === root.name)).toHaveLength(16)
    for (const [name, tier] of Object.entries(tiers)) {
        const matches = features.filter((feature) => feature.name === name)
        expect(matches).toHaveLength(1)
        expect(matches[0]).toMatchObject({ dependency: root.name, classes: root.classes, tier })
        expect(matches[0].description).not.toMatch(/Prerequisite:|\+2 at|Physical or Dexterity/)
    }
    const armor = features.find((feature) => feature.name === 'Arcane Armor/Armor Model')
    expect(armor.description).toContain('Choose a model; each is its own feature you can take afterwards.')
    expect(armor.description).not.toMatch(/Thunder Gauntlets|Lightning Launcher/)
    for (const [name, other] of [['Guardian Model', 'Infiltrator Model'], ['Infiltrator Model', 'Guardian Model']]) {
        expect(features.filter((feature) => feature.name === name)).toHaveLength(1)
        expect(features.find((feature) => feature.name === name)).toMatchObject({
            classes: armor.classes, dependency: armor.name, conflicts: [other], tier: 1, stackable: false, maxStacks: 1,
        })
    }
    expect(features.find((feature) => feature.name === 'Perfected Armor')).toMatchObject({ dependency: armor.name, tier: 3 })
    expect(features.find((feature) => feature.name === 'Armor Modifications').dependency).toBe(armor.name)
})

test('armor and infusion mechanics: Guardian uses Mental gauntlets and a proficiency Defensive Field pool', () => {
    const guardian = character(['Guardian Model', 'Martial Arts', 'Improved Martial Arts'])
    guardian.equipped = {}
    guardian.stats.physical = 8
    guardian.stats.mental = 18
    guardian.poolsUsed = { 'Defensive Field': 1 }
    expect(rules.derivedStats(guardian)).toMatchObject({ attack: 7, damage: 4, weaponDice: '1d8 thunder' })
    expect(rules.attackBonus(guardian)).toBe(7)
    expect(rules.damageModifier(guardian)).toBe(4)
    expect(rules.derivedStats(guardian).breakdown.damage).toContainEqual({ label: 'Mental modifier (Thunder Gauntlets)', value: 4 })
    const result = rules.rollAttacks(guardian, () => 0.5)[0]
    expect(result.damage[0]).toMatchObject({ label: 'Thunder Gauntlets', expression: '1d8+4 thunder', total: 9 })
    expect(result.attackWeapon).toMatchObject({ name: 'Thunder Gauntlets', type: 'Weapon', attackAbility: 'mental' })
    expect(result.reminders.join(' ')).toContain('disadvantage on attacks against targets other than you until the start of your next turn')
    expect(rules.featureReminders(guardian, ['turn']).join(' ')).toContain('bonus action: gain temporary HP equal to your total level')
    expect(rules.featurePools(guardian)).toEqual([expect.objectContaining({ resource: 'Defensive Field', max: 3, used: 1, remaining: 2, recharge: 'long' })])
    guardian.stats.mental = 10
    expect(rules.derivedStats(guardian).breakdown.damage).toContainEqual({ label: 'Mental modifier (Thunder Gauntlets)', value: 0 })
})

test('armor and infusion mechanics: Infiltrator launcher is ranged with Mental attacks speed and Stealth benefits', () => {
    const infiltrator = character(['Infiltrator Model', 'Archery', 'Martial Arts', 'Improved Martial Arts'])
    infiltrator.equipped = {}
    infiltrator.stats.physical = 8
    infiltrator.stats.mental = 18
    expect(rules.derivedStats(infiltrator)).toMatchObject({ attack: 9, damage: 4, weaponDice: '1d6 lightning', speed: 35 })
    expect(rules.derivedStats(infiltrator).breakdown.damage).toContainEqual({ label: 'Mental modifier (Lightning Launcher)', value: 4 })
    const result = rules.rollAttacks(infiltrator, () => 0.5)[0]
    expect(result.damage[0]).toMatchObject({ label: 'Lightning Launcher', expression: '1d6+4 lightning', total: 8 })
    expect(result.attackWeapon.properties).toContain('Ranged (90/300)')
    expect(rules.featureReminders(infiltrator, ['check']).join(' ')).toContain('advantage on Stealth checks')
    expect(rules.attackOptions(infiltrator)).toContainEqual(expect.objectContaining({ feature: 'Infiltrator Model',
        option: expect.objectContaining({ timing: 'onHit', oncePerTurn: true }) }))
})

test('armor and infusion mechanics: launcher extra lightning is free once per turn and doubles on critical hits', () => {
    const infiltrator = character(['Infiltrator Model', 'Extra Attack'])
    infiltrator.equipped = {}
    const results = rules.rollAttacks(infiltrator, () => 0.99)
    const applied = rules.applyOnHitOption(infiltrator, results, 1, { feature: 'Infiltrator Model' }, () => 0.5)
    expect(applied.results[1].damage[1]).toMatchObject({ expression: '2d6 lightning', total: 8 })
    expect(applied.results[0].damage).toHaveLength(1)
    expect(applied.character.currentSpellPoints).toBe(infiltrator.currentSpellPoints)
    expect(applied.character.poolsUsed).toEqual({})
    expect(rules.onHitOptions(applied.character, applied.results, 0)).toEqual([])
    expect(rules.applyOnHitOption(applied.character, applied.results, 0, { feature: 'Infiltrator Model' })).toBeNull()
    const nextTurn = rules.rollAttacks(applied.character, () => 0.5)
    expect(rules.onHitOptions(applied.character, nextTurn, 0)).toHaveLength(1)
    expect(rules.applyOnHitOption(applied.character, nextTurn, 0, { feature: 'Infiltrator Model' }, () => 0.5).results[0].damage[1].expression).toBe('1d6 lightning')
    infiltrator.equipped.mainHand = 'weapon'
    expect(rules.attackOptions(infiltrator)).toEqual([])
    expect(rules.onHitOptions(infiltrator, results, 0)).toHaveLength(1)
    infiltrator.inventory[0].properties = 'Ammunition'
    expect(rules.attackOptions(infiltrator)).toEqual([])
})

test('armor and infusion mechanics: equipped items override models while alternate equipment contexts resolve correctly', () => {
    for (const name of ['Guardian Model', 'Infiltrator Model']) {
        const armored = character([name])
        armored.stats.physical = 8
        armored.stats.mental = 18
        expect(rules.derivedStats(armored)).toMatchObject({ attack: 2, damage: -1, weaponDice: '1d8 Slashing' })
        expect(rules.rollAttacks(armored, () => 0.5)[0].damage[0].label).toBe('Test weapon')
        expect(rules.featureReminders(armored, ['hit'])).toEqual([])
        const empty = rules.derivedStats(armored, {})
        expect(empty.attack).toBe(7)
        expect(empty.damage).toBe(4)
        armored.inventory[0].type = 'Wand'
        armored.inventory[0].damage = undefined
        expect(rules.derivedStats(armored)).toMatchObject({ attack: 7, damage: 4, weaponDice: undefined })
    }
    const rootOnly = character(['Arcane Armor/Armor Model'])
    rootOnly.equipped = {}
    expect(rules.derivedStats(rootOnly).weaponDice).toBeUndefined()
    expect(rules.featurePools(rootOnly)).toEqual([])
    const guardian = character(['Guardian Model', 'Rage', 'Reckless Attack', 'Divine Smite'])
    guardian.equipped = {}
    guardian.activeToggles = ['Rage']
    expect(rules.derivedStats(guardian).damage).toBe(2)
    expect(rules.attackOptions(guardian).map((entry) => entry.feature)).toEqual(['Divine Smite'])
})

test('armor and infusion mechanics: Perfected Armor exposes only the owned models benefits', () => {
    const guardian = character(['Perfected Armor', 'Guardian Model'])
    guardian.equipped = {}
    guardian.poolsUsed = { 'Perfected Armor (Guardian pull)': 2 }
    expect(rules.featurePools(guardian)).toContainEqual(expect.objectContaining({ resource: 'Perfected Armor (Guardian pull)', max: 3, remaining: 1 }))
    const guardianReminders = rules.featureReminders(guardian, ['turn', 'hit']).join(' ')
    expect(guardianReminders).toContain('Physical save vs your spell save DC')
    expect(guardianReminders).not.toContain('glimmer')
    const infiltrator = character(['Perfected Armor', 'Infiltrator Model'])
    infiltrator.equipped = {}
    expect(rules.featurePools(infiltrator)).toEqual([])
    expect(rules.rollAttacks(infiltrator, () => 0.5)[0].reminders.join(' ')).toContain('glimmer')
    expect(rules.featureReminders(infiltrator, ['turn', 'hit']).join(' ')).not.toContain('pull')
    infiltrator.equipped.mainHand = 'weapon'
    expect(rules.featureReminders(infiltrator, ['hit'])).toEqual([])
    const rootOnly = character(['Perfected Armor'])
    expect(rules.featurePools(rootOnly)).toEqual([])
    expect(rules.featureReminders(rootOnly, ['turn', 'hit'])).toEqual([])
})

test('armor and infusion mechanics: enhanced bonuses scale per stack and weapon bonuses exclude unarmed attacks', () => {
    const infused = character(['Enhanced Weapon', 'Enhanced Weapon', 'Enhanced Defense', 'Enhanced Defense', 'Enhanced Arcane Focus', 'Enhanced Arcane Focus'])
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 7, damage: 4, ac: 14, spellAttack: 7 })
    for (const name of ['Enhanced Weapon', 'Enhanced Defense', 'Enhanced Arcane Focus']) {
        expect(features.find((feature) => feature.name === name)).toMatchObject({ stackable: true })
        expect(features.find((feature) => feature.name === name).description).toContain('{level}')
    }
    infused.level = 20
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 10, damage: 4, ac: 14, spellAttack: 10 })
    infused.equipped = {}
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 8, damage: 2, ac: 14, spellAttack: 10 })
    infused.features.push({ name: 'Guardian Model' })
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 10, damage: 4, weaponDice: '1d8 thunder' })
})

test('armor and infusion mechanics: Repeating Shot is ranged only and returning radiant and shield bonuses apply', () => {
    const repeating = character(['Repeating Shot'])
    expect(rules.derivedStats(repeating)).toMatchObject({ attack: 5, damage: 2 })
    repeating.inventory[0].properties = 'Ammunition, Loading'
    expect(rules.derivedStats(repeating)).toMatchObject({ attack: 6, damage: 3 })
    expect(rules.featureReminders(repeating, ['attack']).join(' ')).toContain('ignores loading')
    const infused = character(['Returning Weapon', 'Radiant Weapon', 'Repulsion Shield'])
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 7, damage: 4, ac: 13 })
    expect(rules.featureReminders(infused, ['attack', 'hurt']).join(' ')).toMatch(/returns to your hand/)
    expect(rules.featureReminders(infused, ['hurt']).join(' ')).toContain('Fortitude save against your spell save DC')
    expect(rules.featureReminders(infused, ['hurt']).join(' ')).toContain('push the attacker up to 15 feet')
    infused.equipped = {}
    expect(rules.derivedStats(infused)).toMatchObject({ attack: 5, damage: 2 })
})

test('armor and infusion mechanics: charge pools and spell refueling retain use counts and recovery reminders', () => {
    const names = ['Armor of Magical Strength', 'Mind Sharpener', 'Radiant Weapon', 'Repulsion Shield', 'Spell-Refueling Ring']
    const infused = character(names)
    infused.poolsUsed = { 'Spell-Refueling Ring': 1, 'Mind Sharpener': 2 }
    expect(rules.featurePools(infused).map(({ resource, max, remaining, recharge }) => ({ resource, max, remaining, recharge }))).toEqual([
        { resource: names[0], max: 6, remaining: 6, recharge: 'long' },
        { resource: names[1], max: 4, remaining: 2, recharge: 'long' },
        { resource: names[2], max: 4, remaining: 4, recharge: 'long' },
        { resource: names[3], max: 4, remaining: 4, recharge: 'long' },
        { resource: names[4], max: 1, remaining: 0, recharge: 'long' },
    ])
    expect(rules.featureReminders(infused, ['turn']).join(' ')).toContain('recover 5 spell points')
    expect(features.find((feature) => feature.name === 'Spell-Refueling Ring').description).toContain('3rd-level spell')
    expect(rules.featureReminders(infused, ['save']).join(' ')).toContain('Fortitude concentration save')
    expect(rules.featureReminders(infused, ['check']).join(' ')).toContain('Mental to a Physical check or save')
    const descriptive = character(['Boots of the Winding Path', 'Homunculus Servant', 'Resistant Armor', 'Helm of Awareness', 'Arcane Propulsion Armor'])
    expect(rules.featureReminders(descriptive, ['turn', 'hurt', 'initiative']).join(' ')).toMatch(/teleport up to 15 feet/)
    expect(rules.featureReminders(descriptive, ['hurt']).join(' ')).toContain('resist its chosen damage type')
    expect(rules.featureReminders(descriptive, ['initiative']).join(' ')).toContain('Advantage on initiative')
    expect(rules.featureReminders(descriptive, ['turn']).join(' ')).toContain('homunculus acts just after you')
    expect(rules.derivedStats(descriptive).speed).toBe(35)
})

function withDependentChoiceCharacter(initial, run, loaded = {}) {
    const { MemoryRouter, Routes, Route } = require('react-router-dom')
    const CharacterPage = load(path.resolve(__dirname, '../../pages/Character/Character.tsx')).default
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    const previousStorage = global.localStorage
    const stored = new Map()
    global.localStorage = { getItem: (key) => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) }
    let replaceCharacter
    function Harness() {
        const [current, setCurrent] = React.useState(initial)
        replaceCharacter = setCurrent
        return React.createElement(MemoryRouter, { initialEntries: ['/Hybrid/test'], future: { v7_startTransition: true, v7_relativeSplatPath: true } },
            React.createElement(Routes, null, React.createElement(Route, { path: '/:type/:id', element:
                React.createElement(CharacterPage, { character: current, setCharacter: setCurrent, characters: loaded, getCharacters: () => {} }) })))
    }
    let renderer
    try {
        act(() => { renderer = create(React.createElement(Harness)) })
        run({ renderer, picker: () => renderer.root.findByType(FeatureModal),
            saved: () => JSON.parse(stored.get('characters')).test,
            replace: (next) => { act(() => replaceCharacter(next)) } })
    } finally {
        if (renderer) act(() => renderer.unmount())
        if (previousStorage === undefined) delete global.localStorage
        else global.localStorage = previousStorage
    }
}

function pickDependent(picker, name) {
    const choice = picker().findAllByProps({ className: 'choice-modal-content' })
        .find((node) => textContent(node.findByProps({ className: 'choice-name' })) === name)
    act(() => choice.findByType('button').props.onClick())
}

test('maneuvers: the six roots opt into an immediate dependent choice', () => {
    expect(features.filter((feature) => feature.choiceOfDependents).map((feature) => feature.name)).toEqual([
        'Fighting Style', 'Superior Technique', 'Infusion', 'Arcane Armor/Armor Model', 'Martial Adept', 'Strike of the Giants',
    ])
})

test('dependent choices: acquiring Fighting Style offers every style and Archery is a free labelled pick', () => {
    withDependentChoiceCharacter(character(), ({ renderer, picker, saved }) => {
        act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Fighting Style')))
        expect(picker().props.isOpen).toBe(true)
        expect(picker().findByProps({ role: 'dialog' }).props['aria-label']).toBe('Choose your Fighting Style')
        expect(picker().findAllByProps({ className: 'choice-name' }).map(textContent)).toEqual([
            'Archery', 'Defense', 'Dueling', 'Great Weapon Fighting', 'Protection', 'Two-Weapon Fighting',
            'Blind Fighting', 'Interception', 'Superior Technique', 'Thrown Weapon Fighting', 'Unarmed Fighting',
        ])
        expect(picker().findAllByProps({ 'aria-label': 'Close Choose your Fighting Style' })).toHaveLength(0)
        act(() => picker().props.setIsOpen(false))
        act(() => picker().findByProps({ role: 'dialog' }).props.onKeyDown({ key: 'Escape', stopPropagation: () => {} }))
        const backdrop = picker().findByProps({ className: 'modal-backdrop' })
        act(() => backdrop.props.onMouseDown({ target: backdrop, currentTarget: backdrop }))
        expect(picker().props.isOpen).toBe(true)
        const before = saved()
        pickDependent(picker, 'Archery')
        expect(saved().features.map((feature) => feature.name)).toEqual(['Fighting Style', 'Archery'])
        expect(saved().features[1].fromFeature).toBe('Fighting Style')
        expect(saved().level).toBe(before.level)
        expect(saved().pointsLeft).toBe(before.pointsLeft)
        expect(saved().totalPoints).toBe(before.totalPoints)
        expect(saved().stats).toEqual(before.stats)
        expect(picker().props.isOpen).toBe(false)
        act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Defense')))
        act(() => renderer.root.findByProps({ 'aria-label': 'Features' }).props.onClick())
        const FeaturesListModal = load(path.resolve(__dirname, '../featureslist/FeaturesListModal.tsx')).default
        expect(renderer.root.findByType(FeaturesListModal).findAllByType('summary').map(textContent)).toEqual([
            'Level 1Fighting Style', '(from Fighting Style)Archery', 'Level 2Defense',
        ])
    })
})

test('dependent choices: armor models exclude each other and invalid picks cannot be acquired', () => {
    const root = features.find((feature) => feature.name === 'Arcane Armor/Armor Model')
    for (const [selected, excluded] of [['Guardian Model', 'Infiltrator Model'], ['Infiltrator Model', 'Guardian Model']]) {
        const armored = rules.gainFeature(character(), root)
        expect(rules.dependentFeatureChoices(armored, root.name).map((feature) => feature.name)).toEqual(['Guardian Model', 'Infiltrator Model'])
        const updated = rules.chooseDependentFeature(armored, root.name, { name: selected })
        expect(updated.features.at(-1)).toMatchObject({ name: selected, fromFeature: root.name })
        expect(rules.dependentFeatureChoices(updated, root.name)).toEqual([])
        expect(rules.chooseDependentFeature(updated, root.name, { name: excluded })).toBeNull()
        expect(rules.pendingDependentFeatures(updated)).toEqual([])
    }
})

test('dependent choices: infusion eligibility follows tier boundaries ownership and stack caps', () => {
    const infused = character(['Infusion', 'Armor of Magical Strength', 'Enhanced Weapon'])
    const names = (level) => rules.dependentFeatureChoices({ ...infused, level }, 'Infusion').map((feature) => feature.name)
    expect(names(5)).toContain('Enhanced Weapon')
    expect(names(5)).not.toContain('Armor of Magical Strength')
    expect(names(5)).not.toContain('Boots of the Winding Path')
    expect(names(6)).toContain('Boots of the Winding Path')
    expect(names(11)).not.toContain('Arcane Propulsion Armor')
    expect(names(12)).toContain('Arcane Propulsion Armor')
    for (const level of [5, 6, 12]) {
        expect(rules.dependentFeatureChoices({ ...infused, level }, 'Infusion').map((feature) => feature.name)).toEqual(features
            .filter((feature) => feature.dependency === 'Infusion' && feature.tier <= (level >= 12 ? 3 : level >= 6 ? 2 : 1)
                && feature.name !== 'Armor of Magical Strength').map((feature) => feature.name))
    }
    const weapon = features.find((feature) => feature.name === 'Enhanced Weapon')
    const capped = { ...infused, features: [...infused.features.filter((feature) => feature.name !== weapon.name),
        ...Array.from({ length: weapon.maxStacks }, () => ({ name: weapon.name }))] }
    expect(rules.dependentFeatureChoices(capped, 'Infusion').map((feature) => feature.name)).not.toContain(weapon.name)
    expect(rules.chooseDependentFeature(capped, 'Infusion', weapon)).toBeNull()
    expect(rules.dependentFeatureChoices(character(), 'Infusion')).toEqual([])
    expect(rules.chooseDependentFeature(infused, 'Infusion', { name: 'Archery' })).toBeNull()
})

test('dependent choices: loading old roots queues one choice at a time once per load', () => {
    withDependentChoiceCharacter(character(), ({ picker, saved, replace }) => {
        expect(picker().props.choiceRoot.name).toBe('Fighting Style')
        pickDependent(picker, 'Archery')
        expect(picker().props.choiceRoot.name).toBe('Infusion')
        pickDependent(picker, 'Enhanced Defense')
        expect(saved().features.map((feature) => feature.name)).toEqual(['Fighting Style', 'Infusion', 'Archery', 'Enhanced Defense'])
        expect(picker().props.isOpen).toBe(false)
        replace({ ...saved(), features: saved().features.filter((feature) => feature.name !== 'Archery') })
        expect(picker().props.isOpen).toBe(false)
    }, { test: character(['Fighting Style', 'Infusion']) })
})

test('dependent choices: an existing dependent suppresses migration and free source labels survive loading', () => {
    const initial = character(['Fighting Style', 'Archery', 'Defense'])
    initial.features[1].fromFeature = 'Fighting Style'
    expect(rules.pendingDependentFeatures(initial)).toEqual([])
    withDependentChoiceCharacter(initial, ({ renderer, picker }) => {
        expect(picker().props.isOpen).toBe(false)
        expect(picker().props.character.features[1].fromFeature).toBe('Fighting Style')
        act(() => renderer.root.findByProps({ 'aria-label': 'Features' }).props.onClick())
        const FeaturesListModal = load(path.resolve(__dirname, '../featureslist/FeaturesListModal.tsx')).default
        expect(renderer.root.findByType(FeaturesListModal).findAllByType('summary').map(textContent)).toEqual([
            'Level 1Fighting Style', '(from Fighting Style)Archery', 'Level 2Defense',
        ])
    })
})

test('dependent choices: loading a saved dependent clears an earlier migration prompt', () => {
    withDependentChoiceCharacter(character(['Fighting Style']), ({ picker }) => {
        expect(picker().props.character.features.map((feature) => feature.name)).toEqual(['Fighting Style', 'Archery'])
        expect(picker().props.isOpen).toBe(false)
    }, { test: character(['Fighting Style', 'Archery']) })
})

test('dependent choices: a free choice root chains another feature picker and then a spell picker', () => {
    const nested = { ...features.find((feature) => feature.name === 'Archery'), name: 'Nested style', choiceOfDependents: true }
    const touched = { ...features.find((feature) => feature.name === 'Fey Touched'), name: 'Touched style', dependency: nested.name }
    const originalLength = features.length
    features.push(nested, touched)
    try {
        withDependentChoiceCharacter(character(), ({ renderer, picker, saved }) => {
            act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Fighting Style')))
            pickDependent(picker, nested.name)
            expect(picker().props.choiceRoot.name).toBe(nested.name)
            pickDependent(picker, touched.name)
            const SpellModal = load(path.resolve(__dirname, '../spellmodal/SpellModal.tsx')).default
            const spellPicker = renderer.root.findAllByType(SpellModal).find((node) => node.props.isOpen)
            expect(spellPicker.props.candidates.every((entry) => entry.level === 1 && ['Divination', 'Enchantment'].includes(entry.school))).toBe(true)
            const spellName = textContent(spellPicker.findAllByProps({ className: 'spell-choice-name' })[0])
            act(() => spellPicker.findAllByType('button')[0].props.onClick())
            expect(saved().level).toBe(5)
            expect(saved().features.slice(1).map(({ name, fromFeature }) => ({ name, fromFeature }))).toEqual([
                { name: nested.name, fromFeature: 'Fighting Style' }, { name: touched.name, fromFeature: nested.name },
            ])
            expect(saved().featureSpellChoices[touched.name]).toEqual([spellName])
            expect(saved().spells.map((spell) => spell.name)).toEqual(['Misty Step', spellName])
            expect(picker().props.isOpen).toBe(false)
            expect(renderer.root.findAllByType(SpellModal).every((node) => !node.props.isOpen)).toBe(true)
        })
    } finally {
        features.splice(originalLength)
    }
})

test('dependent choices: roots with no eligible options do not block acquisition or loading', () => {
    const blocker = { name: 'Blocked styles', conflicts: features.filter((feature) => feature.dependency === 'Fighting Style').map((feature) => feature.name) }
    const initial = character()
    initial.features = [blocker]
    withDependentChoiceCharacter(initial, ({ picker, saved }) => {
        act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Fighting Style')))
        expect(saved().features.at(-1).name).toBe('Fighting Style')
        expect(picker().props.isOpen).toBe(false)
    })
    withDependentChoiceCharacter({ ...initial, features: [...initial.features, { name: 'Fighting Style' }] }, ({ picker }) => {
        expect(picker().props.isOpen).toBe(false)
    })
})

test('maneuvers: Martial Adept prompts for two distinct free manoeuvers and labels their source', () => {
    const initial = { ...character(), level: 0 }
    withDependentChoiceCharacter(initial, ({ renderer, picker, saved }) => {
        act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Martial Adept')))
        const before = saved()
        expect(picker().props.choiceRoot.name).toBe('Martial Adept')
        const names = picker().findAllByProps({ className: 'choice-name' }).map(textContent)
        expect(names).toHaveLength(23)
        expect(names).not.toContain('Improved Superiority Dice')
        pickDependent(picker, 'Trip Attack')
        expect(picker().props.isOpen).toBe(true)
        expect(picker().findAllByProps({ className: 'choice-name' }).map(textContent)).not.toContain('Trip Attack')
        expect(picker().findAllByProps({ className: 'choice-name' })).toHaveLength(22)
        pickDependent(picker, 'Precision Attack')
        expect(picker().props.isOpen).toBe(false)
        expect(saved().features.slice(1).map(({ name, fromFeature }) => ({ name, fromFeature }))).toEqual([
            { name: 'Trip Attack', fromFeature: 'Martial Adept' }, { name: 'Precision Attack', fromFeature: 'Martial Adept' },
        ])
        for (const key of ['level', 'pointsLeft', 'totalPoints', 'stats']) expect(saved()[key]).toEqual(before[key])
        act(() => renderer.root.findByProps({ 'aria-label': 'Features' }).props.onClick())
        const FeaturesListModal = load(path.resolve(__dirname, '../featureslist/FeaturesListModal.tsx')).default
        expect(renderer.root.findByType(FeaturesListModal).findAllByType('summary').map(textContent)).toEqual([
            'Level 1Martial Adept', '(from Martial Adept)Trip Attack', '(from Martial Adept)Precision Attack',
        ])
    })
})

test('maneuvers: choosing Superior Technique from Fighting Style chains one free maneuver', () => {
    withDependentChoiceCharacter(character(), ({ picker, saved }) => {
        act(() => picker().props.addFeature(features.find((feature) => feature.name === 'Fighting Style')))
        const before = saved()
        pickDependent(picker, 'Superior Technique')
        expect(picker().props.choiceRoot.name).toBe('Superior Technique')
        expect(picker().findAllByProps({ className: 'choice-name' })).toHaveLength(23)
        pickDependent(picker, 'Parry')
        expect(picker().props.isOpen).toBe(false)
        expect(saved().features.map(({ name, fromFeature }) => ({ name, fromFeature }))).toEqual([
            { name: 'Fighting Style', fromFeature: undefined },
            { name: 'Superior Technique', fromFeature: 'Fighting Style' },
            { name: 'Parry', fromFeature: 'Superior Technique' },
        ])
        for (const key of ['level', 'pointsLeft', 'totalPoints', 'stats']) expect(saved()[key]).toEqual(before[key])
        expect(rules.featurePools(saved())).toContainEqual(expect.objectContaining({ resource: 'Superiority Dice', max: 1 }))
    })
})

test('maneuvers: either root unlocks all 23 maneuvers and no root leaves them ineligible', () => {
    const maneuvers = features.filter((feature) => feature.dependencyAnyOf?.includes('Martial Adept'))
    expect(maneuvers).toHaveLength(23)
    for (const maneuver of maneuvers) expect(features.filter((feature) => feature.name === maneuver.name)).toHaveLength(1)
    const FeatureModal = load(path.resolve(__dirname, '../featuremodal/FeatureModal.tsx')).default
    for (const root of [null, 'Martial Adept', 'Superior Technique']) {
        const current = { ...character(root ? [root] : []), level: 0 }
        for (const maneuver of maneuvers) {
            expect(maneuver).toMatchObject({ classes: ['Hybrid'], dependency: 'Martial Adept', tier: 1, stackable: false })
            expect(rules.featureDependencyMet(current, maneuver)).toBe(!!root)
        }
        expect(rules.dependentFeatureChoices(current, root ?? 'Martial Adept')).toHaveLength(root ? 23 : 0)
        let renderer
        try {
            act(() => { renderer = create(React.createElement(FeatureModal, { isOpen: true, setIsOpen: () => {},
                addFeature: () => {}, choices: rollFeatureChoices(current, maneuvers), character: current })) })
            expect(renderer.root.findAllByProps({ className: 'choice-name' })).toHaveLength(root ? 4 : 0)
        } finally {
            if (renderer) act(() => renderer.unmount())
        }
    }
    expect(rules.chooseDependentFeature(character(), 'Martial Adept', { name: 'Trip Attack' })).toBeNull()
    expect(rules.attackOptions(character(['Martial Adept', 'Superior Technique']))).toEqual([])
})

test('maneuvers: loading Martial Adept with one maneuver recovers just the missing pick', () => {
    for (const labelled of [false, true]) {
        const initial = character(['Martial Adept', 'Improved Superiority Dice', 'Trip Attack'])
        if (labelled) initial.features[2].fromFeature = 'Martial Adept'
        withDependentChoiceCharacter(initial, ({ picker, saved }) => {
            expect(picker().props.choiceRoot.name).toBe('Martial Adept')
            expect(picker().findAllByProps({ className: 'choice-name' })).toHaveLength(22)
            pickDependent(picker, 'Ambush')
            expect(saved().features.at(-1)).toMatchObject({ name: 'Ambush', fromFeature: 'Martial Adept' })
            expect(picker().props.isOpen).toBe(false)
            expect(rules.pendingDependentFeatures(saved())).toEqual([])
        })
    }
})

test('maneuvers: loading both roots gives three total picks without counting a maneuver twice', () => {
    const initial = character(['Martial Adept', 'Superior Technique', 'Trip Attack', 'Parry'])
    initial.features[2].fromFeature = 'Martial Adept'
    initial.features[3].fromFeature = 'Martial Adept'
    withDependentChoiceCharacter(initial, ({ picker, saved }) => {
        expect(picker().props.choiceRoot.name).toBe('Superior Technique')
        pickDependent(picker, 'Ambush')
        expect(picker().props.isOpen).toBe(false)
        expect(rules.pendingDependentFeatures(saved())).toEqual([])
        expect(rules.featurePools(saved())).toContainEqual(expect.objectContaining({ resource: 'Superiority Dice', max: 2 }))
    })
    const unlabelled = character(['Martial Adept', 'Superior Technique', 'Trip Attack', 'Parry'])
    withDependentChoiceCharacter(unlabelled, ({ picker, saved }) => {
        expect(picker().props.choiceRoot.name).toBe('Martial Adept')
        pickDependent(picker, 'Rally')
        expect(picker().props.isOpen).toBe(false)
        expect(rules.pendingDependentFeatures(saved())).toEqual([])
    })
    expect(rules.pendingDependentFeatures(character(['Martial Adept', 'Superior Technique', 'Trip Attack', 'Parry', 'Rally']))).toEqual([])
})

test('maneuvers: loading Superior Technique without a maneuver recovers its one pick', () => {
    withDependentChoiceCharacter(character(['Fighting Style', 'Superior Technique']), ({ picker, saved }) => {
        expect(picker().props.choiceRoot.name).toBe('Superior Technique')
        pickDependent(picker, 'Trip Attack')
        expect(picker().props.isOpen).toBe(false)
        expect(rules.pendingDependentFeatures(saved())).toEqual([])
    })
})

test('maneuvers: Precision Attack adds its die only to the selected attack roll', () => {
    const fighter = character(['Martial Adept', 'Improved Superiority Dice', 'Precision Attack', 'Extra Attack'])
    const selections = [{ feature: 'Precision Attack' }]
    const paid = rules.payAttackOptions(fighter, selections)
    const results = rules.rollAttacks(fighter, { options: selections }, () => 0.5)
    expect(paid.poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(results[0].toHit).toMatchObject({ natural: 11, bonus: 10, total: 21, crit: false })
    expect(results[1].toHit).toMatchObject({ natural: 11, bonus: 5, total: 16 })
    expect(results.map((result) => result.damage.length)).toEqual([1, 1])
    expect(results[0].reminders.join(' ')).toContain('+5 (1d8) to the attack roll.')
})

test('maneuvers: Lunging Attack adds damage only to the selected before-attack maneuver', () => {
    const fighter = character(['Superior Technique', 'Lunging Attack', 'Extra Attack'])
    const selections = [{ feature: 'Lunging Attack' }]
    expect(rules.payAttackOptions(fighter, selections).poolsUsed).toEqual({ 'Superiority Dice': 1 })
    const results = rules.rollAttacks(fighter, { options: selections }, () => 0.5)
    expect(results[0].damage[1]).toMatchObject({ label: 'Lunging Attack', expression: '1d6 Slashing', total: 4 })
    expect(results[1].damage).toHaveLength(1)
    expect(results[0].reminders.join(' ')).toContain('increase its reach by 5 feet')
    fighter.inventory[0].properties = 'Ammunition'
    expect(rules.attackOptions(fighter)).toEqual([])
})

test.each(['Grappling Strike', 'Sweeping Attack'])('maneuvers: %s spends a die without adding primary damage', (name) => {
    const fighter = character(['Martial Adept', name])
    const results = rules.rollAttacks(fighter, () => 0.5)
    const applied = rules.applyOnHitOption(fighter, results, 0, { feature: name }, () => 0.5)
    expect(applied.character.poolsUsed).toEqual({ 'Superiority Dice': 1 })
    expect(applied.results[0].damage).toEqual(results[0].damage)
    expect(applied.results[0].reminders.join(' ')).toContain(features.find((feature) => feature.name === name).description)
})

test.each([
    ['Ambush', 'other'], ['Bait and Switch', 'other'], ['Brace', 'reaction'], ["Commander's Strike", 'bonusAction'],
    ['Commanding Presence', 'other'], ['Evasive Footwork', 'other'], ['Feinting Attack', 'bonusAction'],
    ['Parry', 'reaction'], ['Quick Toss', 'bonusAction'], ['Rally', 'bonusAction'], ['Riposte', 'reaction'], ['Tactical Assessment', 'other'],
])('maneuvers: Use %s spends a die and shows its %s effect', (name, timing) => {
    const initial = character(['Superior Technique', name])
    const definition = features.find((feature) => feature.name === name)
    expect(definition.useOption.timing).toBe(timing)
    const { renderer, saved } = mountControlled(Resources, initial)
    try {
        expect(textContent(renderer.toJSON())).toContain('Superiority died6')
        const random = jest.spyOn(Math, 'random').mockReturnValue(0.5)
        try {
            act(() => renderer.root.findByProps({ 'aria-label': `Use ${name}` }).props.onClick())
        } finally {
            random.mockRestore()
        }
        expect(saved.at(-1).poolsUsed).toEqual({ 'Superiority Dice': 1 })
        expect(renderer.root.findByProps({ 'aria-label': `Use ${name}` }).props.disabled).toBe(true)
        expect(renderer.root.findByType(RollResult).props.result).toMatchObject({
            title: name, damage: [], reminders: ['Superiority die: 4 (1d6).', definition.description],
        })
        act(() => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Short rest').props.onClick())
        expect(renderer.root.findByProps({ 'aria-label': `Use ${name}` }).props.disabled).toBe(false)
    } finally {
        act(() => renderer.unmount())
    }
})

test.each([1, 3])('item effects: Swift has %i long-rest uses only while equipped', (tier) => {
    const current = character()
    current.inventory[0].tier = tier
    current.inventory[0].effects = [{ name: 'Swift', description: 'Old per combat wording' }]
    const [pool] = rules.featurePools(current)
    expect(pool).toMatchObject({ label: 'Test weapon: Swift', max: tier, remaining: tier, recharge: 'long' })
    const { renderer, saved } = mountControlled(Resources, current)
    try {
        expect(textContent(renderer.toJSON())).toContain(`Test weapon: Swift${tier}/${tier} uses`)
        expect(textContent(renderer.toJSON())).toContain('Bonus action: gain an extra action this turn.')
        act(() => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Use').props.onClick())
        expect(saved.at(-1).poolsUsed[pool.resource]).toBe(1)
        expect(renderer.root.findAllByType('button').some((button) => textContent(button) === 'Short rest')).toBe(false)
        const unequipped = { ...saved.at(-1), equipped: rules.unequip(current.equipped, 'weapon') }
        expect(rules.featurePools(unequipped)).toEqual([])
        expect(rules.itemReminders(unequipped, ['turn'])).toEqual([])
        act(() => renderer.update(React.createElement(Resources, { character: unequipped,
            setCharacter: () => {}, saveCharacter: () => {} })))
        expect(renderer.toJSON()).toBeNull()
    } finally {
        act(() => renderer.unmount())
    }
})

test('item effects: identically named Swift items persist independent usage', () => {
    const current = character()
    current.inventory[0].effects = [{ name: 'Swift' }]
    current.inventory.push({ ...current.inventory[0], id: 'second', effects: [{ name: 'Swift' }] })
    current.equipped.offHand = 'second'
    const pools = rules.featurePools(current)
    expect(pools).toHaveLength(2)
    expect(pools[0].resource).not.toBe(pools[1].resource)
    const consoleError = jest.spyOn(console, 'error')
    const { renderer, saved } = mountControlled(Resources, current)
    let restored
    try {
        const rows = renderer.root.findAllByProps({ className: 'resource-pool' })
        act(() => rows[0].findAllByType('button').find((button) => textContent(button) === 'Use').props.onClick())
        expect(saved.at(-1).poolsUsed).toEqual({ [pools[0].resource]: 1 })
        expect(rules.featurePools(saved.at(-1)).map((pool) => pool.remaining)).toEqual([0, 1])
        const persisted = JSON.parse(JSON.stringify(saved.at(-1)))
        act(() => { restored = create(React.createElement(Resources, { character: persisted,
            setCharacter: () => {}, saveCharacter: () => {} })) })
        expect(restored.root.findAllByProps({ className: 'resource-pool' }).map((row) =>
            row.findAllByType('button').find((button) => textContent(button) === 'Use').props.disabled)).toEqual([true, false])
        expect(consoleError).not.toHaveBeenCalled()
    } finally {
        act(() => renderer.unmount())
        if (restored) act(() => restored.unmount())
        consoleError.mockRestore()
    }
})

test.each([1, 3])('item effects: Rusty rolls %id12 poison conditionally and excludes it from total', (tier) => {
    const current = character()
    current.inventory[0].tier = tier
    current.inventory[0].effects = [{ name: 'Rusty' }]
    const result = rules.rollSingleAttack(current, {}, () => 0.5)
    expect(result.damage[1]).toMatchObject({ label: 'Test weapon (Rusty)', expression: `${tier}d12 poison`,
        total: tier * 7, condition: 'on a failed DC 10 Fortitude save' })
    expect(result.reminders.join(' ')).toContain(`${tier}d12 poison damage on a failed DC 10 Fortitude save`)
    expect(rules.derivedStats(current).extraDamageDice).toEqual([])
    let renderer
    try {
        act(() => { renderer = create(React.createElement(RollResult, { result, onClose: () => {} })) })
        expect(textContent(renderer.root.findByProps({ className: 'roll-total' }))).toBe('Total damage: 7')
        expect(textContent(renderer.toJSON())).toContain('(excluded from total)')
        const unequipped = { ...current, equipped: {} }
        expect(rules.rollSingleAttack(unequipped, {}, () => 0.5).damage).toHaveLength(1)
    } finally {
        if (renderer) act(() => renderer.unmount())
    }
})

test('item effects: Thundering and Vampiric remind on hits; Freezing retains cold dice and reminds on criticals', () => {
    const current = character()
    current.inventory[0].effects = ['Thundering', 'Vampiric', 'Freezing'].map((name) => ({ name }))
    const normal = rules.rollSingleAttack(current, {}, () => 0.5)
    expect(normal.damage.map((roll) => roll.expression)).toEqual(['1d8+2 Slashing', '1d6 cold'])
    expect(normal.reminders.join(' ')).toContain('DC 12 Fortitude save or is pushed 5 feet away')
    expect(normal.reminders.join(' ')).toContain('regain HP equal to 1 of the damage dealt (minimum 1 HP)')
    expect(normal.reminders.join(' ')).not.toContain('restrained')
    const critical = rules.rollSingleAttack(current, {}, () => 0.99)
    expect(critical.damage[1].expression).toBe('2d6 cold')
    expect(critical.reminders.join(' ')).toContain('DC 10 Fortitude save or is restrained')
    const miss = rules.rollSingleAttack(current, {}, () => 0)
    expect(miss.damage).toEqual([])
    expect(miss.reminders).toEqual([])
})

test('item effects: an off-hand effect only contributes damage and hit reminders to its own attack', () => {
    const current = character()
    const off = { ...current.inventory[0], id: 'off', name: 'Off-hand weapon', effects: [{ name: 'Rusty' }, { name: 'Thundering' }] }
    current.inventory.push(off)
    current.equipped.offHand = off.id
    const mainResult = rules.rollSingleAttack(current, {}, () => 0.5)
    expect(mainResult.damage).toHaveLength(1)
    expect(mainResult.reminders).toEqual([])
    const offContext = { ...current, equipped: { mainHand: off.id, offHand: 'weapon' } }
    const offResult = rules.rollSingleAttack(offContext, {}, () => 0.5)
    expect(offResult.damage[1].expression).toBe('1d12 poison')
    expect(offResult.reminders.join(' ')).toContain('Off-hand weapon: Thundering')
})

test.each([
    ['Fire Resistant', 'hurt', 'Reduce fire damage taken by 3.'],
    ['Shifty', 'hurt', 'Reaction, once per turn'],
    ['Spell Shield', 'hurt', 'roll 3d6'],
    ['Reflecting', 'hurt', 'Reaction when you take damage from a spell attack'],
    ['Iron Will', 'save', '+3 on challenges against being charmed or feared'],
    ['Nimble', 'check', '+3 on athletics challenges'],
    ['Mind Sharpener', 'save', '+3 on saving throws against being charmed or frightened'],
    ['Spell Penetration', 'cast', 'ignore 3'],
    ['Improved Familiar', 'cast', 'increased by 3 × your level'],
    ['Empowered Casting', 'cast', 'upcast by 3 level(s) at no extra cost'],
    ['Quickened Casting', 'cast', '3 time(s) per long rest'],
])('item effects: %s appears with its source in the %s reminder group', (name, trigger, expected) => {
    const current = character()
    current.inventory[0].type = 'Wand'
    current.inventory[0].tier = 3
    current.inventory[0].effects = [{ name }]
    expect(rules.itemReminders(current, [trigger])[0]).toContain(expected)
    expect(rules.itemReminders(current, [trigger])[0]).toContain(`Test weapon: ${name}`)
    expect(rules.itemReminders({ ...current, equipped: {} }, [trigger])).toEqual([])
    const { renderer } = mountControlled(Resources, current)
    try {
        const group = renderer.root.findAllByType('details').find((entry) => textContent(entry.findByType('summary')).toLowerCase() === trigger)
        expect(textContent(group)).toContain(expected)
        if (trigger === 'cast') expect(rules.rollSpell(current, spell, () => 0.5).reminders.join(' ')).toContain(expected)
    } finally {
        act(() => renderer.unmount())
    }
})

test('item effects: long-rest pools have the stated limits and survive a short rest', () => {
    const current = character()
    current.inventory[0].effects = ['Arcane Recovery', 'Swift', 'Reflecting', 'Empowered Casting', 'Quickened Casting'].map((name) => ({ name }))
    current.inventory[0].tier = 3
    const pools = rules.featurePools(current)
    expect(pools.map(({ label, max, recharge }) => ({ label, max, recharge }))).toEqual([
        { label: 'Test weapon: Arcane Recovery', max: 1, recharge: 'short' },
        { label: 'Test weapon: Swift', max: 3, recharge: 'long' },
        { label: 'Test weapon: Reflecting', max: 1, recharge: 'long' },
        { label: 'Test weapon: Empowered Casting', max: 1, recharge: 'long' },
        { label: 'Test weapon: Quickened Casting', max: 3, recharge: 'long' },
    ])
    current.poolsUsed = Object.fromEntries(pools.map((pool) => [pool.resource, 1]))
    const { renderer, saved } = mountControlled(Resources, current)
    try {
        act(() => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Short rest').props.onClick())
        expect(rules.featurePools(saved.at(-1)).map((pool) => pool.used)).toEqual([0, 1, 1, 1, 1])
        expect(rules.featurePools({ ...saved.at(-1), poolsUsed: {} }).map((pool) => pool.used)).toEqual([0, 0, 0, 0, 0])
    } finally {
        act(() => renderer.unmount())
    }
})

test.each([[0, 6], [8, 10]])('item effects: Arcane Recovery restores from %i to %i points and spends its short-rest use', (before, after) => {
    const current = character()
    current.inventory[0].effects = [{ name: 'Arcane Recovery' }]
    current.inventory[0].tier = 3
    current.currentSpellPoints = before
    current.maxSpellPoints = 10
    const [pool] = rules.featurePools(current)
    expect(pool).toMatchObject({ max: 1, recharge: 'short', recoverSpellPoints: 6 })
    expect(rules.recoverItemSpellPoints({ ...current, equipped: {} }, pool.resource)).toBeNull()
    const { renderer, saved } = mountControlled(Resources, current)
    try {
        const recover = () => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Recover')
        expect(recover().props.disabled).toBe(false)
        act(() => recover().props.onClick())
        expect(saved.at(-1)).toMatchObject({ currentSpellPoints: after, poolsUsed: { [pool.resource]: 1 } })
        expect(current.currentSpellPoints).toBe(before)
        expect(recover().props.disabled).toBe(true)
        expect(rules.recoverItemSpellPoints(saved.at(-1), pool.resource)).toBeNull()
        act(() => renderer.root.findAllByType('button').find((button) => textContent(button) === 'Short rest').props.onClick())
        expect(saved.at(-1).currentSpellPoints).toBe(after)
        expect(saved.at(-1).poolsUsed[pool.resource]).toBe(0)
        expect(recover().props.disabled).toBe(after === 10)
    } finally {
        act(() => renderer.unmount())
    }
})

test('item effects: Arcane Recovery cannot spend a use at maximum points', () => {
    const current = character()
    current.inventory[0].effects = [{ name: 'Arcane Recovery' }]
    current.maxSpellPoints = current.currentSpellPoints
    const [pool] = rules.featurePools(current)
    expect(rules.recoverItemSpellPoints(current, pool.resource)).toBeNull()
    expect(current.poolsUsed).toBeUndefined()
})

test('item effects: saved item descriptions use current rest and spell-point wording', () => {
    const effects = load(path.resolve(__dirname, '../../utilities/itemEffects.json'))
    expect(JSON.stringify(effects)).not.toMatch(/spell slot/i)
    const current = character()
    current.inventory[0].effects = [
        { name: 'Swift', description: 'Once per combat' },
        { name: 'Arcane Recovery', description: 'Recover spell slots' },
        { name: 'Empowered Casting', description: 'Spend a higher spell slot' },
    ]
    const { renderer } = mountControlled(InventoryModal, current)
    try {
        const text = textContent(renderer.toJSON())
        expect(text).toContain('1 time(s) per long rest')
        expect(text).toContain('recover spell points equal to 1 × 2')
        expect(text).toContain('upcast by 1 level(s) at no extra cost')
        expect(text).not.toMatch(/per combat|spell slot/i)
    } finally {
        act(() => renderer.unmount())
    }
})
