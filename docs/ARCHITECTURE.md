# Arquitectura de LogMaster

La aplicación de página única de Vue 3.5 y TypeScript se compila con Vite 7. El BFF de Node 22 sirve los archivos generados en `client/dist` y comparte el manejador HTTP con el servidor de desarrollo. La API Go en `server-go/` es el único backend de dominio vigente. La referencia `backup/node-before-retirement-2026-10-10` conserva el servidor anterior; los fixtures y las pruebas Go mantienen sus contratos, esquema y formatos criptográficos.

```mermaid
flowchart LR
  Browser[Vue 3.5 y Vue Router 4] -->|HTTPS, cookies HttpOnly, JSON, Blob privado y SSE| Proxy[Nginx TLS]
  Proxy -->|Interfaz y /api/v1 mismo origen| BFF[Node 22 y archivos de Vite]
  BFF -->|Bearer solo entre servidores| API[Go: net/http y Chi]
  API -->|pgx / sqlc y transacciones| PG[(PostgreSQL 16)]
  API -->|SMTP local o TLS explícito| Mail[Mailpit o proveedor configurado]
  API -->|pg_dump / pg_restore / psql sin shell| Backup[Respaldos cifrados]
  CLI[CLI ops: simulación y confirmación de destino] --> PG
  CLI --> Stage[(PostgreSQL de restauración separado)]
```

En Compose, `LOGMASTER_PROXY_IP` fija la dirección del servicio frontend porque es el BFF quien se conecta a Go. La API confía solo en esa dirección; Nginx sustituye los encabezados de IP del navegador antes de enviar la solicitud a frontend.

`cmd/logmaster` coordina configuración, comprobación del esquema, servidor y apagado. `internal/httpapi` contiene los handlers y reglas de operación; `internal/store` contiene consultas pgx generadas con sqlc. `internal/security` conserva los formatos criptográficos; `internal/backup` contiene el archivo cifrado y la ejecución binaria de PostgreSQL; `db` contiene las migraciones SQL y la adopción de la baseline validada.

La sesión se valida contra el usuario actual de PostgreSQL en cada solicitud y durante el SSE. La API aplica roles, cambio obligatorio, límites de solicitud y contraseña adicional. El perfil y los valores personales del historial se cifran; las fotografías son BYTEA y solo se sirven autenticadas.

El registro de visita y sus datos, las transiciones e intervalos, las ediciones y la cancelación confirman su auditoría en la misma transacción. Se usan bloqueos de filas y restricciones parciales para impedir visitas o intervalos abiertos duplicados. La retención adquiere un bloqueo asesor y verifica la antigüedad y las referencias antes de eliminar registros.

Los rangos se calculan en America/Caracas, con TIMESTAMPTZ. Las listas se paginan en SQL y las estadísticas se agregan en PostgreSQL. La búsqueda usa trigramas HMAC-SHA-256, clave derivada con contexto exclusivo y verificación exacta tras descifrar solo candidatos. Perfil/índice cambian en la misma transacción; cancelación elimina sus entradas. La reconstrucción por lotes es idempotente y el arranque exige estado listo y fingerprint correcto. El calendario agrega conteos diarios y carga detalle paginado para fechas densas.

Administración carga gráficos, estadísticas, calendario y respaldos al abrir sus pestañas; ExcelJS/jsPDF se importan al exportar. Se comprueba el total antes de recopilar páginas: PDF 2.000, Excel 20.000. La recopilación admite cancelación y detecta cambios en los datos.

Compose utiliza imágenes con versiones/digests, usuarios dedicados, secretos de archivo y volúmenes separados. Solo publica HTTPS; el override de ensayo liga diagnósticos a loopback. La API limita el cuerpo JSON total a 5 MiB; Nginx aplica el límite correspondiente y desactiva buffering SSE. Systemd programa respaldo diario y restauración semanal desechable. Véase [OPERATIONS](OPERATIONS.md).

El BFF comprueba la sesión y los permisos antes de servir una ruta protegida. Si corresponde, devuelve una redirección HTTP 302. El HTML incluye el tema y un JSON escapado con el usuario inicial. Vue Router comprueba las navegaciones internas y Go sigue autorizando cada operación. Reka UI aporta diálogos e interruptores, Tailwind CSS 4 conserva los estilos y TanStack Vue Query administra las consultas.

El proxy envía las credenciales a Go mediante Bearer y transmite fotografías y eventos SSE sin acumular el cuerpo. Solo reintenta lecturas GET o HEAD al renovar una sesión. Las respuestas privadas usan `no-store`. Los recursos con hash de `/assets/` admiten caché inmutable.

Goose prepara el esquema por un comando explícito; el arranque solo comprueba su versión. Las migraciones inversas rechazan la eliminación de datos de consentimiento. Los detalles, restricciones locales y ensayos están en [BACKEND_GO_MIGRATION](BACKEND_GO_MIGRATION.md).
