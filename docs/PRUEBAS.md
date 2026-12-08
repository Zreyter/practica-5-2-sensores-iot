# Verificación y resultados

## Pruebas automatizadas ejecutadas

`npm test` / `node --test tests/*.test.js`: **18 pruebas aprobadas** en Node 24.22.3. Incluye neutral, umbrales exactos, histéresis, conflictos, ruido por filtro circular, alpha 359°/0°, pantallas 90°/180° inválidas, vectores null, proyección con teléfono inclinado, frenado temprano/tardío, bloqueo de sacudida, gravedad en reposo validada, estabilidad, habilitación, envío por transición, cambio de dirección con STOP, parada que invalida pendientes/respuestas tardías y error HTTP con intento de STOP. También se comprobaron permisos solicitados desde un gesto, denegación, retirada de listeners, null preservados, tiempos monotónicos y WSS listo solo tras JSON válido. Fetch se sustituye en las pruebas del cliente: se valida el JSON y POST con ID distinto de código, HTTP 403 y JSON inválido.

No confundir estas pruebas sintéticas con las pruebas físicas A–E. Se revisó visualmente la interfaz de escritorio del sitio publicado desde el navegador conectado. Se comprobaron simulación, captura neutral, armado LOCAL y desarme al soltar habilitación. No se observaron errores de la aplicación en la consola durante ese recorrido; los mensajes de la extensión del navegador no corresponden al sitio. La revisión visual móvil y la prueba de sensores físicos quedan pendientes. Se ejecutó además una comprobación de integración DOM con jsdom: calibración, habilitación, avance, liberación, sacudida arriba, STOP temporizado, cero peticiones Fetch en LOCAL y permisos denegados aprobaron. Esta comprobación no es un navegador visual ni prueba sensores físicos.

## Matriz de pruebas manuales obligatorias

Registrar resultados reales aquí; estado inicial **Pendiente**. No se exige entregar capturas. Para cada fila anotar resultado esperado, observado, fecha, teléfono/navegador y discrepancias. Nunca copiar tokens a este documento.

| Prueba | Procedimiento / esperado | Observado |
| --- | --- | --- |
| A · lecturas reales | HTTPS en teléfono, permisos, alpha/beta/gamma y XYZ; reposo e inclinación; neutral estable | Pendiente |
| A · acceleration null | Verificar estimación de gravedad validada; si no valida, sacudidas deshabilitadas | Pendiente |
| B · delante/atrás | Catálogo real, mantener habilitación y gesto estable; POST y evento WSS externo concuerdan | Pendiente |
| B · giros orugas | Izquierda/derecha; un solo movimiento; STOP entre direcciones | Pendiente |
| B · cabina | Solo si hay comando real y signos confirmados; no equiparar ángulo de teléfono y posición mecánica | Bloqueado hasta catálogo |
| B · subir/bajar pala | Fase inicial + frenado; POST, evento externo y posterior DETENER | Bloqueado hasta catálogo |
| B · mecanismos táctiles | Todos los comandos activos restantes; habilitación, POST y evento externo | Pendiente |
| C · cruce alpha | 359° ↔ 0° sin salto ni orden falsa | Pendiente físico; cálculo automático aprobado |
| C · neutral y conflictos | Neutral STOP; dos ejes activos STOP y neutral antes de rearmar | Pendiente físico; lógica automática aprobada |
| C · sacudidas repetidas | Sin orden por frenado; bloqueo 800 ms; pulso 500 ms seguido de STOP | Pendiente físico; lógica automática aprobada |
| C · soltar / ocultar / pantalla | Desarme, STOP si REST accesible, pantalla vertical y nueva calibración | Pendiente |
| D · WSS desconectado | Desarme, invalida pendientes, intenta STOP; reconectar y rearmar manualmente | Pendiente AWS |
| D · HTTP fallido | ERROR, no reintentar activaciones; intentar STOP | Pendiente AWS; lógica automática aprobada |
| D · sin red | Desarme, STOP remoto sin confirmar, no reanudar tras volver la red | Pendiente |
| E · permisos denegados | Mensaje de error y control desarmado | Pendiente teléfono |
| E · APIs no disponibles | Aviso; simulación claramente LOCAL | Pendiente navegador |
| E · UI y accesibilidad | Sin desbordamiento a 390/1440 px; foco, teclado, Esc, DETENER visible | Escritorio publicado revisado; móvil y recorrido de teclado completo pendientes |
| E · Pages HTTPS | Certificado, recursos relativos, sin mixed content, REST/WSS autorizados | Publicación HTTPS verificada; REST/WSS con sesión real pendientes |

Probar sacudidas en posturas cómodas y distintas, reajustar umbral si hay falsos positivos y comprobar caminar/cambiar agarre sin órdenes accidentales. La estabilidad y zona muerta son ajustes iniciales, no resultados de validación física.

## Trazabilidad con la consigna

| Apartados | Implementación / pendiente |
| --- | --- |
| 1 | Contratos revisados en fuente; Swagger y catálogo vivo, evento en Postman pendientes |
| 2 | Estructura modular y Git independiente; Live Server documentado; teléfono pendiente |
| 3 | UI móvil, teléfono gráfico, brújula relativa, seis lecturas, consola, favicon y créditos; visual pendiente |
| 4 | Permisos, unidades, listeners, null, HTTPS y frescura implementados; teléfono pendiente |
| 5 | Neutral, circularidad, proyección, frenado, zonas muertas, filtro y arbitraje implementados; signos reales y catálogo pendientes |
| 6 | Cinco estados, habilitación, desarme y STOP; sin watchdog físico ni hardware conectado |
| 7 | Cliente Fetch modular, contrato actual, ID real, POST y errores implementados |
| 8 | Observador WSS real implementado; sesión independiente Postman y comparación pendientes |
| 9 | Motores puros, adaptador e integración futura documentados; CONTROL intacto |
| 10 | HTTPS/WSS, token solo memoria, textContent; origen de Pages por verificar, sin cambiar backend |
| 11 | Módulos SRP e inyección de adaptador; pruebas sintéticas aprobadas; accesibilidad visual pendiente |
| 12 | A–E pendientes donde requieren teléfono, red externa o publicación |
| 13 | Repositorio y Pages publicados desde main y raíz; despliegue exitoso y aplicación abierta por HTTPS |
| 14 | Verificación final pendiente en teléfono + AWS; no inventar resultados |
| 15 | Dos URLs reales y conclusiones cuando exista despliegue verificado; no adjuntar archivos como entrega escolar |

## Registro de discrepancias

- Catálogo vivo: pendiente (no se obtuvo autenticación de usuario ni respuesta remota durante esta sesión).
- DETENER: comprobar existencia de código activo en catálogo de registro. Sin él, AWS queda bloqueado.
- Cabina y subir/bajar: no hay correspondencia inequívoca en el código histórico. No se inventaron asignaciones.
- CORS/origen: pendiente. Si falta autorización, documentar el bloqueo para el responsable de backend.
- Hardware: no se conectó ni se enviaron comandos físicos durante este desarrollo.

## Enlaces publicados y verificados

- Repositorio: https://github.com/Zreyter/practica-5-2-sensores-iot
- Aplicación: https://zreyter.github.io/practica-5-2-sensores-iot/
- Fecha de verificación: 8 de diciembre de 2026 (México).
- Los 22 archivos publicados se cotejaron byte por byte con la versión local; las 18 pruebas se ejecutaron también sobre una copia clonada de GitHub y aprobaron.
