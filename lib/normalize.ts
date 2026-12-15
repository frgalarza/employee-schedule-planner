export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Quita tildes
    .toLowerCase()
    .replace(/\s+/g, " ")            // Colapsa espacios dobles
    .trim();
}