import {
  resolveShift,
  addDaysYMD,
  isValidDateYMD,
  getAnnualLeaveSummary,
  canAssignLeave,
  MAX_ANNUAL_LEAVE,
  Pattern,
  Override,
} from '@/lib/utils/shift-calculator'

describe('Shift Calculator', () => {
  const patternA: Pattern = {
    effectiveFrom: '2026-12-01',
    cycleStartDate: '2026-12-01',
    pattern: ['S', 'P', 'P', 'P', 'P', 'OFF'],
  }

  test('Basic pattern calculation', () => {
    const result1 = resolveShift('2026-12-01', [patternA], [])
    expect(result1.shift).toBe('S')
    expect(result1.source).toBe('pattern')

    const result2 = resolveShift('2026-12-02', [patternA], [])
    expect(result2.shift).toBe('P')
    expect(result2.source).toBe('pattern')

    const result3 = resolveShift('2026-12-06', [patternA], [])
    expect(result3.shift).toBe('OFF')
    expect(result3.source).toBe('pattern')
  })

  test('Pattern wraps correctly', () => {
    const result1 = resolveShift('2026-12-07', [patternA], []) // Day 7 should be S again
    expect(result1.shift).toBe('S')
    expect(result1.source).toBe('pattern')

    const result2 = resolveShift('2026-12-31', [patternA], []) // 30 days diff, 30 mod 6 = 0
    expect(result2.shift).toBe('S')
    expect(result2.source).toBe('pattern')

    const result3 = resolveShift('2027-01-01', [patternA], []) // 31 days diff, 31 mod 6 = 1
    expect(result3.shift).toBe('P')
    expect(result3.source).toBe('pattern')
  })

  test('Date before effectiveFrom returns none', () => {
    const result = resolveShift('2026-11-30', [patternA], [])
    expect(result.shift).toBeNull()
    expect(result.source).toBe('none')
  })

  test('Override takes precedence', () => {
    const overrides: Override[] = [
      { date: '2026-12-03', shift: 'OFF', note: 'sakit' },
    ]

    const result = resolveShift('2026-12-03', [patternA], overrides)
    expect(result.shift).toBe('OFF')
    expect(result.source).toBe('override')
    expect(result.note).toBe('sakit')
  })

  test('Override does not affect following days', () => {
    const overrides: Override[] = [
      { date: '2026-12-03', shift: 'OFF', note: 'sakit' },
    ]

    const result1 = resolveShift('2026-12-03', [patternA], overrides)
    expect(result1.shift).toBe('OFF')
    expect(result1.source).toBe('override')

    const result2 = resolveShift('2026-12-04', [patternA], overrides) // Should be P from pattern
    expect(result2.shift).toBe('P')
    expect(result2.source).toBe('pattern')
  })

  test('Multiple patterns - most recent effectiveFrom applies', () => {
    const patternB: Pattern = {
      effectiveFrom: '2026-12-15',
      cycleStartDate: '2026-12-15',
      pattern: ['S', 'P', 'S', 'S', 'P', 'OFF'],
    }

    // Before pattern B effectiveFrom
    const result1 = resolveShift('2026-12-14', [patternA, patternB], [])
    expect(result1.shift).toBe('P') // From pattern A
    expect(result1.source).toBe('pattern')

    // On pattern B effectiveFrom
    const result2 = resolveShift('2026-12-15', [patternA, patternB], [])
    expect(result2.shift).toBe('S') // From pattern B
    expect(result2.source).toBe('pattern')

    // After pattern B effectiveFrom
    const result3 = resolveShift('2026-12-16', [patternA, patternB], [])
    expect(result3.shift).toBe('P') // From pattern B
    expect(result3.source).toBe('pattern')
  })

  test('Invalid pattern length returns null', () => {
    const invalidPattern: Pattern = {
      effectiveFrom: '2026-12-01',
      cycleStartDate: '2026-12-01',
      pattern: ['S', 'P'], // Only 2 elements
    }

    const result = resolveShift('2026-12-01', [invalidPattern], [])
    expect(result.shift).toBeNull()
    expect(result.source).toBe('none')
  })

  test('Empty patterns array returns none', () => {
    const result = resolveShift('2026-12-01', [], [])
    expect(result.shift).toBeNull()
    expect(result.source).toBe('none')
  })

  test('Complex pattern with override on OFF day', () => {
    const pattern: Pattern = {
      effectiveFrom: '2026-12-01',
      cycleStartDate: '2026-12-01',
      pattern: ['S', 'P', 'P', 'P', 'P', 'OFF'],
    }

    const overrides: Override[] = [
      { date: '2026-12-06', shift: 'S', note: 'tukar shift' }, // Original was OFF
    ]

    const result = resolveShift('2026-12-06', [pattern], overrides)
    expect(result.shift).toBe('S')
    expect(result.source).toBe('override')
    expect(result.note).toBe('tukar shift')
  })

  test('Non-negative modulo when date is before cycleStartDate but >= effectiveFrom', () => {
    const pattern: Pattern = {
      effectiveFrom: '2026-12-01',
      cycleStartDate: '2026-12-10',
      pattern: ['S', 'P', 'P', 'P', 'P', 'OFF'],
    }

    // 2026-12-09 is -1 day from cycleStartDate -> (-1 mod 6 + 6) % 6 = 5 -> OFF
    expect(resolveShift('2026-12-09', [pattern], []).shift).toBe('OFF')
    // 2026-12-04 is -6 days from cycleStartDate -> 0 -> S
    expect(resolveShift('2026-12-04', [pattern], []).shift).toBe('S')
  })

  test('addDaysYMD and isValidDateYMD handle month/year boundaries and invalid dates', () => {
    expect(addDaysYMD('2026-12-28', 5)).toBe('2027-01-02')
    expect(addDaysYMD('2024-02-28', 1)).toBe('2024-02-29')
    expect(addDaysYMD('2026-02-28', 1)).toBe('2026-03-01')

    expect(isValidDateYMD('2026-12-01')).toBe(true)
    expect(isValidDateYMD('2024-02-29')).toBe(true)
    expect(isValidDateYMD('2026-02-29')).toBe(false)
    expect(isValidDateYMD('2026-13-01')).toBe(false)
    expect(isValidDateYMD('invalid')).toBe(false)
  })

  test('CUTI override takes precedence over pattern without shifting following days', () => {
    const overrides: Override[] = [
      { date: '2026-12-03', shift: 'CUTI', note: 'Cuti tahunan disetujui' },
    ]

    const leaveDay = resolveShift('2026-12-03', [patternA], overrides)
    expect(leaveDay.shift).toBe('CUTI')
    expect(leaveDay.source).toBe('override')
    expect(leaveDay.note).toBe('Cuti tahunan disetujui')

    const nextDay = resolveShift('2026-12-04', [patternA], overrides)
    expect(nextDay.shift).toBe('P')
    expect(nextDay.source).toBe('pattern')
  })

  test('Annual leave quota enforces maximum 12 times per year per calendar year', () => {
    const overrides2026: Override[] = Array.from({ length: 12 }, (_, idx) => ({
      date: `2026-${String(idx + 1).padStart(2, '0')}-05`,
      shift: 'CUTI' as const,
      note: `Cuti ke-${idx + 1}`,
    }))
    // Add a non-CUTI override and a 2027 CUTI override to verify filtering
    overrides2026.push({ date: '2026-12-10', shift: 'OFF', note: 'Izin' })
    overrides2026.push({ date: '2027-01-05', shift: 'CUTI', note: 'Cuti 2027' })

    const summary2026 = getAnnualLeaveSummary(overrides2026, 2026)
    expect(summary2026.used).toBe(12)
    expect(summary2026.remaining).toBe(0)
    expect(summary2026.max).toBe(MAX_ANNUAL_LEAVE)

    const summary2027 = getAnnualLeaveSummary(overrides2026, 2027)
    expect(summary2027.used).toBe(1)
    expect(summary2027.remaining).toBe(11)

    // 13th CUTI in 2026 must be blocked
    const checkNew2026 = canAssignLeave(overrides2026, '2026-12-20')
    expect(checkNew2026.allowed).toBe(false)
    expect(checkNew2026.used).toBe(12)
    expect(checkNew2026.remaining).toBe(0)

    // Updating an existing CUTI date (e.g. editing note) in 2026 is still allowed
    const checkExisting2026 = canAssignLeave(overrides2026, '2026-12-05')
    expect(checkExisting2026.allowed).toBe(true)

    // Assigning CUTI in 2027 is allowed
    const check2027 = canAssignLeave(overrides2026, '2027-02-10')
    expect(check2027.allowed).toBe(true)
    expect(check2027.used).toBe(1)
    expect(check2027.remaining).toBe(11)
  })
})