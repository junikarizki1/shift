import fs from 'node:fs'
import path from 'node:path'

// Load .env.local when run standalone via tsx
if (!process.env.DATABASE_URL) {
  const envPath = path.resolve(process.cwd(), '.env.local')
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim()
        const value = trimmed.slice(eqIdx + 1).trim()
        if (!process.env[key]) {
          process.env[key] = value
        }
      }
    }
  }
}

async function seedDatabase() {
  const { db } = await import('@/lib/db')
  const { employees, patterns } = await import('@/lib/db/schema')

  console.log('Seeding database...')

  try {
    const existingEmployees = await db.select().from(employees).limit(1)
    if (existingEmployees.length > 0) {
      console.log('Database already contains employees, skipping seed.')
      return
    }

    // Create 8 employees
    console.log('Creating employees...')
    const employeeData = []
    for (let i = 1; i <= 8; i++) {
      employeeData.push({
        name: `Karyawan ${i}`,
        sortOrder: i,
        active: true,
      })
    }

    const insertedEmployees = await db
      .insert(employees)
      .values(employeeData)
      .returning()

    console.log(`Created ${insertedEmployees.length} employees`)

    // Create sample patterns
    console.log('Creating sample patterns...')
    const patternA = ['S', 'P', 'P', 'P', 'P', 'OFF']
    const patternB = ['S', 'P', 'S', 'S', 'P', 'OFF']

    const patternValues = insertedEmployees.map((emp, idx) => ({
      employeeId: emp.id,
      effectiveFrom: '2026-12-01',
      cycleStartDate: '2026-12-01',
      pattern: idx % 2 === 0 ? patternA : patternB,
    }))

    await db.insert(patterns).values(patternValues)

    console.log('Database seeded successfully!')
  } catch (error) {
    console.error('Error seeding database:', error)
    process.exit(1)
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Seed completed')
      process.exit(0)
    })
    .catch((error) => {
      console.error('Seed failed:', error)
      process.exit(1)
    })
}

export { seedDatabase }
