# Verificación del proyecto

## Comprobaciones reproducibles

Con Node.js 22 y las dependencias instaladas:

```bash
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

CI ejecuta las comprobaciones del repositorio. El estado del badge y los registros de cada ejecución son la referencia actual; no se fija aquí un número permanente de pruebas.

## Qué cubren las pruebas

- Normalización de reportes, consolidación y clasificación geográfica.
- Valores desconocidos, rangos temporales, formato de hora y exportación.
- Reglas y canales de alertas.
- Selección del terreno, coherencia de coordenadas, prioridad de estudios y aptitud sin determinar.
- Interpretación regional de materiales, distinta de un estudio del suelo.
- Ejecución manual de Savia, cancelación y tratamiento de errores.
- Generación del informe de Terrenos y lectura de gráficos.
- Simulación educativa, ondas y reposo al terminar.

Los casos de prueba pueden utilizar datos controlados. Las vistas de producción no deben presentar esos datos como observaciones reales.

## Revisión visual

Comprobar las rutas principales en móvil y escritorio: lectura, reflujo, controles de teclado, mapa sin desbordamiento, conversación centrada, etiquetas y ausencia de barras de desplazamiento duplicadas. Revisar también el PDF descargado con textos extensos y datos ausentes.

Las pruebas técnicas no certifican precisión geotécnica, cumplimiento legal, impacto ambiental o accesibilidad completa. No se invoca IA de pago únicamente para comprobar la documentación.

Revisión: 12/12/2026.
