export interface ProficiencyBand {
    minLevel: number;
    maxLevel: number;
    bonus: number;
}

export const PROFICIENCY_TABLE: ProficiencyBand[] = [
    { minLevel: 1, maxLevel: 4, bonus: 2 },
    { minLevel: 5, maxLevel: 8, bonus: 3 },
    { minLevel: 9, maxLevel: 12, bonus: 4 },
    { minLevel: 13, maxLevel: 16, bonus: 5 },
    { minLevel: 17, maxLevel: 20, bonus: 6 },
]

export function getProficiencyBonus(level: number): number {
    if (level <= 0) return PROFICIENCY_TABLE[0].bonus
    const band = PROFICIENCY_TABLE.find((b) => level >= b.minLevel && level <= b.maxLevel)
    return band ? band.bonus : PROFICIENCY_TABLE[PROFICIENCY_TABLE.length - 1].bonus
}
