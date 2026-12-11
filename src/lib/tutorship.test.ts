import { describe, expect, it } from "vitest";
import { validateRestriction, validateTutorship, type TutorshipCheck } from "./tutorship";

const ok: TutorshipCheck = {
  tutorId: "papa",
  tutoredId: "nino",
  sameGame: true,
  tutorIsTutored: false,
  tutoredIsTutor: false,
  alreadyExists: false,
};

describe("validateTutorship", () => {
  it("acepta una tutoría válida", () => {
    expect(validateTutorship(ok)).toBeNull();
  });
  it("rechaza ser tutor de uno mismo", () => {
    expect(validateTutorship({ ...ok, tutoredId: "papa" })).toMatch(/sí mismo/);
  });
  it("rechaza juegos distintos", () => {
    expect(validateTutorship({ ...ok, sameGame: false })).toMatch(/mismo juego/);
  });
  it("rechaza duplicados", () => {
    expect(validateTutorship({ ...ok, alreadyExists: true })).toMatch(/ya existe/);
  });
  it("un tutelado no puede ser tutor", () => {
    expect(validateTutorship({ ...ok, tutorIsTutored: true })).toMatch(/tutelado no puede ser tutor/);
  });
  it("un tutor no puede ser tutelado", () => {
    expect(validateTutorship({ ...ok, tutoredIsTutor: true })).toMatch(/ya es tutora/);
  });
});

describe("validateRestriction", () => {
  it("acepta A ↛ B", () => {
    expect(validateRestriction({ giverId: "a", forbiddenReceiverId: "b", sameGame: true })).toBeNull();
  });
  it("rechaza A ↛ A", () => {
    expect(validateRestriction({ giverId: "a", forbiddenReceiverId: "a", sameGame: true })).not.toBeNull();
  });
  it("rechaza juegos distintos", () => {
    expect(validateRestriction({ giverId: "a", forbiddenReceiverId: "b", sameGame: false })).not.toBeNull();
  });
});
