export type ShiftType = 'P' | 'S' | 'OFF'

export interface Pattern {
  effectiveFrom: string // YYYY-MM-DD
  cycleStartDate: string // YYYY-MM-DD
  pattern: ShiftType[]
}

export interface Override {
  date: string // YYYY-MM-DD
  shift: ShiftType
  note?: string
}

export interface ResolvedShift {
  shift: ShiftType | null
  source: 'pattern' | 'override' | 'none'
  note?: string
}

const MS_PER_DAY = 86_400_000

/**
 * Parse a YYYY-MM-DD string into UTC epoch milliseconds at midnight.
 */
function parseDateToUTC(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

/**
 * Format year, month (1-12), and day (1-31) as YYYY-MM-DD.
 */
export function formatDateYMD(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Get number of days in a calendar month (month is 1-12) using pure UTC math.
 */
export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Validate YYYY-MM-DD format and verify it represents a real calendar date.
 */
export function isValidDateYMD(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false
  const [year, month, day] = dateStr.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day))
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  )
}

/**
 * Add (or subtract) days to a YYYY-MM-DD date string using pure UTC arithmetic.
 */
export function addDaysYMD(dateStr: string, days: number): string {
  const utc = new Date(parseDateToUTC(dateStr) + days * MS_PER_DAY)
  return formatDateYMD(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate())
}

/**
 * Get the UTC day of week (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD date string.
 */
export function getDayOfWeekUTC(dateStr: string): number {
  return new Date(parseDateToUTC(dateStr)).getUTCDay()
}

/**
 * Get today's date string (YYYY-MM-DD) in Asia/Jakarta (WIB, UTC+7).
 */
export function getJakartaToday(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/**
 * Get current month string (YYYY-MM) in Asia/Jakarta (WIB, UTC+7).
 */
export function getJakartaCurrentMonth(): string {
  return getJakartaToday().slice(0, 7)
}

/**
 * Calculate days difference between two YYYY-MM-DD dates using pure UTC arithmetic.
 */
export function daysBetween(start: string, end: string): number {
  return Math.round((parseDateToUTC(end) - parseDateToUTC(start)) / MS_PER_DAY)
}

/**
 * Get pattern that applies to a specific date (largest effectiveFrom <= date).
 */
function getEffectivePattern(patterns: Pattern[], date: string): Pattern | null {
  let latest: Pattern | null = null
  for (const p of patterns) {
    if (p.effectiveFrom <= date) {
      if (!latest || p.effectiveFrom > latest.effectiveFrom) {
        latest = p
      }
    }
  }
  return latest
}

/**
 * Calculate shift from pattern for a specific date.
 */
function getShiftFromPattern(pattern: Pattern, date: string): ShiftType | null {
  if (!pattern.pattern || pattern.pattern.length !== 6) {
    return null
  }

  const daysDiff = daysBetween(pattern.cycleStartDate, date)

  // Ensure non-negative modulo even when date < cycleStartDate
  const patternIndex = ((daysDiff % 6) + 6) % 6

  return pattern.pattern[patternIndex] || null
}

/**
 * Resolve shift for an employee on a specific date.
 * Precedence: 1. Override -> 2. Effective Pattern -> 3. None
 */
export function resolveShift(
  date: string,
  employeePatterns: Pattern[],
  employeeOverrides: Override[]
): ResolvedShift {
  const override = employeeOverrides.find(o => o.date === date)
  if (override) {
    return {
      shift: override.shift,
      source: 'override',
      note: override.note,
    }
  }

  const effectivePattern = getEffectivePattern(employeePatterns, date)
  if (effectivePattern) {
    const shift = getShiftFromPattern(effectivePattern, date)
    if (shift) {
      return {
        shift,
        source: 'pattern',
      }
    }
  }

  return {
    shift: null,
    source: 'none',
  }
}
