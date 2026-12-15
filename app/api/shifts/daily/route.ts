import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const dateParam = req.nextUrl.searchParams.get("date");

  if (!dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return NextResponse.json(
      { error: "Parámetro date inválido (usar YYYY-MM-DD)" },
      { status: 400 }
    );
  }

  try {
    const targetDate = new Date(`${dateParam}T00:00:00.000Z`);

    const shifts = await prisma.shift.findMany({
      where: { date: targetDate },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
      orderBy: [
        { startTime: "asc" },
        { employee: { fullName: "asc" } },
      ],
    });

    return NextResponse.json({ date: dateParam, shifts });
  } catch (error) {
    console.error("Error en GET /api/shifts/daily:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los turnos del día" },
      { status: 500 }
    );
  }
}