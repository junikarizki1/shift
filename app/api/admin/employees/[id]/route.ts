import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { employees } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { createAdminRouteHandler } from '@/lib/auth/middleware'

export const dynamic = 'force-dynamic'

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const handler = createAdminRouteHandler(async (req) => {
    try {
      const employeeId = Number(params.id)
      if (!Number.isInteger(employeeId) || employeeId <= 0) {
        return NextResponse.json(
          { error: 'ID karyawan tidak valid' },
          { status: 400 }
        )
      }

      const body = await req.json()
      const updates: Partial<{
        name: string
        sortOrder: number
        active: boolean
      }> = {}

      if (body.name !== undefined) {
        const trimmedName = typeof body.name === 'string' ? body.name.trim() : ''
        if (!trimmedName || trimmedName.length > 50) {
          return NextResponse.json(
            { error: 'Nama karyawan wajib diisi (maksimal 50 karakter)' },
            { status: 400 }
          )
        }
        updates.name = trimmedName
      }

      const rawSortOrder = body.sortOrder ?? body.sort_order
      if (rawSortOrder !== undefined) {
        const parsedOrder = Number(rawSortOrder)
        if (!Number.isInteger(parsedOrder) || parsedOrder < 0) {
          return NextResponse.json(
            { error: 'Urutan tampil harus berupa bilangan bulat >= 0' },
            { status: 400 }
          )
        }
        updates.sortOrder = parsedOrder
      }

      if (body.active !== undefined) {
        if (typeof body.active !== 'boolean') {
          return NextResponse.json(
            { error: 'Status aktif harus berupa boolean' },
            { status: 400 }
          )
        }
        updates.active = body.active
      }

      if (Object.keys(updates).length === 0) {
        return NextResponse.json(
          { error: 'Tidak ada data yang diperbarui' },
          { status: 400 }
        )
      }

      const [updated] = await db
        .update(employees)
        .set(updates)
        .where(eq(employees.id, employeeId))
        .returning()

      if (!updated) {
        return NextResponse.json(
          { error: 'Karyawan tidak ditemukan' },
          { status: 404 }
        )
      }

      return NextResponse.json({ success: true, employee: updated })
    } catch (error) {
      console.error('Error updating employee:', error)
      return NextResponse.json(
        { error: 'Terjadi kesalahan saat memperbarui karyawan' },
        { status: 500 }
      )
    }
  })

  return handler(request)
}
