import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { AttendanceStatus } from "@prisma/client";

const VALID_STATUSES: AttendanceStatus[] = [
  "PENDING",
  "PRESENT",
  "ABSENT",
  "LATE",
];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      attendanceStatus?: AttendanceStatus;
      notes?: string | null;
    };

    if (
      body.attendanceStatus &&
      !VALID_STATUSES.includes(body.attendanceStatus)
    ) {
      return NextResponse.json(
        { error: "Estado de asistencia inválido" },
        { status: 400 }
      );
    }

    const updated = await prisma.shift.update({
      where: { id },
      data: {
        ...(body.attendanceStatus && {
          attendanceStatus: body.attendanceStatus,
          markedAt: body.attendanceStatus === "PENDING" ? null : new Date(),
        }),
        ...(body.notes !== undefined && { notes: body.notes }),
      },
      include: {
        employee: {
          select: { id: true, fullName: true, role: true },
        },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error actualizando asistencia:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar la asistencia" },
      { status: 500 }
    );
  }
}