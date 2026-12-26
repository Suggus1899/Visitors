# LogMaster — control integral de visitantes

Aplicación para Industrias de Alimentos el Trébol: registro, consentimiento y fotografías; espera, admisión, salida temporal, reingreso y cierre; administración, auditoría y exportaciones PDF/Excel. La aplicación utiliza un cliente Vue, un intermediario Node y una API Go privada sobre PostgreSQL. El Node BFF gestiona las sesiones con cookies HttpOnly y transmite las solicitudes autorizadas a Go.

## Tecnologías

| Área | Tecnologías |
|---|---|
| Cliente web | Vue 3.5, Vue Router 4, TypeScript 5.9 y TanStack Vue Query 5 |
| Interfaz | Tailwind CSS 4, Reka UI, Lucide Vue Next y Vue Sonner |
| Construcción | Vite 7, PostCSS, Node.js 22 y pnpm 12.30.1 |
| Componentes de la aplicación | Axios, date-fns, Chart.js con vue-chartjs, ExcelJS, jsPDF y jsPDF AutoTable |
| Intermediario web (BFF) | Node.js 22 con `node:http` y `fetch` nativos, sin dependencias de ejecución adicionales para el servidor |
| API y datos | Go 1.27, Chi, pgx, sqlc, Goose y PostgreSQL 16 |
| Proxy e infraestructura | Nginx para TLS y Docker Compose |
| Pruebas y calidad | Vitest, Playwright, ESLint, vue-tsc y pruebas Go con `-race` |

El cliente es una SPA. Vite compila los archivos estáticos y el BFF de Node sirve el cliente y media las llamadas autenticadas a la API de Go. PostgreSQL mantiene los datos de la aplicación.

## Laboratorio reproducible en Linux

Requiere Docker Engine con Compose, Git y OpenSSL. Los scripts no instalan Docker. El laboratorio utiliza datos ficticios, Mailpit y un certificado temporal.

```sh
sh deploy/scripts/configure.sh
docker compose --profile test build
docker compose --profile test up -d --wait postgres mailpit
docker compose run --rm ops migrate
docker compose -f compose.yaml -f deploy/compose.admin.yaml run --rm ops ops roles --runtime-password-file /run/secrets/runtime_db_password --backup-password-file /run/secrets/backup_db_password --apply --confirm-target postgres:5432/logmaster_pilot
docker compose run --rm ops seed
docker compose --profile test up -d --wait api web
```

Acceso: **https://localhost:8443**. La contraseña inicial de `root` está en `SEED_ROOT_PASSWORD`, dentro del archivo privado `.local/containers/app.env`; debe cambiarse al entrar. La retención permanece desactivada. El arranque comprueba conexión, migraciones e índice; no cambia el esquema ni ejecuta semillas.

PostgreSQL, API y Mailpit no publican puertos en la configuración normal. El override `deploy/compose.test.yaml` publica diagnósticos exclusivamente en loopback. Datos, respaldos y contraseñas cifradas utilizan volúmenes nombrados separados. **No se recrea Visitors-local.** `docker compose stop` conserva los datos; `down -v` destruye volúmenes y solo corresponde a laboratorios desechables.

## Comprobaciones

```sh
pnpm install --frozen-lockfile       # pnpm 12.30.1; Node.js 22
pnpm test                           # Go sin integración y cliente
pnpm typecheck:client
pnpm --dir client run lint
pnpm build
sh deploy/scripts/smoke.sh       # laboratorio HTTPS y persistencia
pnpm exec playwright install chromium
pnpm exec playwright test            # recorrido sobre Compose
```

CI ejecuta PostgreSQL/Mailpit independientes, Go con `-race`, sqlc, govulncheck, tipos, lint, pruebas y build. Containers comprueba persistencia, respaldo/restauración aislada, timers adelantados, navegador HTTPS y carga pequeña; publica las imágenes verificadas como artefacto `logmaster-images` durante siete días.

Para desarrollar la interfaz, ejecuta `pnpm --dir client dev` y abre `https://127.0.0.1:5173`. El BFF espera la API Go en `http://127.0.0.1:3000`. Para otro origen, configura `APP_URL` y ajusta los orígenes permitidos en Go. El comando `pnpm --dir client run build` genera `client/dist/` y `client/server.js`. En producción, Nginx termina TLS y reenvía al puerto 3000 del contenedor frontend.

El workflow manual **Full laboratory load** genera 100.000 visitantes y 1.000.000 de visitas ficticios, abre 50 sesiones, calienta dos minutos y mide quince. Requiere un runner propio con etiquetas `self-hosted, linux, x64, logmaster-load`, al menos 4 vCPU, 16 GiB de RAM y 512 GiB libres tanto en el workspace como en Docker. Publica hardware, recursos, latencias y respaldo/restauración. Un objetivo incumplido hace fallar el job. Los resultados completos publicados corresponden a commits anteriores; la carga extendida actual debe ejecutarse en ese runner antes de aceptar la etapa.

La [guía de validación Linux](docs/LINUX_VALIDATION.md) define el orden de los workflows, requisitos del runner, prueba de flujo de 2 GiB, repetición local y evidencia necesaria para aceptar la versión.

## Contratos y mantenimiento

Se conservan los contratos y formatos criptográficos históricos. La búsqueda general exige tres caracteres y usa trigramas HMAC con verificación de candidatos descifrados. El calendario incluye conteos diarios y detalle paginado. PDF admite hasta 2.000 visitas y Excel hasta 20.000; se comprueba el límite antes de recopilar y nunca se truncan resultados.

Fotografías y SSE requieren sesión. La API exige roles y contraseña adicional en cada edición; cancelar con visita abierta devuelve `409 OPEN_VISIT_EXISTS`. Cambiar/restablecer contraseña revoca acceso y refresh persistentemente.

`ops preflight|adopt|migrate|bootstrap-root|restore` simula por defecto. Para modificar exige `--apply --confirm-target host:puerto/base` y la aplicación detenida. La restauración valida una copia desechable y confirma datos, revocación y auditoría en una transacción. La restauración HTTP sigue limitada al ensayo.

Consulta [operación y recuperación](docs/OPERATIONS.md), [arquitectura](docs/ARCHITECTURE.md), [API](docs/API.md), [seguridad](docs/SECURITY.md) y el [registro histórico](docs/BACKEND_GO_MIGRATION.md).

Los resultados por etapa, hardware y mediciones están en [validación operativa](docs/OPERATIONAL_VALIDATION.md).

El backend Node se conserva en la referencia Git `backup/node-before-retirement-2026-10-10`. Sus fixtures de contratos, cifrado y esquema se comprueban en Go; no quedan tareas activas que dependan de ese backend. Los archivos privados anteriores permanecen fuera de Git y de las imágenes.

La instalación empresarial requiere servidor, hostname, certificado confiable, responsables, SMTP y aceptación de operadores. Al adoptar datos se conservan sus claves originales. Los respaldos pueden contener información cancelada y requieren revisión antes de restaurarse.
