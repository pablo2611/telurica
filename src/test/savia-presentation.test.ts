import { describe, expect, it } from "vitest";
import { intentFor, presentationFor } from "@/features/assistant/presentation";

describe("qué muestra Savia según la pregunta", () => {
  it.each([
    "¿Por qué tiembla tanto en Panamá?",
    "¿Qué es la magnitud?",
    "¿Qué hago durante un terremoto?",
    "Explica la diferencia entre epicentro e hipocentro",
    "¿Se pueden predecir los sismos?",
  ])("«%s» es conceptual y no abre visualizaciones", (question) => {
    expect(intentFor(question)).toBe("concept");
    expect(presentationFor(question).views).toEqual([]);
  });

  it.each([
    ["¿Cuál fue el sismo más fuerte esta semana?", []],
    ["¿Dónde tembló más en Chiriquí este mes?", ["map"]],
    ["¿Cómo evolucionó la actividad en los últimos 30 días?", ["chart"]],
    ["Haz una tabla comparando los sismos por provincia", ["table"]],
    ["Lista los últimos sismos de hoy", ["table"]],
    ["Compara las provincias", ["chart"]],
  ] as const)("«%s» es de datos y abre %j", (question, views) => {
    expect(intentFor(question)).toBe("data");
    expect(presentationFor(question).views).toEqual(views);
  });

  it("una pregunta conceptual con período o lugar concreto se responde con datos", () => {
    expect(intentFor("¿Qué pasó con los sismos de hoy?")).toBe("data");
  });
});

import { spellMagnitude } from "@/features/assistant/facts";
describe("la magnitud se escribe completa", () => {
  it.each([
    ["El sismo fue M5.0 en Los Santos.", "El sismo fue magnitud 5.0 en Los Santos."],
    ["Registró Mw 6,2 frente a Chiriquí.", "Registró magnitud 6,2 frente a Chiriquí."],
    ["Sismos M ≥ 4.5 cerca.", "Sismos magnitud 4.5 o más cerca."],
    ["M4.3 al sur de Coiba.", "Magnitud 4.3 al sur de Coiba."],
    ["Mide 5 km y es MMI VI.", "Mide 5 km y es MMI VI."],
  ])("«%s»", (input, expected) => expect(spellMagnitude(input)).toBe(expected));
});
