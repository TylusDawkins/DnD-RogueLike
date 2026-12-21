import type { Feature, Character } from "../types";

const fighter = "Fighter"
const hybrid = "Hybrid"
const mage = "Mage"

const features: Feature[] = [
    {
        name: "Rage",
        classes: [fighter],
        dependency: null,
        description: "On your turn, you can enter a rage as a bonus action. While Raging: You have advantage on Physical checks and Physical saving throws, when you make a melee weapon attack using Physical, you gain a bonus to the damage roll that increases as you gain levels as a barbarian, as shown in the Rage Damage column of the table, and you have resistance to bludgeoning, piercing, and slashing damage. If you are able to cast spells, you can't cast them or concentrate on them while raging. Your rage lasts for 1 minute. It ends early if you are knocked unconscious or if your turn ends and you haven't attacked a hostile creature since your last turn or taken damage since then. You can also end your rage on your turn as a bonus action. You have {level} uses, regained on a long rest.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        pool: { resource: "Rage", perStack: 1, recharge: "long", unit: "uses" }
    },
    {
        name: "Unarmored Defense",
        classes: [fighter],
        dependency: null,
        description: "While you are not wearing any armor, your armor class equals 10 + your Physical modifier + your Fortitude modifier. You can use a shield and still gain this benefit.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Reckless Attack",
        classes: [fighter],
        dependency: null,
        description: "You can throw aside all concern for defense to attack with fierce desperation. When you make your first attack on your turn, you can decide to attack recklessly. Doing so gives you advantage on melee weapon attack rolls using Physical during this turn, but attack rolls against you have advantage until your next turn.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Danger Sense",
        classes: [fighter],
        dependency: null,
        description: "You gain an uncanny sense of when things nearby aren't as they should be, giving you an edge when you dodge away from danger. You have advantage on Physical saving throws against effects that you can see, such as traps and spells. To gain this benefit, you can't be blinded, deafened, or incapacitated.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Extra Attack",
        classes: [fighter, hybrid],
        dependency: null,
        description: "You can attack {level + 1} times, instead of once, whenever you take the Attack action on your turn.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        modifiers: [{ stat: "attacks", amount: "stacks" }]
    },
    {
        name: "Fast Movement",
        classes: [fighter],
        dependency: null,
        description: "Your speed increases by 10 feet while you aren't wearing heavy armor.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Feral Instinct",
        classes: [fighter],
        dependency: null,
        description: "Your instincts are so honed that you have advantage on initiative rolls. Additionally, if you are surprised at the beginning of combat and aren't incapacitated, you can act normally on your first turn, but only if you enter your rage before doing anything else on that turn.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Brutal Critical",
        classes: [fighter],
        dependency: null,
        description: "When you score a critical hit with a melee weapon, roll {level} additional weapon damage dice. These extra dice are not doubled by the critical hit.",
        conflicts: [null],
        tier: 2,
        stackable: true,
        maxStacks: 999,
        rider: { dice: "stacks", die: "weapon", requires: "melee", onCrit: true }
    },
    {
        name: "Relentless Rage",
        classes: [fighter],
        dependency: "Rage",
        description: "Your rage can keep you fighting despite grievous wounds. If you drop to 0 hit points while you're raging and don't die outright, you can make a DC 10 Fortitude saving throw. If you succeed, you drop to 1 hit point instead. Each time you use this feature after the first, the DC increases by 5. When you finish a short or long rest, the DC resets to 10.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Persistent Rage",
        classes: [fighter],
        dependency: "Rage",
        description: "Your rage is so fierce that it ends early only if you fall unconscious or if you choose to end it.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Indomitable Might",
        classes: [fighter],
        dependency: null,
        description: "If your total for a Physical check is less than your Physical score, you can use that score in place of the total.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Primal Champion",
        classes: [fighter],
        dependency: null,
        description: "You embody the power of the wilds. Your Physical and Fortitude scores increase by 4. Your maximum for those scores is now 24.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fighting Style",
        classes: [fighter, hybrid],
        dependency: null,
        description: "Choose one (a fighting style can't be taken twice). Choose one: Archery, +2 to ranged attack rolls. Defense, +1 AC while wearing armor. Dueling, +2 damage with a one-handed melee weapon and no other weapon. Great Weapon Fighting, reroll a 1 or 2 on melee damage dice with a two-handed or versatile weapon and use the new roll. Protection, reaction to impose disadvantage on an attack against a creature within 5 feet, requires a shield. Two-Weapon Fighting, add your ability modifier to the damage of the off-hand attack. Other options listed on the page: Blind Fighting (blindsight 10 ft), Interception (reaction to reduce damage to a nearby ally by 1d10 + proficiency bonus), Superior Technique (one Battle Master maneuver and one d6 superiority die, regained on a short or long rest), Thrown Weapon Fighting (draw a thrown weapon as part of an attack, +2 damage on thrown hits), Unarmed Fighting (unarmed strikes deal 1d6 or 1d8 bludgeoning plus Physical modifier, and 1d4 to a grappled creature at the start of your turn). UA-only options: Close Quarters Shooter, Mariner, Tunnel Fighter.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 5
    },
    {
        name: "Action Surge",
        classes: [fighter],
        dependency: null,
        description: "You can push yourself beyond your normal limits for a moment. On your turn, you can take one additional action on top of your regular action and a possible bonus action. Once you use this feature, you must finish a short or long rest before you can use it again. Starting at 17th level, you can use it twice before a rest, but only once on the same turn.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Indomitable",
        classes: [fighter],
        dependency: null,
        description: "You can reroll a saving throw that you fail. If you do so, you must use the new roll, and you can't use this feature again until you finish a long rest. You can use this feature twice between long rests starting at 13th level and three times between long rests starting at 17th level.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Martial Arts",
        classes: [fighter],
        dependency: null,
        description: "While unarmed or wielding only monk weapons (shortswords and simple melee weapons without the two-handed or heavy property), and not wearing armor or using a shield: use Physical for unarmed strike and monk weapon attack and damage rolls. Unarmed strikes deal 1d4 bludgeoning damage instead of the normal damage. Improved Martial Arts increases this die. When you take the Attack action with an unarmed strike or monk weapon, you can make one unarmed strike as a bonus action, if you haven't used your bonus action this turn.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved Martial Arts",
        classes: [fighter],
        dependency: "Martial Arts",
        description: "Each stack raises your martial arts die one size: d4, d6, d8, d10, d12.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 4
    },
    {
        name: "Ki",
        classes: [fighter],
        dependency: null,
        description: "Starting at level 2, you have ki points equal to your level × {level}, which fuel ki features. Ki points return when you finish a short or long rest, but at least 30 minutes of that rest must be meditation. Ki save DC is 8 + proficiency bonus + Mental modifier. Known features: Flurry of Blows (spend 1 ki right after taking the Attack action to make two unarmed strikes as a bonus action), Patient Defense (spend 1 ki to take the Dodge action as a bonus action), Step of the Wind (spend 1 ki to take the Disengage or Dash action as a bonus action, and double your jump distance for the turn).",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        pool: { resource: "Ki", perStack: 1, perLevel: true, recharge: "short", unit: "points" }
    },
    {
        name: "Unarmored Movement",
        classes: [fighter],
        dependency: null,
        description: "Your speed increases by 10 feet while you are not wearing armor or wielding a shield. The bonus becomes 15 feet at level 6, 20 feet at level 10, 25 feet at level 14 and 30 feet at level 18. At 9th level, you gain the ability to move along vertical surfaces and across liquids on your turn without falling during the move.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Deflect Missiles",
        classes: [fighter],
        dependency: "Ki",
        description: "You can use your reaction to deflect or catch the missile when you are hit by a ranged weapon attack. When you do so, the damage you take from the attack is reduced by 1d10 + your Physical modifier + your level.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Stunning Strike",
        classes: [fighter],
        dependency: "Ki",
        description: "You can interfere with the flow of ki in an opponent's body. When you hit another creature with a melee weapon attack, you can spend 1 ki point to attempt a stunning strike. The target must succeed on a Fortitude saving throw or be stunned until the end of your next turn.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Ki-Empowered Strikes",
        classes: [fighter],
        dependency: "Ki",
        description: "Your unarmed strikes count as magical for the purpose of overcoming resistance and immunity to nonmagical attacks and damage.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Evasion",
        classes: [fighter],
        dependency: null,
        description: "Your instinctive agility lets you dodge out of the way of certain area effects, such as a blue dragon's lightning breath or a fireball spell. When you are subjected to an effect that allows you to make a Physical saving throw to take only half damage, you instead take no damage if you succeed on the saving throw, and only half damage if you fail.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Diamond Soul",
        classes: [fighter],
        dependency: "Ki",
        description: "Your mastery of ki grants you proficiency in all saving throws. Additionally, whenever you make a saving throw and fail, you can spend 1 ki point to reroll it and take the second result.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Sneak Attack",
        classes: [fighter],
        dependency: null,
        description: "You know how to strike subtly and exploit a foe's distraction. Once per turn, you can deal an extra {level}d6 damage to one creature you hit with an attack if you have advantage on the attack roll. The attack must use a finesse or a ranged weapon. You don't need advantage on the attack roll if an ally is within 5 feet of the target, that ally isn't incapacitated, and you don't have disadvantage on the attack roll. This conditional damage is rolled with your first attack and shown separately from its total.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        rider: { dice: "stacks", die: 6, requires: "finesseOrRanged", oncePerTurn: true, condition: "Advantage, or an ally within 5 ft of the target who isn't incapacitated while you don't have disadvantage" }
    },
    {
        name: "Cunning Action",
        classes: [fighter],
        dependency: null,
        description: "Your quick thinking and agility allow you to move and act quickly. You can take a bonus action on each of your turns in combat. This action can be used only to take the Dash, Disengage, or Hide action.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Uncanny Dodge",
        classes: [fighter],
        dependency: null,
        description: "When an attacker that you can see hits you with an attack, you can use your reaction to halve the attack's damage against you.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Blindsense",
        classes: [fighter],
        dependency: null,
        description: "If you are able to hear, you are aware of the location of any hidden or invisible creature within 10 feet of you.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Elusive",
        classes: [fighter],
        dependency: null,
        description: "You are so evasive that attackers rarely gain the upper hand against you. No attack roll has advantage against you while you aren't incapacitated.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Stroke of Luck",
        classes: [fighter],
        dependency: null,
        description: "You have an uncanny knack for succeeding when you need to. If your attack misses a target within range, you can turn the miss into a hit. Alternatively, if you fail an ability check, you can treat the d20 roll as a 20. Once you use this feature, you can't use it again until you finish a short or long rest.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Ability Score Improvement",
        classes: [fighter, hybrid, mage],
        dependency: null,
        description: "You can increase one ability score of your choice by 2, or you can increase two ability scores of your choice by 1. As normal, you can't increase an ability score above 20 using this feature.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 9999,
        cb: (char: Character, setChar: (c: Character) => void) => {
            const charCopy = { ...char }
            charCopy.pointsLeft += 2
            setChar(charCopy)
        }
    },
    {
        name: "Shield Master",
        classes: [fighter],
        dependency: null,
        description: "While wielding a shield: (1) when you take the Attack action, you can use a bonus action to shove a creature within 5 feet with your shield. (2) If you aren't incapacitated, add your shield's AC bonus to Physical saving throws against spells or harmful effects that target only you. (3) If an effect lets you make a Physical save for half damage, you can use your reaction to take no damage on a successful save, using your shield to block the effect.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:shield-master"
    },
    {
        name: "Sentinel",
        classes: [fighter],
        dependency: null,
        description: "(1) When you hit a creature with an opportunity attack, its speed drops to 0 for the rest of the turn. (2) Creatures still provoke your opportunity attacks even if they take the Disengage action before leaving your reach. (3) When a creature within 5 feet of you attacks a target other than you (and that attacker doesn't also have this feat), you can use your reaction to make a melee weapon attack against it.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:sentinel"
    },
    {
        name: "Savage Attacker",
        classes: [fighter],
        dependency: null,
        description: "Once per turn, when you roll damage for a melee weapon attack, you can reroll the weapon's damage dice and use either total.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:savage-attacker"
    },
    {
        name: "Polearm Master",
        classes: [fighter],
        dependency: null,
        description: "(1) When you take the Attack action and attack with only a glaive, halberd, quarterstaff, or spear, you can use a bonus action to strike with the weapon's other end. That strike uses the same ability modifier as the main attack, deals bludgeoning damage, and uses a d4 damage die. (2) While wielding a glaive, halberd, pike, quarterstaff, or spear, creatures provoke opportunity attacks from you when they enter your reach with that weapon.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:polearm-master"
    },
    {
        name: "Heavy Armor Master",
        classes: [fighter],
        dependency: null,
        description: "Requires proficiency with heavy armor. Your Physical score increases by 1, to a maximum of 20. While wearing heavy armor, you take 3 less damage from nonmagical bludgeoning, piercing, and slashing attacks.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:heavy-armor-master",
        cb: (char: Character, setChar: (c: Character) => void) => {
            const charCopy = { ...char }
            charCopy.stats.physical += 1
            setChar(charCopy)
        }
    },
    {
        name: "Great Weapon Master",
        classes: [fighter],
        dependency: null,
        description: "(1) When you get a critical hit with a melee weapon, or a melee weapon hit drops a creature to 0 hit points, you can make one extra melee attack as a bonus action. (2) Before a melee attack with a heavy weapon you're proficient with, you can take a -5 penalty to the attack roll. If it hits, add +10 to the damage.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:great-weapon-master"
    },
    {
        name: "Dual Wielder",
        classes: [fighter],
        dependency: null,
        description: "(1) +1 AC while you wield a separate melee weapon in each hand. (2) You can use two-weapon fighting even when the one-handed melee weapons you wield aren't light. (3) You can draw or stow two one-handed weapons when you would normally draw or stow only one.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:dual-wielder"
    },
    {
        name: "Defensive Duelist",
        classes: [fighter],
        dependency: null,
        description: "When you are wielding a finesse weapon with which you are proficient and another creature hits you with a melee attack, you can use your reaction to add your proficiency bonus to your AC for that attack, potentially causing the attack to miss you.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:defensive-duelist"
    },
    {
        name: "Ancestral Protectors",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (3rd level) When you enter a rage, spectral warriors appear. While raging, the first creature you hit with an attack on your turn becomes their target. Until the start of your next turn, that target has disadvantage on attack rolls that aren't against you. If the target hits a creature other than you, that creature has resistance to the damage from that attack. The effect on the target ends early if your rage ends.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Spirit Shield",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (6th level) While raging, when another creature you can see within 30 feet takes damage, you can use your reaction to reduce that damage by 2d6. The reduction increases to 3d6 at level 10 and 4d6 at level 14.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Vengeful Ancestors",
        classes: [fighter],
        dependency: "Spirit Shield",
        description: "Requires Spirit Shield. (14th level) When you use Spirit Shield to reduce an attack's damage, the attacker takes force damage equal to the amount your Spirit Shield prevents.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Form of the Beast",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (3rd level) When you rage, you manifest a natural weapon until the rage ends, chosen each time you rage. It counts as a simple melee weapon, and you add Physical modifier to its attack and damage rolls. Bite: 1d8 piercing damage. Once per turn, when you damage a creature with it while below half your hit points, regain hit points equal to your proficiency bonus. Claws: 1d6 slashing damage, usable with an empty hand. Once per turn, when you attack with a claw using the Attack action, make one additional claw attack as part of that action. Tail: 1d8 piercing damage with reach. When a creature you can see within 10 feet hits you with an attack, use your reaction to roll a d8 and add it to your AC, which may make the attack miss.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Bestial Soul",
        classes: [fighter],
        dependency: "Form of the Beast",
        description: "Requires Form of the Beast. (6th level) Your natural weapons count as magical for overcoming resistance and immunity to nonmagical attacks and damage. When you finish a short or long rest, choose one benefit that lasts until you finish another short or long rest: a swimming speed equal to your walking speed and the ability to breathe underwater; a climbing speed equal to your walking speed and the ability to climb difficult surfaces, including upside down on ceilings, without an ability check; or, when you jump, make a Physical (Athletics) check and extend the jump by feet equal to the total, once per turn.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Infectious Fury",
        classes: [fighter],
        dependency: "Bestial Soul",
        description: "Requires Bestial Soul. (10th level) When you hit a creature with a natural weapon while raging, it must make a Mental save, DC 8 + Physical modifier + proficiency bonus, or you choose one effect: it must use its reaction to make a melee attack against another creature you choose that you can see, or it takes 2d12 psychic damage. You can use this feature a number of times equal to your proficiency bonus, regaining all uses on a long rest.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Frenzy",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (3rd level) When you rage, you can go into a frenzy. For the rage's duration, you can make one melee weapon attack as a bonus action on each of your turns after the one you start the frenzy on. When the rage ends, you gain one level of exhaustion.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Mindless Rage",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (6th level) While raging, you can't be charmed or frightened. If you're charmed or frightened when you enter a rage, that effect is suspended until the rage ends.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Intimidating Presence",
        classes: [fighter],
        dependency: null,
        description: "(10th level) As an action, frighten one creature you can see within 30 feet. The creature must be able to see or hear you and make a Mental save against DC 8 + proficiency bonus + Mental modifier. On a failed save, it is frightened of you until the end of your next turn. On later turns you can use your action to extend the effect to the end of your next turn. The effect ends if the creature ends its turn out of your line of sight or more than 60 feet away. If the creature succeeds on its save, you can't use this feature on it again for 24 hours.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Retaliation",
        classes: [fighter],
        dependency: null,
        description: "(14th level) When a creature within 5 feet deals damage to you, you can use your reaction to make a melee weapon attack against it.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Giant's Havoc",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (3rd level) While raging: a successful Physical-based ranged attack with a thrown weapon adds your rage damage bonus to the damage roll. Your reach increases by 5 feet. If you're smaller than Large, you become Large along with your gear. If there's no room, your size stays the same.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Elemental Cleaver",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (6th level) When you enter a rage, you can infuse one weapon you're holding with acid, cold, fire, thunder, or lightning. While you wield it during the rage: its damage type becomes the chosen type and it deals an extra 1d6 of that type on a hit (2d6 at level 14, see Demiurgic Colossus); it gains the thrown property (normal range 20 feet, long range 60 feet) and returns to your hand right after it hits or misses; its benefits are suppressed while anyone else wields it. As a bonus action while raging and holding it, you can change its damage type to another option on the list.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Mighty Impel",
        classes: [fighter],
        dependency: "Giant's Havoc",
        description: "Requires Giant's Havoc. (10th level) As a bonus action while raging, move one Medium or smaller creature within your reach to an unoccupied space you can see within 30 feet of you. An unwilling creature can avoid this with a Physical save, DC 8 + proficiency bonus + Physical modifier. If the moved creature has no surface or liquid to support it, it falls, takes falling damage, and lands prone.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Demiurgic Colossus",
        classes: [fighter],
        dependency: "Mighty Impel",
        description: "Requires Mighty Impel. (14th level) When you rage: your reach increases by 10 feet; you can choose to become Large or Huge; Mighty Impel can move creatures that are Large or smaller; and Elemental Cleaver's extra damage increases to 2d6.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Storm Aura",
        classes: [fighter],
        dependency: "Rage",
        description: "Requires Rage. (3rd level) While raging, you emanate a 10-foot aura in all directions that doesn't extend through total cover. The aura activates when you enter your rage, and you can reactivate it on each of your turns as a bonus action. Choose desert, sea, or tundra; you can change this choice whenever you gain a level. Save DC: 8 + proficiency bonus + Physical modifier. Desert: each other creature in the aura takes 2 fire damage, rising to 3 at level 5, 4 at level 10, 5 at level 15, and 6 at level 20. Sea: choose one other visible creature in the aura; it makes a Physical save, taking 1d6 lightning damage on a failure or half on a success, rising to 2d6 at level 10, 3d6 at level 15, and 4d6 at level 20. Tundra: each creature you choose in the aura gains 2 temporary hit points, rising to 3 at level 5, 4 at level 10, 5 at level 15, and 6 at level 20.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Storm Soul",
        classes: [fighter],
        dependency: "Storm Aura",
        description: "Requires Storm Aura. (6th level) These benefits apply even when your aura isn't active. Desert: fire resistance, ignore the effects of extreme heat from the DMG, and as an action touch an unattended, unworn flammable object to set it on fire. Sea: lightning resistance, the ability to breathe underwater, and a 30-foot swimming speed. Tundra: cold resistance, ignore the effects of extreme cold from the DMG, and as an action touch water to turn a 5-foot cube of it into ice, which melts after 1 minute (the action fails if a creature is in the cube).",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Shielding Storm",
        classes: [fighter],
        dependency: "Storm Soul",
        description: "Each creature you choose gains the damage resistance from Storm Soul while it is inside your Storm Aura.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Raging Storm",
        classes: [fighter],
        dependency: "Shielding Storm",
        description: "Effect depends on the Storm Aura environment you chose. Desert: after a creature in your aura hits you, reaction to force a Physical save; on a failure it takes fire damage equal to half your total level. Sea: when you hit a creature in your aura, reaction to force a Physical save; on a failure it is knocked prone. Tundra: whenever the aura activates, pick one visible creature in it to make a Physical save; on a failure its speed is 0 until the start of your next turn. Aura save DC is 8 + proficiency bonus + Fortitude modifier.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Totem Spirit",
        classes: [fighter],
        dependency: "Rage",
        description: "While raging, pick one totem animal and gain its benefit. Bear: resistance to all damage except psychic. Eagle: enemies have disadvantage on opportunity attacks against you, and you can Dash as a bonus action; heavy armor blocks this. Elk: walking speed +15 ft; heavy armor blocks this. Tiger: long jump +10 ft and high jump +3 ft. Wolf: allies have advantage on melee attacks against hostile creatures within 5 ft of you.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Aspect of the Beast",
        classes: [fighter],
        dependency: "Totem Spirit",
        description: "Gain one totem benefit from any animal, which can match Totem Spirit or differ from it. Bear: carrying capacity doubles and you have advantage on Physical checks to push, pull, lift or break objects. Eagle: see up to 1 mile without difficulty and make out details as if 100 ft away; dim light does not impose disadvantage on Mental (Perception) checks. Elk: travel pace doubles, and up to ten companions within 60 ft also get the doubled pace while you are not incapacitated. Tiger: proficiency in two of Athletics, Acrobatics, Stealth or Survival. Wolf: track creatures at a fast pace and move stealthily at a normal pace.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Totemic Attunement",
        classes: [fighter],
        dependency: "Aspect of the Beast",
        description: "Gain one totem benefit from any animal (same or different), each active only while raging. Bear: hostile creatures within 5 ft have disadvantage on attacks against anyone other than you or other characters with this feature; creatures that cannot see or hear you, or cannot be frightened, are immune. Eagle: flying speed equal to your walking speed in short bursts; you fall if you end your turn in the air with nothing holding you up. Elk: as a bonus action during your move, pass through the space of a Large or smaller creature; it makes a Physical save vs DC 8 + Physical modifier + proficiency bonus, and on a failure is knocked prone and takes 1d12 + Physical modifier bludgeoning. Tiger: after moving 20 ft in a straight line toward a Large or smaller target, bonus action for one extra melee attack against it before the attack. Wolf: as a bonus action, knock a Large or smaller creature prone on a melee hit.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Wild Surge",
        classes: [fighter],
        dependency: "Rage",
        description: "When you enter rage, roll a d8 on the Wild Surge table and apply the result. Saves use DC 8 + proficiency bonus for your total level + Fortitude modifier.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        table: {
            die: 8,
            rows: [
                { roll: 1, name: "Shadowy tendrils", effect: "Each creature within 30 ft makes a Fortitude save or takes 1d12 necrotic damage, and you gain 1d12 temporary HP.", dice: "1d12 necrotic" },
                { roll: 2, name: "Teleport", effect: "Teleport up to 30 ft to a visible unoccupied space, and you can repeat this as a bonus action each turn while raging." },
                { roll: 3, name: "Intangible spirit", effect: "An intangible spirit appears within 5 ft of a creature within 30 ft and explodes at the end of your turn, forcing creatures within 5 ft to make a Physical save or take 1d6 force damage, and you can repeat this as a bonus action while raging.", dice: "1d6 force" },
                { roll: 4, name: "Force weapons", effect: "While raging, your weapons gain the light and thrown (20/60) properties, deal an extra 1d6 force damage, and return to your hand at the end of the turn after being thrown.", dice: "1d6 force" },
                { roll: 5, name: "Retribution", effect: "While raging, a creature that hits you with an attack takes 1d6 force damage.", dice: "1d6 force" },
                { roll: 6, name: "Protective lights", effect: "While raging, you and allies within 10 ft gain +1 AC." },
                { roll: 7, name: "Vines", effect: "While raging, the ground within 15 ft of you is difficult terrain for your enemies." },
                { roll: 8, name: "Light bolt", effect: "A creature you can see within 30 ft makes a Fortitude save or takes 1d6 radiant damage and is blinded until the start of your next turn, and you can repeat this as a bonus action while raging.", dice: "1d6 radiant" },
            ],
        }
    },
    {
        name: "Unstable Backlash",
        classes: [fighter],
        dependency: "Wild Surge",
        description: "While raging, immediately after you take damage or fail a saving throw, you may use your reaction to roll on the Wild Surge table and apply that result in place of your current Wild Surge effect.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Controlled Surge",
        classes: [fighter],
        dependency: "Unstable Backlash",
        description: "Whenever you roll on the Wild Surge table, roll twice and choose which result to use. If both dice show the same number, ignore that result and choose any effect on the table instead.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Divine Fury",
        classes: [fighter],
        dependency: "Rage",
        description: "While raging, the first creature you hit each turn with a weapon attack takes an extra 1d6 + half your total level in damage. Choose necrotic or radiant when you gain this feature.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fanatical Focus",
        classes: [fighter],
        dependency: "Rage",
        description: "While raging, if you fail a saving throw you may reroll it and must use the new result. Usable once per rage.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Zealous Presence",
        classes: [fighter],
        dependency: "Divine Fury",
        description: "As a bonus action, let out a battle cry. Up to ten other creatures of your choice within 60 ft that can hear you gain advantage on attack rolls and saving throws until the start of your next turn. Usable once, then a long rest is needed to use it again.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Rage Beyond Death",
        classes: [fighter],
        dependency: "Zealous Presence",
        description: "While raging, having 0 HP does not knock you unconscious. You still make death saves and take normal damage effects at 0 HP. If failed death saves would kill you, you do not die until your rage ends, and you die then only if you are still at 0 HP.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Infusion",
        classes: [hybrid],
        dependency: null,
        description: "Infuse Item (2nd level): at the end of a long rest, touch nonmagical objects to turn them into magic items, using your known infusions. Known infusions: 4 at 2nd level, 6 at 6th, 8 at 10th, 10 at 14th, 12 at 18th; you may swap one known infusion each time you gain a level. Infused items at once: 2 at 2nd level, 3 at 6th, 4 at 10th, 5 at 14th, 6 at 18th. An infusion lasts until you die or replace it; after death it vanishes after a number of days equal to your Mental modifier (minimum 1). Each infusion works only on certain object types, can be in only one object, and an object holds only one of your infusions. Exceeding your limit ends your oldest infusion. If an item needs attunement, you may attune to it the moment you infuse it.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/artificer"
    },
    {
        name: "Magic Item Adept",
        classes: [hybrid],
        dependency: null,
        description: "You can attune to up to four magic items at once. Crafting a common or uncommon magic item takes a quarter of the usual time and half the usual gold.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Magic Item Savant",
        classes: [hybrid],
        dependency: "Magic Item Adept",
        description: "You can attune to up to five magic items at once. You ignore class, race, spell and level requirements for attuning to or using magic items.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Magic Item Master",
        classes: [hybrid],
        dependency: "Magic Item Savant",
        description: "You can attune to up to six magic items at once.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Soul of Artifice",
        classes: [hybrid],
        dependency: "Magic Item Master",
        description: "You gain a +1 bonus to all saving throws for each magic item you are attuned to. If you drop to 0 HP without being killed outright, you may use your reaction to end one of your infusions and drop to 1 HP instead.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Experimental Elixir",
        classes: [hybrid],
        dependency: null,
        description: "When you finish a long rest, make one experimental elixir in an empty flask you touch: roll a d6 on the elixir table below; its effect triggers when someone drinks it. Drinking it, or giving it to an incapacitated creature, takes an action. You may spend a spell slot of 1st level or higher, as your action, to make one more. An elixir lasts until drunk or until the end of your next long rest. You must carry alchemist's supplies. 2 elixirs per long rest at 6th level, 3 at 15th; each needs its own flask. Table: 1 Healing: drinker regains 2d4 + Mental modifier HP. 2 Swiftness: walking speed +10 ft for 1 hour. 3 Resilience: +1 AC for 10 minutes. 4 Boldness: drinker adds a d4 to every attack roll and saving throw for 1 minute. 5 Flight: 10 ft flying speed for 10 minutes. 6 Transformation: drinker is transformed as if by Alter Self, chosen by you, for 10 minutes.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        table: {
            die: 6,
            rows: [
                { roll: 1, name: "Healing", effect: "Regain 2d4 + Mental modifier HP.", dice: "2d4 + Mental" },
                { roll: 2, name: "Swiftness", effect: "Gain +10 ft walking speed for 1 hour." },
                { roll: 3, name: "Resilience", effect: "Gain +1 AC for 10 minutes." },
                { roll: 4, name: "Boldness", effect: "Add 1d4 to attack rolls and saving throws for 1 minute." },
                { roll: 5, name: "Flight", effect: "Gain a 10 ft flying speed for 10 minutes." },
                { roll: 6, name: "Transformation", effect: "Alter your body as Alter Self for 10 minutes." },
            ],
        }
    },
    {
        name: "Restorative Reagents",
        classes: [hybrid],
        dependency: "Experimental Elixir",
        description: "A creature that drinks your experimental elixir gains 2d6 + Mental modifier temp HP (minimum 1). Using alchemist's supplies as your spellcasting focus, you can cast Lesser Restoration without a spell slot or preparing it, a number of times equal to your Mental modifier (minimum once); all uses return on a long rest.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Chemical Mastery",
        classes: [hybrid],
        dependency: "Experimental Elixir",
        description: "You gain resistance to acid and poison damage and are immune to the poisoned condition. Using alchemist's supplies as your focus, you can cast Greater Restoration and Heal without a spell slot, without preparing them, and without the material component; after casting a given spell this way, you cannot cast it this way again until a long rest.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Arcane Armor/Armor Model",
        classes: [hybrid],
        dependency: null,
        description: "As an action while holding smith's tools, turn armor you are wearing into Arcane Armor; its Physical requirement is ignored and it can serve as your spellcasting focus. It cannot be removed against your will and covers your whole body; the helmet retracts or deploys as a bonus action and replaces missing limbs. Donning or doffing takes an action; it stays Arcane Armor until you wear other armor or die. Choose the Guardian or Infiltrator model, switchable on a short or long rest with smith's tools; each model's special weapon uses Mental modifier instead of Physical for attack and damage rolls. Guardian: Thunder Gauntlets (simple melee, 1d8 thunder; a hit gives the target disadvantage on attacks against anyone other than you until the start of your next turn); Defensive Field: bonus action for temp HP equal to your total level, replacing existing temp HP, usable a number of times equal to your proficiency bonus per long rest. Infiltrator: Lightning Launcher (simple ranged, 90/300 ft, 1d6 lightning; once per turn on a hit, deal an extra 1d6 lightning); Powered Steps (walking speed +5 ft); Dampening Field (advantage on Stealth checks, cancelling out disadvantage).",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Armor Modifications",
        classes: [hybrid],
        dependency: "Arcane Armor/Armor Model",
        description: "Your Arcane Armor counts as four separate items for Infuse Item: chest piece, boots, helmet and special weapon. Each can hold one of your infusions, and infusions carry over when you change models. The maximum number of items you can infuse at once increases by 2, but the extra items must be part of your Arcane Armor.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Perfected Armor",
        classes: [hybrid],
        dependency: "Armor Modifications",
        description: "Guardian: when a Huge or smaller creature you can see ends its turn within 30 ft of you, reaction to force a Physical save against your spell save DC; on a failure, pull it up to 25 ft into an unoccupied space. If you pull it within 5 ft of you, you may make a melee weapon attack against it as part of this reaction. Usable a number of times equal to your proficiency bonus per long rest. Infiltrator: a creature that takes lightning damage from your Lightning Launcher glimmers until the start of your next turn, shedding 5 ft of dim light and giving disadvantage on attacks against you. The next attack roll against a glimmering creature has advantage, and a hit deals an extra 1d6 lightning.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Eldritch Cannon",
        classes: [hybrid],
        dependency: null,
        description: "Using woodcarver's or smith's tools, take an action to create a Small or Tiny cannon on a horizontal surface within 5 ft. Only one at a time; you cannot make another until a long rest or until you spend a spell slot. It has AC 18, hit points equal to 5 times your total level, immunity to poison and psychic damage, and its ability scores count as 10 for checks and saves; casting mending on it restores 2d6 HP. It is destroyed at 0 HP or after 1 hour, and you can dismiss it early as an action. As a bonus action, if you are within 60 ft, activate it; if it has legs it can also move up to 15 ft. Types: Flamethrower: each creature in a 15-ft cone makes a Physical save vs your spell save DC, taking 2d8 fire on a failure or half on a success; unattended flammable objects ignite. Force Ballista: ranged spell attack at a creature or object within 120 ft; on a hit, 2d8 force damage and a creature is pushed up to 5 ft. Protector: the cannon and each creature you choose within 10 ft gain temp HP of 1d8 + Mental modifier (minimum 1).",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Explosive Cannon",
        classes: [hybrid],
        dependency: "Eldritch Cannon",
        description: "Every cannon you create adds +1d8 to its damage rolls. Detonate (action): if you are within 60 ft of the cannon, it is destroyed, and each creature within 20 ft makes a Physical save vs your spell save DC, taking 3d8 force damage on a failure or half on a success.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fortified Position",
        classes: [hybrid],
        dependency: "Eldritch Cannon",
        description: "You and your allies have half cover while within 10 ft of a cannon you create. You can have two cannons at once; you can create both with one action (not with a spell slot) and activate both with one bonus action. They can be the same or different types. You still cannot create a third while you have two.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Steel Defender",
        classes: [hybrid],
        dependency: null,
        description: "Gain a construct companion with AC 15, speed 40 ft, and max HP of 2 + your Mental modifier + 5 per level (Hit Dice equal to your level). It acts right after you and only Dodges unless you spend a bonus action to order another action; it can act freely if you are incapacitated. Its melee attack is a spell attack with 5 ft reach for 1d8 + proficiency bonus force damage. Its Repair action (3/day) restores 2d8 + proficiency bonus HP to itself or a construct or object within 5 ft. Mending restores 2d6 HP to it. If it dies, you can revive it as an action within 5 ft using smith's tools by spending a spell slot of 1st level or higher, within one hour of death; it returns after 1 minute with full HP. At the end of a long rest with smith's tools you can replace it, which destroys the existing one. Its reaction, Deflect Attack, gives disadvantage to a visible creature attacking another creature within 5 ft of it.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Arcane Jolt",
        classes: [hybrid],
        dependency: "Steel Defender",
        description: "When you hit with a magic weapon attack, or your Steel Defender hits, choose one: the target takes an extra 2d6 force damage, or a creature or object you can see within 30 ft of the target regains 2d6 HP. Uses equal your Mental modifier (minimum 1), and you can use it only once per turn. All uses return on a long rest. Gained at level 9.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved Defender",
        classes: [hybrid],
        dependency: "Arcane Jolt",
        description: "Gained at level 15. Arcane Jolt's extra damage and healing both increase from 2d6 to 4d6. Steel Defender gains +2 AC. When the defender uses Deflect Attack, the attacker takes force damage equal to 1d4 + your Mental modifier.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Bardic Inspiration",
        classes: [hybrid],
        dependency: null,
        description: "As a bonus action, give one creature other than yourself within 60 ft that can hear you a d6 Bardic Inspiration die. Improved Bardic Inspiration increases this die. The creature has 10 minutes to use it and can hold only one at a time. It adds the rolled number to one ability check, attack roll, or saving throw, deciding after seeing the d20 result but before the outcome is decided. The die is lost once rolled. You can use this a number of times equal to your Mental modifier (minimum 1), and uses return on a long rest.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved Bardic Inspiration",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Each stack raises your Bardic Inspiration die one size: d6, d8, d10, d12.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 3
    },
    {
        name: "Unfailing Inspiration",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "When an ally uses your Bardic Inspiration die on a check, attack roll, or saving throw and the roll fails, the ally keeps the die so it can be used again later. No use is spent. Applies from level 6 with no further scaling.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Infectious Inspiration",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 14. When a creature within 60 ft of you uses your Bardic Inspiration die on a successful roll, you can use your reaction to give a Bardic Inspiration die to a different creature within 60 ft that can hear you, without spending your own uses. You can use this reaction a number of times equal to your Mental modifier (minimum 1), and uses return on a long rest.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Cutting Words",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 3 (College of Lore). Using your reaction and spending one Bardic Inspiration use, roll a Bardic Inspiration die and subtract the result from a creature's attack roll, ability check, or damage roll. The creature must be within 60 ft and visible to you. Use it after the creature rolls but before the outcome is decided, or before it deals damage. Creatures that cannot hear you or are immune to being charmed are unaffected. Die size and use count come from Bardic Inspiration.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Blade Flourish",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 3 (College of Swords). When you take the Attack action, your walking speed increases by 10 ft until the end of the turn. If a weapon attack hits as part of that action, you can use one flourish option, costing one Bardic Inspiration use, and only one option per turn. Defensive: the target takes extra damage equal to the die roll, and you add that number to your AC until the start of your next turn. Slashing: the target and one other creature within 5 ft of it that you can see take extra damage equal to the die roll. Mobile: the target takes extra damage equal to the die roll and is pushed up to 5 ft plus feet equal to the die roll; then you can use your reaction to move up to your speed to an empty space within 5 ft of the target.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Master's Flourish",
        classes: [hybrid],
        dependency: "Blade Flourish",
        description: "Gained at level 14. Each time you use a Blade Flourish option, roll a d6 and use that result instead of spending a Bardic Inspiration die. This does not consume Bardic Inspiration uses, but the one-option-per-turn limit still applies.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Superior Inspiration",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 20. When you roll initiative and have no Bardic Inspiration uses left, you regain one use.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Combat Inspiration",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 3 (College of Valor). A creature holding one of your Bardic Inspiration dice can add it to a weapon damage roll it just made. Alternatively, when an attack roll is made against that creature, it can use its reaction to add the die to its AC against that attack; it chooses after seeing the attack roll but before knowing whether it hits.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Psychic Blades",
        classes: [hybrid],
        dependency: "Bardic Inspiration",
        description: "Gained at level 3 (Soulknife). Whenever you take the Attack action, you can conjure a psychic blade in your free hand and attack with it. The blade is a simple finesse, thrown melee weapon with a 60 ft normal range. On a hit it deals 1d6 psychic damage plus the attack's ability modifier, and it vanishes after the attack whether it hits or misses. After attacking with it, you can make one more melee or ranged attack with a second blade as a bonus action if your other hand is free; that attack uses a 1d4 damage die instead. Blade attacks do not spend Psionic Energy dice.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Battle Magic",
        classes: [hybrid],
        dependency: null,
        description: "When you use your action to cast a spell, you can make one weapon attack as a bonus action.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Divine Strike",
        classes: [hybrid],
        dependency: null,
        description: "Once per turn when you hit a creature with a weapon attack, deal an extra {level}d8 necrotic damage to the target. This damage is rolled with your first attack.",
        conflicts: [null],
        tier: 2,
        stackable: true,
        maxStacks: 999,
        rider: { dice: "stacks", die: 8, damageType: "Necrotic", requires: "weapon", oncePerTurn: true }
    },
    {
        name: "Wild Shape",
        classes: [hybrid],
        dependency: null,
        description: "Gained at level 2. As an action, transform into a beast you have previously seen. You have {level} uses, restored on a short or long rest. Maximum beast CR is 1/4 at level 2 (no flying or swimming speed), 1/2 at level 4 (no flying speed), and 1 at level 8. The form lasts half your level, rounded down, in hours; you can spend another use to stay in it longer. End it early with a bonus action. You revert automatically if you fall unconscious, drop to 0 HP, or die. You use the beast's HP and Hit Dice; when you revert you return to your previous HP, and excess damage carries over to your normal form (it cannot reduce it below 1). You keep your alignment, personality, Mental ability scores, and proficiencies. You cannot cast spells or use the beast's legendary or lair actions.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        pool: { resource: "Wild Shape", perStack: 1, recharge: "short", unit: "uses" }
    },
    {
        name: "Beast Spells",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "Gained at level 18. You can cast many of your druid spells while in any Wild Shape form. You can perform verbal and somatic components in beast form, but you cannot provide material components.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Combat Wild Shape",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "Gained at level 2 (Circle of the Moon). You can use Wild Shape as a bonus action instead of an action. While transformed, you can use a bonus action to expend a spell slot and regain 1d8 HP per level of that slot (1st-level slot: 1d8; 2nd-level slot: 2d8; and so on).",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Halo of Spores",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "Gained at level 2 (Circle of Spores). When a creature you can see moves within 10 ft of you or starts its turn there, you can use your reaction. That creature takes necrotic damage unless it succeeds on a Fortitude saving throw against your spell save DC. The damage is 1d4, increasing to 1d6 at level 6, 1d8 at level 10, and 1d10 at level 14.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Symbiotic Entity",
        classes: [hybrid],
        dependency: "Halo of Spores",
        description: "As an action, you spend one Wild Shape use instead of transforming, and gain 4 temporary HP per level. It lasts 10 minutes, until the temporary HP are gone, or until you use Wild Shape again. While active, roll Halo of Spores damage dice a second time and add the result, and your melee weapon attacks deal an extra 1d6 necrotic damage on a hit.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fungal Infestation",
        classes: [hybrid],
        dependency: "Halo of Spores",
        description: "Gained at level 6 (Circle of Spores). When a Small or Medium beast or humanoid dies within 10 ft of you, you can use your reaction to animate it. It stands immediately with 1 HP using the Zombie stat block, remains animate for 1 hour, then collapses and dies. It acts right after your turn, obeys your mental commands, and can take only the Attack action to make one melee attack. You have uses equal to your Mental modifier (minimum 1), and all uses return on a long rest.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fungal Body",
        classes: [hybrid],
        dependency: "Halo of Spores",
        description: "Gained at level 14 (Circle of Spores). You cannot be blinded, deafened, frightened, or poisoned. Critical hits against you count as normal hits unless you are incapacitated.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Archdruid",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "Gained at level 20. You have unlimited Wild Shape uses. You can ignore verbal and somatic components of your druid spells, and also material components that have no cost and are not consumed. These apply in both normal and beast form.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Starry Form",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "Gained at level 2 (Circle of Stars). As a bonus action, expend one Wild Shape use to take this form instead of a beast form. You keep your stats; your body glows, shedding bright light in a 10 ft radius and dim light for 10 more feet. It lasts 10 minutes and ends early if you dismiss it, become incapacitated, die, or use this feature again. Choose a constellation each time you activate it: Archer makes a ranged spell attack within 60 ft on activation and as a bonus action on later turns, dealing 1d8 + Mental modifier radiant damage on a hit. Chalice, when you cast a spell using a spell slot to restore HP, lets you or another creature within 30 ft regain 1d8 + Mental modifier HP. Dragon lets you treat a d20 roll of 9 or lower as a 10 on concentration checks.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Twinkling Constellations",
        classes: [hybrid],
        dependency: "Starry Form",
        description: "Gained at level 10. The Archer and Chalice dice increase from 1d8 to 2d8. While in Starry Form with Dragon, you gain a 20 ft flying speed and can hover. At the start of each of your turns in Starry Form, you can change which constellation is shown.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Full of Stars",
        classes: [hybrid],
        dependency: "Starry Form",
        description: "Gained at level 14. While in Starry Form, you have resistance to bludgeoning, piercing, and slashing damage from nonmagical attacks.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Balm of the Summer Court",
        classes: [hybrid],
        dependency: "Wild Shape",
        description: "You have a pool of d6s equal to your level, and the pool grows as you level up. As a bonus action, choose one ally you can see within 120 ft and spend up to half your level in dice, rounded down. Roll the spent dice and add them together: the target regains that many HP and gains 1 temporary HP per die spent. All expended dice return when you finish a long rest.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "War Magic",
        classes: [hybrid],
        dependency: null,
        description: "Gained at level 7 (Eldritch Knight). When you use your action to cast a cantrip on your turn, you can make one weapon attack as a bonus action. At level 18, Improved War Magic extends this to any spell you cast with your action, not just cantrips.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved War Magic",
        classes: [hybrid],
        dependency: "War Magic",
        description: "At total level 18, when you use your action to cast a spell, you can also make one weapon attack as a bonus action.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Eldritch Strike",
        classes: [hybrid],
        dependency: "War Magic",
        description: "At total level 10, when you hit a creature with a weapon attack, that creature has disadvantage on the next saving throw it makes against a spell you cast before the end of your next turn.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Lay on Hands",
        classes: [hybrid],
        dependency: null,
        description: "You have a healing pool of 5 × your level × {level} HP, refilled on a long rest. As an action, touch a creature and restore hit points from the pool, up to what remains in it. Alternatively, spend 5 points from the pool to cure one disease or neutralize one poison, once per 5 points spent. Undead and constructs are unaffected.",
        conflicts: [null],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        pool: { resource: "Lay on Hands", perStack: 5, perLevel: true, recharge: "long", unit: "HP" }
    },
    {
        name: "Divine Smite",
        classes: [hybrid],
        dependency: null,
        description: "Starting at total level 2, when you hit with a melee weapon attack you can expend a spell slot to deal radiant damage: 2d8 for a 1st-level slot, plus 1d8 for each spell level above 1st, to a maximum of 5d8. It adds 1d8 against undead or fiends, to a maximum of 6d8 total.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Aura of Protection",
        classes: [hybrid],
        dependency: null,
        description: "Starting at total level 6, while you are conscious you and friendly creatures within 10 feet gain a bonus to saving throws equal to your Mental modifier (minimum +1). The range increases to 30 feet at total level 18.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved Divine Smite",
        classes: [hybrid],
        dependency: "Divine Smite",
        description: "Every melee weapon hit you make deals an extra 1d8 radiant damage.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1,
        rider: { dice: 1, die: 8, damageType: "Radiant", requires: "melee" }
    },
    {
        name: "Aura of Hate",
        classes: [hybrid],
        dependency: null,
        description: "Starting at total level 7, you and any fiends or undead within 10 feet gain a bonus to melee weapon damage rolls equal to your Mental modifier (minimum +1). The range increases to 30 feet at total level 18. A creature can benefit from only one paladin's Aura of Hate at a time.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Supernatural Resistance",
        classes: [hybrid],
        dependency: null,
        description: "At total level 15, you gain resistance to bludgeoning, piercing and slashing damage from nonmagical weapons.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Vigilant Rebuke",
        classes: [hybrid],
        dependency: null,
        description: "At total level 15, when you, or a creature you can see within 30 feet of you, succeeds on a Mental saving throw, you can use your reaction to deal 2d8 plus your Mental modifier in force damage to the creature that forced the save. The page sets no separate use limit beyond the reaction.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Emissary of Redemption",
        classes: [hybrid],
        dependency: null,
        description: "At total level 20, you gain resistance to all damage from other creatures, including their attacks, spells and other effects. When a creature hits you with an attack, it takes radiant damage equal to half the damage that attack dealt to you. If you attack a creature, cast a spell on it, or damage it by any means other than this feature, neither benefit works against that creature until you finish a long rest.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Protective Spirit",
        classes: [hybrid],
        dependency: null,
        description: "At total level 15, if you end your turn in combat with less than half your hit points remaining and you are not incapacitated, you regain hit points equal to 1d6 plus half your total level.",
        conflicts: [null],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Living Legend",
        classes: [hybrid],
        dependency: null,
        description: "At total level 20, as a bonus action you gain three benefits for 1 minute: advantage on Mental checks; once per turn, a missed weapon attack can instead hit; and when you fail a saving throw, you can use your reaction to reroll it and must use the new roll. Once used, it can't be used again until a long rest, unless you expend a 5th-level spell slot to use it again.",
        conflicts: [null],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Eldritch Invocations",
        classes: [hybrid],
        dependency: null,
        description: "At total level 2 you learn two invocations. You learn more as you level: 3 at total level 5, 4 at 7, 5 at 9, 6 at 12, 7 at 15 and 8 at 18. Whenever you gain a level, you can replace one known invocation with another you could learn at that level. Prerequisite levels count your total level.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },

    {
        name: "Bolstering Magic",
        classes: [hybrid],
        dependency: null,
        description: "Starting at total level 6, as an action you touch one creature (you can target yourself) and grant one benefit of your choice. For 10 minutes, the creature rolls a d3 and adds it to each attack roll and ability check. Or the creature rolls a d3 and regains one expended spell slot of a level up to the number rolled, chosen by the creature; it can't receive this benefit again until a long rest. You can use this action a number of times equal to your proficiency bonus, regaining all uses on a long rest.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Martial Adept",
        classes: [hybrid],
        dependency: null,
        description: "You learn two Battle Master maneuvers of your choice and gain one d6 superiority die. Improved Superiority Dice increases this die. If you already have superiority dice, it joins that pool. When a maneuver requires a saving throw, its DC is 8 + your proficiency bonus + your Physical modifier. Spent dice return when you finish a short or long rest.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Improved Superiority Dice",
        classes: [hybrid],
        dependency: "Martial Adept",
        description: "Each stack raises your superiority die one size: d6, d8, d10, d12.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 3
    },
    {
        name: "War Caster",
        classes: [hybrid],
        dependency: null,
        description: "Prerequisite: the ability to cast at least one spell. You have advantage on Fortitude saving throws to keep concentration on a spell when you take damage. You can perform a spell's somatic components while holding a weapon or shield in one or both hands. When a hostile creature's movement provokes an opportunity attack from you, you can use your reaction to cast a 1-action spell at that creature instead, targeting only that creature.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:war-caster"
    },
    {
        name: "Shadow Touched",
        classes: [hybrid],
        dependency: null,
        description: "Increase your Mental score by 1, to a maximum of 20. You learn Invisibility and one 1st-level Illusion or Necromancy spell of your choice. You can cast each of these spells once without a spell slot, and you regain that use on a long rest. You can also cast them with spell slots of the appropriate level. They use the ability raised by this feat.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:shadow-touched"
    },
    {
        name: "Fey Touched",
        classes: [hybrid],
        dependency: null,
        description: "Increase your Mental score by 1, to a maximum of 20. You learn Misty Step and one 1st-level Divination or Enchantment spell of your choice. You can cast each of these spells once without a spell slot, and you regain that use on a long rest. You can also cast them with spell slots of the appropriate level. They use the ability raised by this feat.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:fey-touched"
    },
    {
        name: "Ember of the Fire Giant",
        classes: [hybrid],
        dependency: null,
        description: "Prerequisites: total level 4 and the Strike of the Giants (Fire Strike) feat. Increase your Physical, Fortitude or Mental by 1, to a maximum of 20. You have resistance to fire damage. When you take the Attack action, you can replace one attack with a burst of flame in a 15-foot-radius sphere centred on you, affecting each creature you choose. Each makes a Physical save against 8 + your proficiency bonus + the modifier of the ability this feat raised. On a failure it takes 1d8 plus your proficiency bonus in fire damage and is blinded until the start of your next turn; on a success it takes half damage and is not blinded. Usable once per turn, a number of times equal to your proficiency bonus, regaining all uses on a long rest.",
        conflicts: [null],
        tier: 1,
        stackable: false,
        maxStacks: 1,
        link: "http://dnd5e.wikidot.com/feat:ember-of-the-fire-giant"
    },
    {
        name: "Arcane Ward",
        classes: [mage],
        dependency: null,
        description: "When you cast an abjuration spell of 1st level or higher, you can create a magical ward on yourself that lasts until your next long rest. It has hit points equal to twice your level + your Mental modifier and takes damage in your place; at 0 it stops absorbing but stays active. Casting another abjuration spell of 1st level or higher restores hit points to it equal to twice the spell's level. You can create the ward once per long rest.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Projected Ward",
        classes: [mage],
        dependency: "Arcane Ward",
        description: "When a creature that you can see within 30 feet of you takes damage, you can use your reaction to cause your Arcane Ward to absorb that damage. If this damage reduces the ward to 0 hit points, the warded creature takes any remaining damage.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Spell Resistance",
        classes: [mage],
        dependency: "Arcane Ward",
        description: "You have advantage on saving throws against spells.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Bladesong",
        classes: [mage],
        dependency: null,
        description: "You gain proficiency with Light Armor and one-handed weapons. You can invoke a secret elven magic called the Bladesong, provided that you aren't wearing medium or heavy armor or using a shield. It graces you with supernatural speed, agility, and focus. You can use a bonus action to start the Bladesong, which lasts for 1 minute. It ends early if you are incapacitated, if you don medium or heavy armor or a shield, or if you use two hands to make an attack with a weapon. You can also dismiss the Bladesong at any time you choose (no action required). While your Bladesong is active, you gain the following benefits: You gain a bonus to your AC equal to your Mental modifier (minimum of +1). Your walking speed increases by 10 feet. You have advantage on Physical (Acrobatics) checks. You gain a bonus to any Fortitude saving throw you make to maintain your concentration on a spell. The bonus equals your Mental modifier (minimum of +1).",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Extra Attack",
        classes: [mage],
        dependency: "Bladesong",
        description: "You can attack twice, instead of once, whenever you take the Attack action on your turn.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Song of Defense",
        classes: [mage],
        dependency: "Bladesong",
        description: "When you take damage, you can use your reaction to expend one spell slot and reduce that damage to you by an amount equal to five times the spell slot's level.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Song of Victory",
        classes: [mage],
        dependency: "Bladesong",
        description: "When you reduce a creature to 0 hit points, you gain temporary hit points equal to your Mental modifier + your level (minimum of 1).",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Chronal Shift",
        classes: [mage],
        dependency: null,
        description: "Reaction, used after you see whether a roll succeeds or fails, when you or a creature you can see within 30 feet makes an attack roll, ability check or saving throw. Force a reroll of that roll and use the new result. You have {level} uses, regained on a long rest.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 999,
        pool: { resource: "Chronal Shift", perStack: 1, recharge: "long", unit: "uses" }
    },
    {
        name: "Temporal Awareness",
        classes: [mage],
        dependency: "Chronal Shift",
        description: "You can't be surprised while you aren't incapacitated.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Convergent Future",
        classes: [mage],
        dependency: "Chronal Shift",
        description: "At total level 14, reaction, when you or a creature you can see within 60 feet makes an attack roll, ability check or saving throw, you can ignore it. You choose whether the number rolled becomes the minimum needed to succeed or one less than that. Each use costs one level of exhaustion, removed only by a long rest.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Portent",
        classes: [mage],
        dependency: null,
        description: "Glimpses of the future begin to press in on your awareness. When you finish a long rest, roll two d20s and record the numbers rolled. You can replace any attack roll, saving throw, or ability check made by you or a creature that you can see with one of these foretelling rolls. You must choose to do so before the roll, and you can replace a roll in this way only once per turn. Each foretelling roll can be used only once. When you finish a long rest, you lose any unused foretelling rolls.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Greater Portent",
        classes: [mage],
        dependency: "Portent",
        description: "The visions in your dreams intensify and paint a more accurate picture of the future. You roll three d20s for your Portent feature, rather than two.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Benign Transportation",
        classes: [mage],
        dependency: null,
        description: "You can use your action to teleport up to 30 feet to an unoccupied space that you can see. Alternatively, you can choose a space within range that is occupied by a Small or Medium creature. If that creature is willing, you both teleport, swapping places. Once you use this feature, you can't use it again until you finish a long rest or you cast a conjuration spell of 1st level or higher.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Focused Conjuration",
        classes: [mage],
        dependency: null,
        description: "While you are concentrating on a conjuration spell, your concentration can't be broken as a result of taking damage.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Durable Summons",
        classes: [mage],
        dependency: null,
        description: "Any creature that you summon or create with a conjuration spell receives 30 temporary hit points.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Sculpt Spells",
        classes: [mage],
        dependency: null,
        description: "You can create pockets of relative safety within the effects of your evocation spells. When you cast an evocation spell that affects other creatures that you can see, you can choose a number of them equal to 1 + the spell's level. The chosen creatures automatically succeed on their saving throws against the spell, and they take no damage if they would normally take half damage on a successful save.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Potent Cantrip",
        classes: [mage],
        dependency: null,
        description: "Your damaging cantrips affect even creatures that avoid the brunt of the effect. When a creature succeeds on a saving throw against your cantrip, the creature takes half the cantrip's damage (if any) but suffers no additional effect from the cantrip.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Empowered Evocation",
        classes: [mage],
        dependency: null,
        description: "You can add your Mental modifier to one damage roll of any evocation spell you cast.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Overchannel",
        classes: [mage],
        dependency: null,
        description: "You can increase the power of your simpler spells. When you cast a wizard spell of 1st through 5th level that deals damage, you can deal maximum damage with that spell. The first time you do so, you suffer no adverse effect. If you use this feature again before you finish a long rest, you take 2d12 necrotic damage for each level of the spell, immediately after you cast it. Each time you use this feature again before finishing a long rest, the necrotic damage per spell level increases by 1d12. This damage ignores resistance and immunity.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Gravity Well",
        classes: [mage],
        dependency: null,
        description: "When you cast a spell on a creature, you can move one creature 5 feet into an unoccupied space you choose, if it is willing, if your spell hits it with an attack, or if it fails a saving throw against the spell. No damage and no use limit; it rides on your existing spells.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Violent Attraction",
        classes: [mage],
        dependency: "Gravity Well",
        description: "At total level 10, reaction, you can respond to either of these within 60 feet. When a creature you can see hits with a weapon attack, the target takes an extra 1d10 damage of the weapon's type. When a creature takes fall damage, the fall deals an extra 2d10 damage. Uses equal your Mental modifier, minimum 1, regained on a long rest.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Event Horizon",
        classes: [mage],
        dependency: "Gravity Well",
        description: "At total level 14, as an action (concentration, up to 1 minute), create an area 30 feet around you. Each hostile creature in it makes a Physical save against your spell save DC when it starts its turn there. On a failure it takes 2d10 force damage and its speed becomes 0 until the start of its next turn. On a success it takes half damage and each foot of movement it spends that turn costs 2 extra feet. Use once per long rest, or by expending a spell slot of 3rd level or higher.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Illusory Self",
        classes: [mage],
        dependency: null,
        description: "You can create an illusory duplicate of yourself as an instant, almost instinctual reaction to danger. When a creature makes an attack roll against you, you can use your reaction to interpose the illusory duplicate between the attacker and yourself. The attack automatically misses you, then the illusion dissipates. Once you use this feature, you can't use it again until you finish a short or long rest.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Grim Harvest",
        classes: [mage],
        dependency: null,
        description: "Once per turn when you kill one or more creatures with a spell of 1st level or higher, you regain hit points equal to twice the spell's level, or three times its level if the spell belongs to the School of Necromancy. You don't gain this benefit for killing constructs or undead.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Undead Thralls",
        classes: [mage],
        dependency: null,
        description: "You can cast Animate Dead without expending a spell slot. When you do so, you can target only one corpse or pile of bones within 10 feet of you (instead of the normal limit of two corpses that Animate Dead normally allows). When you cast Animate Dead in this way, the target gains the following additional benefits: The creature doesn't require verbal or somatic components to cast its spells. The creature's spellcasting ability for its wizard spells is Mental. The creature adds your proficiency bonus to its weapon damage rolls. The creature's hit point maximum equals its normal maximum or four times your level, whichever is higher.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Arcane Deflection",
        classes: [mage],
        dependency: null,
        description: "When you are hit by an attack or fail a saving throw, you can use your reaction to gain a +2 bonus to your AC against that attack or a +4 bonus to that saving throw. When you use this feature, you can't cast spells other than cantrips until the end of your next turn.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Tactical Wit",
        classes: [mage],
        dependency: null,
        description: "Your keen ability to assess tactical situations allows you to act quickly in battle. You can give yourself a bonus to your initiative rolls equal to your Mental modifier.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Power Surge",
        classes: [mage],
        dependency: null,
        description: "You can store a maximum number of power surges equal to your Mental modifier (minimum of one). Whenever you finish a long rest, your number of power surges resets to one. Whenever you successfully end a spell with Dispel Magic or Counterspell, you gain one power surge, as you steal magic from the spell you foiled. If you end a short rest with no power surges, you gain one power surge. Once per turn when you deal damage to a creature or object with a wizard spell, you can spend one power surge to deal extra force damage to that target. The extra damage equals half your level.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Durable Magic",
        classes: [mage],
        dependency: null,
        description: "Beginning at 10th level, the magic you channel helps ward off harm. While you maintain concentration on a spell, you have a +2 bonus to AC and all saving throws.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Deflecting Shroud",
        classes: [mage],
        dependency: null,
        description: "Your Arcane Deflection becomes infused with deadly magic. When you use your Arcane Deflection feature, you can cause magical energy to arc from you. Up to three creatures of your choice within 60 feet of you each take force damage equal to half your level.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Metamagic",
        classes: [mage],
        dependency: null,
        description: "At total level 3 you gain two metamagic options, one more at total level 10 and another at total level 17. Spend spell points to alter a spell as you cast it. You can apply only one option to a spell unless that option says otherwise. Options (spell point cost): Careful Spell (1): up to your Mental modifier creatures automatically succeed on the spell's save. Distant Spell (1): double the range, or touch becomes 30 feet. Empowered Spell (1): reroll up to your Mental modifier damage dice. Extended Spell (1): double a duration of 1 minute or more, to a maximum of 24 hours. Heightened Spell (3): one target has disadvantage on its first save against the spell. Quickened Spell (2): a 1-action spell is cast as a bonus action. Seeking Spell (2): reroll a missed spell attack. Subtle Spell (1): no verbal or somatic components. Transmuted Spell (1): swap acid, cold, fire, lightning, poison or thunder damage for another type from that list. Twinned Spell (spell level, 1 for cantrips): a single-target spell targets a second creature.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Sorcerous Restoration",
        classes: [mage],
        dependency: "Metamagic",
        description: "When you roll for initiative and have no spell points remaining, you regain 4 spell points.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Restore Balance",
        classes: [mage],
        dependency: null,
        description: "Starting at 1st level, your connection to the plane of absolute order allows you to equalize chaotic moments. When a creature you can see within 60 feet of you is about to roll a d20 with advantage or disadvantage, you can use your reaction to prevent the roll from being affected by advantage and disadvantage. You can use this feature a number of times equal to your proficiency bonus, and you regain all expended uses when you finish a long rest.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Bastion of Law",
        classes: [mage],
        dependency: "Restore Balance",
        description: "You can tap into the grand equation of existence to imbue a creature with a shimmering shield of order. As an action, you can expend 1 to 5 spell points to create a magical ward around yourself or another creature you can see within 30 feet of you. The ward lasts until you finish a long rest or until you use this feature again.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Trance of Order",
        classes: [mage],
        dependency: "Restore Balance",
        description: "Starting at 14th level, you gain the ability to align your consciousness to the endless calculations of Mechanus. As a bonus action, you can enter this state for 1 minute. For the duration, attack rolls against you can't benefit from advantage, and whenever you make an attack roll, an ability check, or a saving throw, you can treat a roll of 9 or lower on the d20 as a 10. Once you use this bonus action, you can't use it again until you finish a long rest, unless you spend 5 spell points to use it again.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Draconic Resilience",
        classes: [mage],
        dependency: null,
        description: "Your hit point maximum increases by 1 and increases by 1 again whenever you gain a level in this class. Additionally, parts of your skin are covered by a thin sheen of dragon-like scales. When you aren't wearing armor, your AC equals 13 + your Physical modifier.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Elemental Affinity",
        classes: [mage],
        dependency: null,
        description: "When you cast a spell that deals damage of the type associated with your draconic ancestry, add your Mental modifier to one damage roll of that spell. At the same time, you can spend 1 spell point to gain resistance to that damage type for 1 hour.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Dragon Wings",
        classes: [mage],
        dependency: null,
        description: "At 14th level, you gain the ability to sprout a pair of dragon wings from your back, gaining a flying speed equal to your current speed. You can create these wings as a bonus action on your turn. They last until you dismiss them as a bonus action on your turn. You can't manifest your wings while wearing armor unless the armor is made to accommodate them, and clothing not made to accommodate your wings might be destroyed when you manifest them.",
        conflicts: ["Angelic Form"],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Favored by the Gods",
        classes: [mage],
        dependency: null,
        description: "Starting at 1st level, divine power guards your destiny. If you fail a saving throw or miss with an attack roll, you can roll 2d4 and add it to the total, possibly changing the outcome. Once you use this feature, you can't use it again until you finish a short or long rest.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Empowered Healing",
        classes: [mage],
        dependency: null,
        description: "Beginning at 6th level, the divine energy coursing through you can empower healing spells. Whenever you or an ally within 5 feet of you rolls dice to determine the number of hit points a spell restores, you can spend 1 spell point to reroll any number of those dice once, provided you aren't incapacitated. You can use this feature only once per turn.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Angelic Form",
        classes: [mage],
        dependency: null,
        description: "You can use a bonus action to manifest a pair of spectral wings from your back. While the wings are present, you have a flying speed of 30 feet. The wings last until you're incapacitated, you die, or you dismiss them as a bonus action.",
        conflicts: ["Dragon Wings"],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Unearthly Recovery",
        classes: [mage],
        dependency: null,
        description: "You gain the ability to overcome grievous injuries. As a bonus action when you have fewer than half of your hit points remaining, you can regain a number of hit points equal to half your hit point maximum.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fortitude of the Grave",
        classes: [mage],
        dependency: null,
        description: "Your existence in a twilight state between life and death makes you difficult to defeat. When damage reduces you to 0 hit points, you can make a Mental saving throw (DC 5 + the damage taken). On a success, you instead drop to 1 hit point. You can't use this feature if you are reduced to 0 hit points by radiant damage or by a critical hit.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Shadow Walk",
        classes: [mage],
        dependency: null,
        description: "You gain the ability to step from one shadow into another. When you are in dim light or darkness, as a bonus action, you can teleport up to 120 feet to an unoccupied space you can see that is also in dim light or darkness.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Umbral Form",
        classes: [mage],
        dependency: "Fortitude of the Grave",
        description: "You can spend 6 spell points as a bonus action to magically transform yourself into a shadowy form. In this form, you have resistance to all damage except force and radiant damage, and you can move through other creatures and objects as if they were difficult terrain. You take 5 force damage if you end your turn inside an object. You remain in this form for 1 minute. It ends early if you are incapacitated, if you die, or if you dismiss it as a bonus action.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Tempestuous Magic",
        classes: [mage],
        dependency: null,
        description: "You can use a bonus action on your turn to cause whirling gusts of elemental air to briefly surround you, immediately before or after you cast a spell of 1st level or higher. Doing so allows you to fly up to 10 feet without provoking opportunity attacks.",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Storm's Fury",
        classes: [mage],
        dependency: "Tempestuous Magic",
        description: "When you are hit by a melee attack, you can use your reaction to deal lightning damage to the attacker. The damage equals your level. The attacker must also make a Physical saving throw against your sorcerer spell save DC. On a failed save, the attacker is pushed in a straight line up to 20 feet away from you.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Wind Soul",
        classes: [mage],
        dependency: "Tempestuous Magic",
        description: "You gain immunity to lightning and thunder damage. You also gain a magical flying speed of 60 feet. As an action, you can reduce your flying speed to 30 feet for 1 hour and choose a number of creatures within 30 feet of you equal to 3 + your Mental modifier. The chosen creatures gain a magical flying speed of 30 feet for 1 hour. Once you reduce your flying speed in this way, you can't do so again until you finish a short or long rest.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Heart of Fire",
        classes: [mage],
        dependency: null,
        description: "Whenever you start casting a spell of 1st level or higher that deals fire damage, fiery magic erupts from you. This eruption causes creatures of your choice that you can see within 10 feet of you to take fire damage equal to half your level (minimum of 1).",
        conflicts: [],
        tier: 1,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fire in the Veins",
        classes: [mage],
        dependency: "Heart of Fire",
        description: "You gain resistance to fire damage. In addition, spells you cast ignore resistance to fire damage.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Pyromancer's Fury",
        classes: [mage],
        dependency: null,
        description: "When you are hit by a melee attack, you can use your reaction to deal fire damage to the attacker. The damage equals your level, and ignores resistance to fire damage.",
        conflicts: [],
        tier: 2,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Fiery Soul",
        classes: [mage],
        dependency: "Heart of Fire",
        description: "You gain immunity to fire damage. In addition, any spell or effect you create ignores resistance to fire damage and treats immunity to fire damage as resistance to fire damage.",
        conflicts: [],
        tier: 3,
        stackable: false,
        maxStacks: 1
    },
    {
        name: "Multitasking",
        classes: [mage],
        dependency: null,
        description: "You are now able to cast another persistent spell at a time",
        conflicts: [],
        tier: 3,
        stackable: true,
        maxStacks: 3
    },
    {
        name: "Regenerative Magic",
        classes: [mage, hybrid],
        dependency: null,
        description: "Every time you cast restore an amount of hp points = the spell points spent x {level}",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 2
    },
    {
        name: "Extra Spell Damage",
        classes: [mage, hybrid],
        dependency: null,
        description: "Damaging spells that cost spell points roll {level} extra damage {level === 1 ? 'die' : 'dice'} of the spell's own die size.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 3,
        modifiers: [{ stat: "spellDice", amount: "stacks" }]
    },
    {
        name: "Extra Attack Damage",
        classes: [fighter, hybrid],
        dependency: null,
        description: "Your weapon attacks roll {level} extra damage {level === 1 ? 'die' : 'dice'} of the weapon's own die size.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 3,
        modifiers: [{ stat: "weaponDice", amount: "stacks" }]
    },
    {
        name: "Extra Attack Accuracy",
        classes: [fighter, hybrid],
        dependency: null,
        description: "Add +{level} to your attack rolls.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 5,
        modifiers: [{ stat: "attack", amount: "stacks" }]
    },
    {
        name: "Extra Spell Accuracy",
        classes: [mage, hybrid],
        dependency: null,
        description: "Add +{level} to spell attack rolls for spells that cost spell points.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 5,
        modifiers: [{ stat: "spellAttack", amount: "stacks", condition: "with spells that cost spell points" }]
    },
    {
        name:"Extra Spell Save DC",
        classes: [mage, hybrid],
        dependency: null,
        description: "Increase your spell save DC by {level}.",
        conflicts: [],
        tier: 1,
        stackable: true,
        maxStacks: 5,
        modifiers: [{ stat: "spellSaveDC", amount: "stacks" }]
    }
];

export default features;
