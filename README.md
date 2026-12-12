<div align="center">

<img src="docs/banner.png" alt="Telúrica - monitor sísmico de Panamá en tiempo real" width="100%">

# Telúrica

**Sismos en Panamá, en tiempo real.**

[Abre Telúrica](https://telurica.vercel.app/)

Detecciones de EMSC y USGS para Panamá y su zona marítima próxima, con mapas, historial, análisis y alertas en el navegador.

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TanStack Start](https://img.shields.io/badge/TanStack-Start-ff4154)
![Tailwind](https://img.shields.io/badge/Tailwind-v4-38bdf8?logo=tailwindcss&logoColor=white)
![License](https://img.shields.io/badge/licencia-MIT-green)
[![CI](https://github.com/pablo2611/telurica/actions/workflows/ci.yml/badge.svg)](https://github.com/pablo2611/telurica/actions/workflows/ci.yml)

[Guía por secciones](docs/GUIA_PUBLICA.md) · [Fuentes](API_SOURCES.md)

</div>

Telúrica es una plataforma informativa y educativa sobre actividad sísmica en Panamá y su zona marítima próxima. Integra registros, mapas, explicaciones y recursos de preparación. Su aporte a la sostenibilidad está en facilitar la comprensión del territorio y la prevención; el impacto ambiental y educativo todavía debe medirse.

> No predice terremotos, certifica terrenos ni concede permisos. Para emergencias, sigue a SINAPROC y llama al 911.

## Las secciones

- **Resumen:** panorama de la actividad, eventos destacados y acceso al resto de la plataforma.
- **Monitor:** mapa interactivo con eventos, filtros, capas, detalle y cronología.
- **Terrenos:** exploración de una coordenada según el proyecto, antecedentes cercanos y próximos estudios.
- **Tectónica:** placas, fallas, antecedentes documentados y simulación educativa del movimiento.
- **Historial:** consulta de registros y exportación de la selección.
- **Análisis:** gráficas del catálogo por período, magnitud, profundidad y territorio.
- **Alertas:** reglas y prueba de avisos durante el uso de la página.
- **Savia IA:** preguntas en lenguaje natural con datos y visualizaciones.
- **Educación:** conceptos y preparación antes, durante y después de un sismo.
- **Fuentes:** procedencia, disponibilidad y alcance de la información.

La [guía pública](docs/GUIA_PUBLICA.md) explica qué hacer en cada sección y cómo leer sus resultados.

## Cómo funciona

1. Se consultan y organizan registros de USGS y EMSC, conservando su procedencia.
2. Los reportes coincidentes se consolidan para reducir duplicados y se clasifican geográficamente.
3. Mapas, cifras y gráficas representan la selección de lugar y período.
4. Savia puede ayudar a interpretar esa información cuando la persona envía una consulta.

La fecha de actualización y el estado de las fuentes importan. Una consulta fallida no equivale a cero sismos. La cobertura y los registros pueden revisarse; tiempo real no significa disponibilidad ni entrega instantánea garantizadas.

## Terrenos: qué permite concluir

Se elige un punto y un tipo de construcción. La vista cenital permite explorar sismos, fallas regionales, ciudades cercanas y contornos de casas y edificios donde hay cobertura. El punto seleccionado es rojo; los anillos miden distancia, no zonas seguras o peligrosas.

El panel organiza las observaciones y la prioridad de estudios. El relieve y los materiales regionales aportan contexto; no identifican por sí solos la composición, resistencia o respuesta de una parcela. La geología de MiAmbiente se presenta a escala regional, con su disponibilidad y límites.

**La aptitud para construir sigue sin determinarse sin estudios del predio y del proyecto.** Escuelas, centros de salud y obras de mayor exigencia necesitan revisión especializada. La guía de preparación orienta sobre municipio, estudios, diseño y revisión ambiental, sin asignar permisos ni categorías automáticamente.

Savia en Terrenos se ejecuta únicamente al pulsar **Analizar**. Cambiar el punto, abrir la página, actualizar el catálogo o descargar el informe no inicia otra consulta de IA. El informe conserva el mapa y la información disponible al descargarlo; no es un documento que siga actualizándose.

## Savia: IA educativa

El modelo de lenguaje utilizado es **NVIDIA Nemotron 3.5 Lightning 30B A3B**. La aplicación calcula las cifras y construye los visuales; el modelo ayuda a redactar una explicación con ese contexto. No es un modelo entrenado por el equipo para predecir terremotos.

Puedes pedir un mapa, una tabla, una gráfica o una explicación; detener la solicitud y limpiar la conversación. Las sugerencias se renuevan diariamente según el catálogo y referencias elegibles. Un titular sirve para proponer una pregunta, no como confirmación de sus afirmaciones.

La IA puede equivocarse o no estar disponible. Si se muestran datos del catálogo sin explicación de IA, se distingue su procedencia. En Terrenos, una explicación fallida no se sustituye por una aprobación automática.

No introduzcas datos personales ni documentación privada en el chat. Consulta [Seguridad y privacidad](SECURITY.md).

## Tres herramientas diferentes

- **Modelo de lenguaje:** Nemotron explica información en lenguaje natural.
- **Modelo regional de sacudida:** Allen, Wald y Worden (2012) aproxima intensidad a partir de características de eventos; no mide daños de la parcela.
- **Simulación educativa:** un modelo masa-resorte amortiguado ilustra tensión, ruptura, ondas y réplicas con tiempos didácticos.

Ninguna de estas herramientas determina la fecha del próximo sismo ni autoriza una obra.

## Avisos y uso en móviles

Las alertas funcionan con la página abierta y dependen de los permisos y capacidades del dispositivo. El sonido necesita activación mediante una interacción; usa **Probar alerta**. Los navegadores móviles pueden restringir sonido, vibración y notificaciones, especialmente en segundo plano.

Los mapas requieren un navegador con WebGL. Las animaciones ofrecen controles y respetan la preferencia de movimiento reducido. Los colores se acompañan de textos o leyendas y describen el dato indicado, no una seguridad general del terreno.

## Desarrollo y verificación

Requisitos: Node.js 22 y npm.

```bash
npm ci
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

La disponibilidad de integraciones opcionales depende de su configuración privada, que no se publica en esta documentación. Las comprobaciones del código no sustituyen una evaluación científica, geotécnica ni de impacto social.

Stack: React, TypeScript, TanStack Start, Tailwind CSS, MapLibre, ECharts y Motion.

## Documentación

- [Guía pública por secciones](docs/GUIA_PUBLICA.md)
- [Fuentes y límites](API_SOURCES.md)
- [Recorrido de la información](DATA_ARCHITECTURE.md)
- [Clasificación geográfica](GEOGRAPHIC_FILTERING.md)
- [Alertas](ALERT_SYSTEM.md)
- [Diseño](DESIGN_SYSTEM.md)
- [Compatibilidad](BROWSER_COMPATIBILITY.md)
- [Seguridad y privacidad](SECURITY.md)
- [Pruebas](TESTING.md)
- [Componentes y atribuciones](COMPONENTS_SOURCES.md)

## Licencia y atribuciones

Código bajo [MIT](LICENSE). Las fuentes, mapas e imágenes conservan sus términos y atribuciones. OpenStreetMap, OpenFreeMap, Esri, geoBoundaries y las instituciones citadas se reconocen en la plataforma. Las ilustraciones educativas no son fotografías de campo ni mapas oficiales de amenaza.

Documentación revisada el 12 de diciembre de 2026, según el código del repositorio. No acredita que un despliegue esté activo ni que todos los proveedores estén disponibles.
