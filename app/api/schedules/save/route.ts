import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeName } from "@/lib/normalize";
import type { ParsedEmployee } from "@/types/schedule";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { employees: ParsedEmployee[] };

    if (!Array.isArray(body.employees) || body.employees.length === 0) {
      return NextResponse.json(
        { error: "No hay empleados para guardar" },
        { status: 400 }
      );
    }

    let employeesCount = 0;
    let shiftsCount = 0;

    for (const emp of body.employees) {
      const cleanName = emp.fullName.trim();
      if (!cleanName) continue;

      const normalizedName = normalizeName(cleanName);

      // 1. Upsert del empleado
      const employee = await prisma.employee.upsert({
        where: { normalizedName },
        create: {
          fullName: cleanName,
          normalizedName,
          role: emp.role ?? null,
        },
        update: {
          fullName: cleanName,
          // Solo actualiza el rol si la captura trajo uno nuevo
          ...(emp.role ? { role: emp.role } : {}),
        },
      });
      employeesCount++;

      // 2. Upsert de sus turnos
      for (const shift of emp.shifts) {
        if (!shift.date) continue;

        // Usar UTC explícito para que @db.Date guarde el día exacto sin desfasaje horario
        const shiftDate = new Date(`${shift.date}T00:00:00.000Z`);

        await prisma.shift.upsert({
          where: {
            employeeId_date: {
              employeeId: employee.id,
              date: shiftDate,
            },
          },
          create: {
            employeeId: employee.id,
            date: shiftDate,
            type: shift.type,
            startTime: shift.type === "WORK" ? shift.startTime : null,
            endTime: shift.type === "WORK" ? shift.endTime : null,
          },
          update: {
            type: shift.type,
            startTime: shift.type === "WORK" ? shift.startTime : null,
            endTime: shift.type === "WORK" ? shift.endTime : null,
            // No tocamos attendanceStatus ni notes para no perder registros previos
          },
        });
        shiftsCount++;
      }
    }

    return NextResponse.json({
      ok: true,
      employeesCount,
      shiftsCount,
    });
  } catch (error) {
    console.error("Error guardando horarios:", error);
    return NextResponse.json(
      { error: "Error al guardar los horarios en la base de datos" },
      { status: 500 }
    );
  }
}