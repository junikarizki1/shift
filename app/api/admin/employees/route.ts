import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees } from '@/lib/db/schema'
import { asc, sql } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const handler = createAdminRouteHandler(async () => {
    try {
      const list = await db
        .select()
        .from(employees)
        .orderBy(asc(employees.sortOrder), asc(employees.id))

      return NextResponse.json(
        { employees: list },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    } catch (error) {
      console.error('Error fetching employees:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat mengambil daftar karyawan' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}

export async function POST(request: NextRequest) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const body = await req.json()
      const rawName = typeof body.name === 'string' ? body.name.trim() : ''
      const rawSortOrder = body.sortOrder ?? body.sort_order

      if (!rawName || rawName.length > 50) {
        return NextResponse.json(
          { error: 'Nama karyawan wajib diisi (maksimal 50 karakter)' },
          { status: 400 }
        )
      }

      let sortOrder: number
      if (rawSortOrder !== undefined && rawSortOrder !== null) {
        const parsed = Number(rawSortOrder)
        if (!Number.isInteger(parsed) || parsed < 0) {
          return NextResponse.json(
            { error: 'Urutan tampil harus berupa bilangan bulat >= 0' },
            { status: 400 }
          )
        }
        sortOrder = parsed
      } else {
        const [{ maxOrder }] = await db
          .select({
            maxOrder: sql<number>`COALESCE(MAX(${employees.sortOrder}), 0)`,
          })
          .from(employees)
        sortOrder = Number(maxOrder) + 1
      }

      const [created] = await db
        .insert(employees)
        .values({
          name: rawName,
          sortOrder,
          active: true,
        })
        .returning()

      return NextResponse.json(
        { success: true, employee: created },
        { status: 201 }
      )
    } catch (error) {
      console.error('Error creating employee:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat menambah karyawan' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
