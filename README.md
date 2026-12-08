# Práctica 5.2 · SensorLab / Excavadora IoT

Aplicación independiente para interpretar orientación, rotación y sacudidas del teléfono. Inicia desarmada, mantiene las lecturas en el navegador y envía exclusivamente comandos al contrato REST existente. El hardware debe permanecer desconectado. No se modificaron CONTROL, 5.1, la API, la base de datos ni el firmware.

## Estado real de la entrega

Código, simulación y pruebas automáticas disponibles en el repositorio independiente `Zreyter/practica-5-2-sensores-iot`. Sitio publicado y comprobado en HTTPS: [abrir SensorLab](https://zreyter.github.io/practica-5-2-sensores-iot/). [Repositorio](https://github.com/Zreyter/practica-5-2-sensores-iot). Se verificaron visualización de escritorio, simulación, calibración, armado local y desarme al liberar habilitación en el sitio publicado. No confundir esas comprobaciones con validación en teléfono o AWS. Se incluye `scripts/publicar.sh` para mantener el proyecto desde una cuenta autenticada.

No se ha hecho una prueba física con teléfono, ni una sesión externa de Postman, ni una consulta autenticada al catálogo de AWS. No declarar esos puntos aprobados. La API pública no respondió desde este entorno durante la preparación; eso no prueba que esté apagada. Los contratos se revisaron en el repositorio público `Zreyter/api-vehiculo-iot`, revisión `e6830289885ff20dbe7ad8836188041d308bc3c2`.

## Ejecución local

Requiere navegador moderno, Node.js 20+ para pruebas y Python 3 para servir archivos. El sitio de producción no instala dependencias y utiliza módulos ES nativos.

```bash
npm test
npm start
```

Abrir http://localhost:5173. Alternativa: extensión Live Server de VS Code sobre `index.html`. Live Server sirve para interfaz y simulación en el escritorio. En el teléfono, HTTP a la IP de la computadora no satisface el requisito HTTPS de sensores. Usar GitHub Pages para pruebas reales; no desactivar seguridad del navegador.

1. Marcar **Simulación local**, esperar un segundo y pulsar **Calibrar neutral**.
2. Pulsar **Armar control**, mantener habilitación y pasar por neutral.
3. Mover beta, gamma o alpha desde los deslizadores. No se envía red en LOCAL.
4. Soltar habilitación desarma. Esc y DETENER tienen prioridad.
5. En escritorio, enfocar habilitación, mantener Espacio y usar W/S (inclinación), A/D (orugas), Q/E (cabina), R/F (sacudidas), N (neutral), sin cambiar foco. En teléfono se permite interacción multitáctil. Perder foco desarma deliberadamente. Las pruebas unitarias cubren las dos fases y el bloqueo.

## Fuente, unidades y permisos

Referencias requeridas: [DeviceOrientationEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceOrientationEvent) y [DeviceMotionEvent](https://developer.mozilla.org/en-US/docs/Web/API/DeviceMotionEvent). Se consultó también el contenido de referencia de MDN mediante su repositorio oficial `mdn/content`. No confundir aceleración con velocidad angular. MDN advierte diferencias de coordenadas entre navegadores: los signos deben validarse físicamente.

| Lectura | Eje | Unidad |
| --- | --- | --- |
| alpha | Z | grados, normalización circular al comparar |
| beta | X | grados |
| gamma | Y | grados |
| acceleration x/y/z | ejes del dispositivo | m/s², sin gravedad |
| accelerationIncludingGravity x/y/z | ejes del dispositivo | m/s², con gravedad |
| rotationRate alpha/beta/gamma | velocidad alrededor de ejes | grados/s |

Activar sensores solicita ambos permisos desde el mismo gesto antes del primer `await`, cuando existen `requestPermission()`. Se gestionan denegación, contexto no seguro, API ausente, valores null, falta de eventos y muestras obsoletas. Se retiran listeners al desactivar. Los tiempos internos usan `performance.now()`; la consola usa hora civil solo para lectura humana.

Se usa **pantalla vertical primaria (ángulo 0°)**. Un cambio a 90°, 180° o 270° invalida neutral y desarma. No se presupone que `screen.orientation.lock()` funciona. La página indica volver a vertical y recalibrar.

### Registro obligatorio del teléfono (completar al probar)

| Dato | Resultado observado |
| --- | --- |
| Modelo físico | Pendiente, no inferido del user-agent |
| SO y versión | Pendiente |
| Navegador y versión | Pendiente; la interfaz muestra su user-agent |
| Contexto HTTPS | Pendiente en Pages |
| Permiso orientación / movimiento | Pendiente |
| Signos delante/lateral/cabina/vertical | Pendiente; invertir desde interfaz si corresponde |
| Reposo / inclinación / rotación | Pendiente |
| Aceleración nativa o estimada | Pendiente |

## Calibración y motores

Neutral exige al menos diez muestras que cubran 500 ms en una ventana reciente de 850 ms, con oscilación máxima de 2°. La rotación alpha se normaliza a −180°…180°; cruzar 359°/0° no produce un giro de 359°. El controlador aplica un filtro circular de primer orden, zona muerta inicial de 10° para orugas y 15° para cabina, histéresis de 3° y estabilidad de 250 ms. Se puede ajustar sensibilidad; cambiarla desarma. Dos ejes activos a la vez producen conflicto y STOP.

El ángulo del teléfono indica intención relativa. No representa un ángulo medido de la cabina: no existe realimentación de posición mecánica.

La sacudida usa la aceleración lineal proyectada al eje vertical del mundo. Para la convención DeviceOrientation `Rz(alpha) Rx(beta) Ry(gamma)`, se calcula:

`az_mundo = -cos(beta)*sin(gamma)*ax + sin(beta)*ay + cos(beta)*cos(gamma)*az`

El umbral inicial es 5 m/s². La primera fase detiene las inclinaciones; un frenado opuesto entre 100 y 300 ms confirma arriba o abajo. El frenado no se considera otro gesto. Después se bloquea 800 ms; el pulso de registro dura 500 ms y solicita STOP. Se exige neutral para reanudar. Valores 5 m/s² y ventanas son iniciales: ajustar en teléfono real y documentar falsos positivos.

Si `acceleration` no existe, se valida gravedad en reposo: magnitud y proyección entre 8.5 y 11 m/s², al menos 20 muestras sobre 800 ms y varianza menor que 0.06. Solo después se resta la componente estable de gravedad. Una interrupción prolongada invalida la estimación. Hasta validar, se deshabilitan sacudidas; no se inventan ceros para datos null. Esta estimación debe validarse además físicamente antes de aprobar prueba A/B.

## Arquitectura y futura integración en CONTROL

| Archivo | Responsabilidad |
| --- | --- |
| `js/app.js` | Composición y eventos de la aplicación independiente |
| `config.js` | Configuración pública, sin secretos |
| `sensor-manager.js` | Permisos, listeners y muestras monotónicas |
| `orientation-engine.js` | Funciones puras de orientación y candidato simbólico |
| `shake-engine.js` | Proyección y detector puro con estado explícito |
| `command-controller.js` | Filtro, estabilidad, arbitraje, estados, STOP y respuestas tardías |
| `api-client.js` | Fetch, catálogo, contratos y escritura por POST |
| `ws-client.js` | Observador WSS autenticado; nunca controla hardware |
| `ui.js` | Render mediante `textContent`, lecturas y consola |

Los motores reciben muestras/configuración y devuelven acciones simbólicas. No conocen DOM, URL ni IDs. `CommandController` recibe un adaptador `send(action, mode)` por inyección; expone `iniciar`, `detener` y `actualizar`. Se puede sustituir el adaptador para reutilizar el cliente de CONTROL. El registro REST reutiliza una adaptación de `control-iot/js/practice-control.js` de `api-vehiculo-iot` (revisión `e683028`). Conserva su cola de escrituras y la correlación HTTP/WSS. El adaptador de sensores resuelve los comandos con los nombres e IDs del catálogo. Los motores siguen independientes del joystick.

Para integración posterior: selector **exclusivo** entre joystick, cámara y sensores. Al cambiar, desarmar, esperar la petición STOP de la fuente previa, invalidar callbacks pendientes, dar de baja sus listeners, y exigir habilitación manual y neutral de la nueva fuente. No copiar el cliente Fetch si CONTROL ya lo proporciona: adaptar `send` y recepción de eventos. Esta integración está documentada; no se realizó en CONTROL.

## Estados y límites de parada

DESARMADO → LOCAL o ARMADO por acción explícita; mientras se escribe pasa a ENVIANDO; un fallo lleva a ERROR. Soltar, perder lecturas, ocultar pantalla, perder foco, cambiar modo, configuración o conexión WSS desarma. Recuperar red o WSS no rearma. El canal WSS se reconecta únicamente mediante **Conectar catálogo y WSS**; conserva la exigencia de rearme manual.

Las órdenes se envían por transición, nunca por cada evento de sensor. STOP invalida las órdenes en cola y las respuestas tardías no reactivan el control. El STOP se ordena después de una escritura HTTP en curso, para evitar que una escritura tardía lo sobrescriba en condiciones normales. Un timeout o aborto no garantiza que el servidor haya cancelado la escritura: una petición ya aceptada puede completarse fuera de orden. Sin red no se afirma parada remota. Una parada recibida y registrada tampoco prueba ejecución física. No se confía en el cierre de pestaña para detener un dispositivo.

El pulso de 500 ms es **de laboratorio**, no un watchdog. Antes de conectar hardware en un desarrollo futuro se necesitan watchdog y pulsos temporizados garantizados en el dispositivo. Esta práctica no llama `/control`, ni envía órdenes por `iot-control`, ni modifica firmware.

## Contrato y catálogo

Consultar [docs/CONTRATOS.md](docs/CONTRATOS.md). El token se introduce en un campo de contraseña y queda solo en memoria. No se persiste, no se registra y no se incluye en la URL. Utilizar una sesión operativa de usuario asignado al vehículo, no publicar tokens privilegiados. La aplicación no pide credenciales AWS, RDS ni OpenAI.

El catálogo se carga por GET real y se validan IDs, códigos activos únicos y pertenencia al vehículo. La aplicación convierte código → `id_comando` para escribir; nunca supone que son iguales. La interfaz ofrece los mecanismos de la lista activa. Las asignaciones de cabina, subir y bajar quedan inicialmente sin contrato: **no se identifican por semejanza de nombres**. Seleccionar solo cuando se compruebe que el comando real implementa esa función. La interfaz desarma al cambiar asignaciones. En AWS requiere confirmación de correspondencias y signos; duplicar el mismo código en varias acciones bloquea el armado.

Si falta código DETENER en el catálogo de registro, no se arma AWS. No se crea un comando, ruta ni migración para solucionar ese bloqueo. Dejarlo documentado conforme a 1.5.

RDS permanece **Sin verificar**: aunque una lectura del catálogo demuestra una operación de lectura exitosa en ese momento, no se presenta como diagnóstico permanente ni se inventa un endpoint de salud. WSS se marca conectado después de recibir el primer JSON válido, no solo por `open`.

## Pruebas y trazabilidad

`npm test`: pruebas automáticas de cálculos puros, proyección, frenado, estimación de gravedad y fallos/control asíncrono. [docs/PRUEBAS.md](docs/PRUEBAS.md) separa lo automatizado de las pruebas A–E y los pasos pendientes en teléfono, AWS y cliente externo. No se exige adjuntar capturas y no se incluyen como evidencia de entrega.

## GitHub Pages

El repositorio incluye Git propio, independiente del backend. Para publicar desde una computadora autenticada con GitHub CLI:

```bash
bash scripts/publicar.sh
```

El script ejecuta las pruebas, exige cambios confirmados y `gh auth login`, crea un repositorio público independiente, sube `main` y solicita Pages con fuente `main` y `/`. Si no tienes GitHub CLI, crea el repositorio `practica-5-2-sensores-iot` en GitHub y sigue las instrucciones de GitHub para agregar el remoto y subirlo. En Settings → Pages selecciona **Deploy from a branch**, **main**, **/ (root)** y Save. Espera la construcción y verifica la URL HTTPS en teléfono. Todos los recursos usan rutas relativas; no requiere backend adicional ni workflow.

Origen a verificar: `https://USUARIO.github.io` (sin la ruta del repositorio). El backend debe autorizarlo en `BROWSER_ORIGINS`, tanto para CORS como para autenticación del socket por subprotocolos. Primero comprobar si ya está autorizado. Como esta práctica prohíbe modificar backend, si no lo está documentar el bloqueo y solicitar al responsable la habilitación del origen; no cambiar seguridad, no usar proxies ni modo inseguro. CORS no autentica usuarios.

## Entrega en la plataforma

Únicamente **URL real del repositorio**, **URL HTTPS real del sitio** y conclusiones técnicas. No entregar este ZIP como sustituto de las dos URLs. No adjuntar PDF, Word, capturas o informes adicionales. Redactar conclusiones cuando se hayan hecho las pruebas pendientes; no declarar verificaciones físicas por resultados simulados.
