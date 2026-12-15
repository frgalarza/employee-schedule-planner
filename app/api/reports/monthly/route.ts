import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { ShiftType } from "@prisma/client";

interface AbsenceDetail {
  date: string;
  startTime: string | null;
  endTime: string | null;
  notes: string | null;
}

interface LeaveDetail {
  date: string;
  type: ShiftType;
  notes: string | null;
}

interface EmployeeMonthlyStats {
  employeeId: string;
  fullName: string;
  role: string | null;
  workDays: number;
  present: number;
  absent: number;
  pending: number;
  freeDays: number;
  leaves: number;
  attendanceRate: number | null; // null si todavía no tiene días marcados
  absencesDetail: AbsenceDetail[];
  leavesDetail: LeaveDetail[];
}

export async function GET(req: NextRequest) {
    const monthParam = req.nextUrl.searchParams.get("month");

    if (!monthParam || !/^\d{4}-\d{2}$/.test(monthParam)) {
      return NextResponse.json(
        { error: "Parámetro month inválido (usar YYYY-MM)" },
        { status: 400 }
      );
    }

  try {
    const [year, month] = monthParam.split("-").map(Number);
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 1)); // Exclusivo

    const shifts = await prisma.shift.findMany({
      where: {
        date: {
          gte: startDate,
          lt: endDate,
        },
      },
      include: {
        employee: {
          select: { id: true, fullName: true, role: true },
        },
      },
      orderBy: [{ date: "asc" }],
    });

    const statsMap = new Map<string, EmployeeMonthlyStats>();

    for (const shift of shifts) {
      const emp = shift.employee;
      let entry = statsMap.get(emp.id);

      if (!entry) {
        entry = {
          employeeId: emp.id,
          fullName: emp.fullName,
          role: emp.role,
          workDays: 0,
          present: 0,
          absent: 0,
          pending: 0,
          freeDays: 0,
          leaves: 0,
          attendanceRate: null,
          absencesDetail: [],
          leavesDetail: [],
        };
        statsMap.set(emp.id, entry);
      }

      const dateStr = shift.date.toISOString().slice(0, 10);

      if (shift.type === "WORK") {
        entry.workDays++;
        if (shift.attendanceStatus === "PRESENT") {
          entry.present++;
        } else if (shift.attendanceStatus === "ABSENT") {
          entry.absent++;
          entry.absencesDetail.push({
            date: dateStr,
            startTime: shift.startTime,
            endTime: shift.endTime,
            notes: shift.notes,
          });
        } else {
          entry.pending++;
        }
      } else if (shift.type === "FREE") {
        entry.freeDays++;
      } else {
        entry.leaves++;
        entry.leavesDetail.push({
          date: dateStr,
          type: shift.type,
          notes: shift.notes,
        });
      }
    }

    // Calcular porcentajes y ordenar: primero los que más faltaron, luego alfabético
    const employees = Array.from(statsMap.values())
      .map((e) => {
        const marked = e.present + e.absent;
        return {
          ...e,
          attendanceRate: marked > 0 ? Math.round((e.present / marked) * 100) : null,
        };
      })
      .sort((a, b) => {
        if (b.absent !== a.absent) return b.absent - a.absent;
        return a.fullName.localeCompare(b.fullName);
      });

    const totals = employees.reduce(
      (acc, e) => ({
        present: acc.present + e.present,
        absent: acc.absent + e.absent,
        pending: acc.pending + e.pending,
        leaves: acc.leaves + e.leaves,
      }),
      { present: 0, absent: 0, pending: 0, leaves: 0 }
    );

    const totalMarked = totals.present + totals.absent;
    const globalAttendanceRate =
      totalMarked > 0 ? Math.round((totals.present / totalMarked) * 100) : null;

    return NextResponse.json({
      month: monthParam,
      summary: {
        ...totals,
        globalAttendanceRate,
        employeesCount: employees.length,
      },
      employees,
    });
  } catch (error) {
    console.error("Error en GET /api/reports/monthly:", error);
    return NextResponse.json(
      { error: "No se pudo generar el reporte mensual" },
      { status: 500 }
    );
  }
}