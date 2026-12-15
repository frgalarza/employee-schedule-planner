export type ParsedShiftType =
  | "WORK"
  | "FREE"
  | "STUDY_LEAVE"
  | "OTHER_LEAVE"
  | "CASUAL_DAY";

export interface ParsedShift {
  date: string; // YYYY-MM-DD
  type: ParsedShiftType;
  startTime: string | null; // HH:MM
  endTime: string | null;   // HH:MM
}

export interface ParsedEmployee {
  fullName: string;
  role: string | null;
  shifts: ParsedShift[];
}

export interface ParsedScheduleResponse {
  employees: ParsedEmployee[];
}