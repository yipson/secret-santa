export type TutorshipCheck = {
  tutorId: string;
  tutoredId: string;
  sameGame: boolean;
  /** El candidato a tutor ya es tutelado de alguien. */
  tutorIsTutored: boolean;
  /** El candidato a tutelado ya es tutor de alguien. */
  tutoredIsTutor: boolean;
  alreadyExists: boolean;
};

/** Reglas de §3 (Tutorship). Devuelve un mensaje de error o null si es válida. */
export function validateTutorship(c: TutorshipCheck): string | null {
  if (c.tutorId === c.tutoredId) return "Nadie puede ser tutor de sí mismo.";
  if (!c.sameGame) return "Tutor y tutelado deben ser del mismo juego.";
  if (c.alreadyExists) return "Esa tutoría ya existe.";
  if (c.tutorIsTutored) return "Un tutelado no puede ser tutor.";
  if (c.tutoredIsTutor) return "Esa persona ya es tutora de alguien; no puede ser tutelada.";
  return null;
}

export type RestrictionCheck = {
  giverId: string;
  forbiddenReceiverId: string;
  sameGame: boolean;
};

/** §6: A ↛ B. La auto-restricción ya es implícita, así que se rechaza. */
export function validateRestriction(c: RestrictionCheck): string | null {
  if (c.giverId === c.forbiddenReceiverId) {
    return "Nadie puede recibirse a sí mismo; esa regla ya es implícita.";
  }
  if (!c.sameGame) return "Ambos participantes deben ser del mismo juego.";
  return null;
}
