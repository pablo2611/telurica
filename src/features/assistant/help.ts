/** Only complete onboarding phrases; this is not a bypass for arbitrary requests. */
export function assistantHelp(question: string): string | null {
  const text = question.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[¿?¡!.,;:]/g, "").replace(/\s+/g, " ").trim();
  if (!/^(?:(?:hola|buenas|buenos dias|buenas tardes|buenas noches)(?: savia)? ?)?(?:(?:que (?:puedes|podes|sabes) hacer)|(?:en que (?:me )?puedes ayudar(?:me)?)|(?:como (?:funcionas|te uso|puedo usarte|se usa savia))|(?:quien eres)|(?:ayuda)|(?:que eres))?$/.test(text) || !text) return null;
  return "Hola, soy Savia, el asistente de Telúrica. Puedo ayudarte a consultar los sismos de Panamá, comparar provincias y períodos, y mostrar tablas, gráficas o mapas con los registros disponibles. También explico las fuentes, las fallas y qué estudios hacen falta para evaluar un terreno.\n\nPuedes preguntarme: «¿Cuál fue el sismo más fuerte esta semana?» o «Muéstrame un mapa de los sismos en Chiriquí».\n\nNo predigo cuándo ocurrirá un terremoto ni certifico si un terreno es seguro para construir.";
}
