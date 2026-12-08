# Recursos y contratos existentes

Fuente: `https://github.com/Zreyter/api-vehiculo-iot`, revisión `e6830289885ff20dbe7ad8836188041d308bc3c2`, archivos `app/api/routes.py`, `app/api/catalog_routes.py`, `app/models/schemas.py`, `app/services/vehicle_service.py`, `app/websocket/gateway.py`, `app/core/security.py` y `control-iot/js/practice-control.js`. Verificación de código fuente, no equivalencia afirmada con el despliegue activo.

| Recurso | Dirección registrada en el proyecto |
| --- | --- |
| API HTTPS | https://cape-landside-tidy.ngrok-free.dev |
| Swagger | https://cape-landside-tidy.ngrok-free.dev/docs |
| OpenAPI | https://cape-landside-tidy.ngrok-free.dev/openapi.json |
| Observación WSS, vehículo 1 | wss://cape-landside-tidy.ngrok-free.dev/ws/vehiculos/1 |
| Unidad de prueba histórica | 1; confirmar ficha y propiedad con GET real |

La URL base y unidad son editables. Esta preparación no confirmó disponibilidad, certificado ni origen CORS contra el servicio vivo; la solicitud desde el entorno agotó el tiempo de conexión.

## HTTP

| Método y ruta | JSON de entrada | Autenticación | Éxito y errores de contrato |
| --- | --- | --- | --- |
| GET `/openapi.json` | Sin cuerpo | Pública | 200, errores de infraestructura |
| POST `/comercial/acceso` | `{"correo":"USUARIO","clave":"CLAVE"}` | Pública, genera sesión | 200 `{token,nombre,rol}`; 401, 422, 429 |
| GET `/admin/vehiculos/{id_vehiculo}` | Sin cuerpo | Bearer sesión operativa del propietario en modo comercial | 200 ficha; 401, 403, 404, 409, 422, 503 |
| GET `/admin/vehiculos/{id_vehiculo}/comandos` | Sin cuerpo | Bearer sesión de propietario o administrador según versión | 200 lista; 401, 403, 404, 409, 422, 503 |
| POST `/vehiculos/{id_vehiculo}/movimientos` | `{"id_comando":ID_REAL,"origen":"Sensores 5.2"}` | Bearer sesión del propietario | 200 evento `movimiento_individual`; 401, 403, 404, 409, 422, 503 |

No se escribe mediante GET. `id_comando` es un entero positivo: resolver desde el catálogo. El cuerpo no recibe un campo `codigo` ni un campo de duración. La pausa y pulso de esta práctica se simulan en frontend. `origen` admite hasta 30 caracteres. En configuración legada, la seguridad usa `CONTROL_TOKEN`; en modo comercial, usar la sesión y permisos de usuario, no sustituirla por una clave OpenAI.

Un éxito en movimientos confirma estado e historial en RDS y publica un evento; **no envía salidas al hardware** en el servicio `VehicleService.move`. Puede funcionar sin ESP8266 conectado. La aplicación de sensores no utiliza rutas físicas `/control` ni rol `iot-control`.

## Catálogo y bloqueos

La respuesta real debe aportar `id_comando`, `id_vehiculo`, `codigo`, `nombre` y `activo`. La lista contiene también inactivos; filtrar `activo === 1`. No cargar una tabla ficticia como si hubiera sido consultada.

| Gesto | Referencia histórica | Estado actual |
| --- | --- | --- |
| Delante / atrás | Códigos 2 / 3 | Propuestos; confirmar catálogo vivo |
| Orugas izquierda / derecha | 10 / 13 | Propuestos; confirmar catálogo vivo |
| Rotación cabina izquierda / derecha | Sin correspondencia inequívoca | Bloqueado hasta verificar código real |
| Sacudida arriba / abajo | Sin correspondencia inequívoca | Bloqueado hasta verificar código real |
| DETENER | Código 0 en el modo de registro, si existe en RDS | Ausencia impide armar AWS |
| Otros mecanismos | Botones derivados del catálogo | Pendiente consulta |

Los códigos 1/4 están documentados como pala izquierda/derecha; no se reinterpretan automáticamente como giro de cabina. Los códigos 11/12 están documentados como agarrar/soltar; no se reinterpretan como subir/bajar. El usuario reportó previamente que la salida etiquetada Silencio ejecutaba la demo: por esa discrepancia tampoco se garantiza que los nombres históricos coincidan con el montaje. No se ha verificado cableado y esta práctica no conectará hardware.

Si falta DETENER o algún mecanismo: anotar fecha, ruta consultada, respuesta real y función bloqueada en PRUEBAS. No crear rutas, registros ni cambiar backend. Se pueden seguir probando candidatos simbólicos en modo LOCAL.

## WSS y autenticación independiente

Navegador: `new WebSocket(url, ['iot-monitor', 'token.' + BASE64URL(token)])`. El servidor valida el origen y la sesión. No usar `?token=` ni colocar secretos en archivos. Base64URL es codificación, no cifrado; necesita WSS. El backend admite también un observador externo sin subprotocolo usando encabezado `Authorization: Bearer TOKEN`, según `SocketGateway.authorize`.

En Postman:

1. New → WebSocket, URL WSS anterior y encabezado `Authorization: Bearer TOKEN_DE_SESION`.
2. No enviar `iot-monitor` en Postman si no se suministra también el esquema de token por subprotocolos/origen que espera el navegador. El observador con encabezado Bearer no necesita fingir el origen del sitio.
3. Connect. El código fuente indica que se emite `tipo: estado`; registrar si el despliegue realmente lo devuelve.
4. Desde Swagger ejecutar POST movimientos con un `id_comando` copiado de GET comandos y el hardware desconectado.
5. Conservar temporalmente el evento en la consola de Postman. Comparar el vehículo, código, ID y `marca_temporal` reales con HTTP. No se exige entregar captura.
6. Repetir con la aplicación y cada gesto; comprobar también el POST DETENER tras una sacudida.

Campos definidos en `Event`: `tipo`, `id_vehiculo`, `id_comando`, `comando`, `codigo`, `marca_temporal`, `estado` y otros opcionales. No inventar `request_id` ni afirmar correlación inequívoca si dos clientes envían lo mismo a la vez; comparar la tupla disponible y registrar discrepancias. `ejecucion_fisica_confirmada`, `salidas_aplicadas_confirmadas` y `orden_enviada` describen cosas distintas. Un `movimiento_individual` de registro conserva las confirmaciones físicas falsas.

WSS conecta por sesión explícita; pérdida, evento malformado o cierre desarma. La reconexión no reenvía movimientos ni rearma automáticamente. En la interfaz RDS sigue Sin verificar al no existir un diagnóstico permanente usado por este módulo.
