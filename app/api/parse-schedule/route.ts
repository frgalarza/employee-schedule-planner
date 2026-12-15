import { GoogleGenAI, Type, type Schema } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import type { ParsedScheduleResponse } from "@/types/schedule";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const maxDuration = 60;

const scheduleSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    employees: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fullName: {
            type: Type.STRING,
            description: "Nombre completo del empleado en una sola línea",
          },
          role: {
            type: Type.STRING,
            nullable: true,
            description:
              "Rol de la fila gris agrupadora superior (ej. 'Pickers 48h'), o null si no aparece encima en esta captura",
          },
          shifts: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                date: {
                  type: Type.STRING,
                  description: "Fecha de la columna en formato YYYY-MM-DD",
                },
                type: {
                  type: Type.STRING,
                  enum: [
                    "WORK",
                    "FREE",
                    "STUDY_LEAVE",
                    "OTHER_LEAVE",
                    "CASUAL_DAY",
                  ],
                },
                startTime: {
                  type: Type.STRING,
                  nullable: true,
                  description: "Hora de inicio HH:MM si type es WORK, si no null",
                },
                endTime: {
                  type: Type.STRING,
                  nullable: true,
                  description: "Hora de fin HH:MM si type es WORK, si no null",
                },
              },
              required: ["date", "type", "startTime", "endTime"],
            },
          },
        },
        required: ["fullName", "shifts"],
      },
    },
  },
  required: ["employees"],
};

const EXTRACTION_PROMPT = `
Extraé todos los empleados y sus turnos diarios de esta imagen de tabla de horarios.
Seguí estas reglas estrictas:
1. Convertí las fechas del encabezado de cada columna a formato YYYY-MM-DD (ej. "Lunes 22 Jun. 2026" -> "2026-06-22").
2. Si el nombre de un empleado ocupa dos líneas, unilo en un solo texto limpio sin saltos de línea.
3. Clasificá cada celda diaria según su contenido:
   - "LIBRE" -> type: "FREE", startTime: null, endTime: null
   - "Licencia por estudio" -> type: "STUDY_LEAVE", startTime: null, endTime: null
   - "Otras licencias" -> type: "OTHER_LEAVE", startTime: null, endTime: null
   - "Casual Day" -> type: "CASUAL_DAY", startTime: null, endTime: null
   - Horario (ej. "07:00 - 15:00") -> type: "WORK", startTime: "07:00", endTime: "15:00"
4. Ignorá las barras celestes/azules debajo de los horarios. En turnos nocturnos como "22:00 - 06:00", la barra se extiende a la columna del día siguiente: asigná el turno ÚNICAMENTE al día donde está escrito el texto.
5. Si encima de un grupo de empleados hay una fila gris de rol (ej. "Store Manager 48h", "Sr. Picker 48h", "Pickers 24h", "Shift Supervisor 48h", "Pickers 48h"), asignale ese rol a los empleados que estén debajo hasta que aparezca otro rol gris. Si un empleado está arriba de la primera fila gris, dejá role en null.
`;

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "Falta configurar GEMINI_API_KEY en el servidor" },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("image") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "No se recibió ninguna imagen" },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "El archivo debe ser una imagen válida" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const base64Image = Buffer.from(bytes).toString("base64");

    const response = await generateWithRetry(base64Image, file.type);

    if (!response.text) {
      return NextResponse.json(
        { error: "La IA devolvió una respuesta vacía" },
        { status: 502 }
      );
    }

    const parsed: ParsedScheduleResponse = JSON.parse(response.text);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error("Error en /api/parse-schedule:", error);
    return NextResponse.json(
      { error: "Error al procesar la imagen con Gemini" },
      { status: 500 }
    );
  }
}

// Orden de prioridad: reemplazá con los IDs exactos que tengas activos en AI Studio
const MODELS = ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-3.8-flash"];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry(base64Image: string, mimeType: string) {
  let lastError: unknown;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await ai.models.generateContent({
          model,
          contents: [
            { inlineData: { mimeType, data: base64Image } },
            EXTRACTION_PROMPT,
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: scheduleSchema,
            temperature: 0,
            thinkingConfig: { thinkingBudget: 0 }
          },
        });
      } catch (err: unknown) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const isTransient = status === 503 || status === 429;

        console.warn(
          `[${model}] intento ${attempt} falló (status: ${status ?? "unknown"})`
        );

        // Si es 404 (modelo no existe) o 400, no reintentes: pasá al siguiente modelo
        if (!isTransient) break;

        // Backoff: 2s, luego 4s antes de reintentar
        if (attempt < 3) {
          await sleep(attempt * 2000);
        }
      }
    }
  }

  throw lastError;
}