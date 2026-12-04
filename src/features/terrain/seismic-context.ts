
export type SeismicSurfaceMetric = "activity" | "faults";
export type GroundMaterial = "unknown" | "rock" | "soft" | "fill";
export const GROUND_CONTEXT: Record<GroundMaterial, { title: string; detail: string }> = {
  unknown: { title: "Material del suelo sin verificar", detail: "No hay sondeos ni mediciones de velocidad de ondas del sitio. No se puede estimar amplificación local ni susceptibilidad a licuefacción." },
  rock: { title: "Roca declarada · requiere comprobación", detail: "La roca puede responder de forma distinta a sedimentos blandos, pero fracturas, meteorización y capas superficiales pueden modificar el comportamiento. No confirma una cimentación adecuada ni ausencia de sacudida." },
  soft: { title: "Revisar posible amplificación en sedimentos blandos", detail: "Los sedimentos blandos pueden amplificar la sacudida. Solicita caracterización geotécnica y respuesta del sitio. La licuefacción requiere además condiciones de granulometría y saturación que aquí no están verificadas." },
  fill: { title: "Priorizar caracterización del relleno", detail: "Comprueba origen, espesor, compactación y nivel freático del relleno. Asentamientos y respuesta sísmica requieren ensayos; no se puede deducir su comportamiento de una imagen del edificio." },
};
