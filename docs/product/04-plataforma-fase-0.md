# Plataforma: fase 0

Para el responsable de la API y su agente. Es una propuesta del equipo de front: nada de esto está
aprobado hasta que el responsable de la API dé su visto bueno en
[Puntos de visto bueno](#puntos-de-visto-bueno) y quede registrado en
[01-decisiones.md](./01-decisiones.md).

## Punto de partida (2026-12-03)

- `apiRose` solo tiene `GET /health`, usa la librería estándar y no tiene dependencias.
  `internal/platform/` está reservado para configuración, base de datos y middleware (ver
  [03-api.md](../monorepo/03-api.md)).
- No hay base de datos, login, constructoras ni almacenamiento de archivos. Supabase (DEC-007) todavía
  no está en el repo.
- En `webRose`, cada feature lee datos de demostración con `fromFixture`
  (`webRose/src/shared/lib/mock-api.ts`) desde `src/features/<feature>/api/`. Ese archivo es el único
  que cambia por feature cuando exista su endpoint.
- Las obras viven en el SQLite local de webRose ([DEC-030](./01-decisiones.md)): el selector de la
  barra las lista, da de alta y renombra, y `getActiveProject`
  (`webRose/src/features/projects/api/projects-api.ts`) devuelve la que se eligió (cookie
  `duspine-obra`) o la primera. Campo y Evidencia leen esa obra. Campo, sin registros guardados
  todavía, se muestra vacío; Evidencia guarda sus incidencias en el mismo SQLite (DEC-031), con sus
  fotos dentro de la base, y las sirve en `/evidencia/foto/<id>`.
- En `mobileRose`, las pantallas leen `src/shared/fixtures/demo-data.ts` directamente; todavía no hay
  capa `api/`.
- Los tipos del front están pensados para las pantallas: dinero como texto, fechas relativas
  ("Hace 42 min"), estados en español. La API entrega datos reales (centavos, fechas RFC 3339,
  códigos) y el front los formatea.

## Arquitectura propuesta (P-01)

```text
Web / Móvil  ──(token de sesión)──>  API en Go (apiRose)  ──>  Supabase: Postgres + Storage
     └──── inicio de sesión ────>  Supabase Auth
```

- **Supabase** aporta Postgres, el login (Supabase Auth, con correo y contraseña por invitación) y el
  almacenamiento de archivos en buckets privados.
- **La API en Go** tiene todas las reglas: identidad, permisos, aislamiento entre constructoras y
  validaciones. Después también la IA, las importaciones, las notificaciones y los cálculos.
- **Web y móvil** usan Supabase solo para iniciar sesión. Con esa sesión llaman a la API
  (`Authorization: Bearer <token de Supabase>`). Nunca leen tablas de Supabase directamente.
- **Archivos:** la API revisa permisos y entrega una URL firmada; el cliente sube o descarga directo de
  Storage, sin pasar el archivo por Go.
- La API valida el token de Supabase y toma su `sub` como el id de la persona.

Por qué: la API vive en `apiRose` (DEC-014). Con un solo camino para los datos es más fácil revisar y
probar, y las reglas de aislamiento quedan en un solo lugar.

| Alternativa descartada                                                             | Por qué no                                                                   |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Mixta: web y móvil leen de Supabase con políticas por fila; Go solo para lo pesado | Dos caminos para los datos; cada función obliga a decidir por dónde va       |
| Solo Supabase: funciones en la base y Edge Functions                               | `apiRose` queda sin uso y la lógica se reparte entre SQL y funciones sueltas |

Seguridad de la base (propuesta): Supabase expone por defecto las tablas del esquema `public` en su
API de datos. Para que nadie lea tablas con la llave pública de la app:

- Las tablas de Duspine viven en un esquema propio que no se expone (por ejemplo, `app`).
- Además, RLS activado en todas las tablas, sin políticas para `anon` ni `authenticated`.
- La API se conecta con credenciales de servidor que solo viven en variables de entorno.
  `.env.example` documenta los nombres, nunca los valores.

## Esquema v0 (P-02)

Convenciones:

- IDs `uuid`. Los clientes pueden generarlos (trabajo sin señal); la API acepta el id recibido y un
  reintento con el mismo id no duplica.
- Fechas `timestamptz` en UTC.
- Dinero en centavos (`bigint`) más moneda (`MXN`); nunca `float` ni texto.
- Cantidades en `numeric`, siempre con su unidad.
- Estados y roles como códigos en inglés (`resident`, `active`); las etiquetas en español viven solo en
  la interfaz.
- Toda tabla con datos de una constructora lleva `organization_id`.
- Migraciones versionadas en `supabase/migrations/`; nunca cambios a mano en la base.
- Los nombres siguen el glosario de [02-dominio.md](./02-dominio.md).

| Tabla                  | Para qué                                                       | Columnas clave                                                                                                                                               |
| ---------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `organizations`        | Constructoras                                                  | `id`, `name`, `created_at`                                                                                                                                   |
| `profiles`             | Identidad única de una persona; su `id` es el de Supabase Auth | `id`, `full_name`, `email`, `phone`, `created_at`, `deleted_at`                                                                                              |
| `organization_members` | Rol de una persona en una constructora                         | `organization_id`, `profile_id`, `role` (`owner`, `admin`, `member`), `starts_on`, `ends_on`                                                                 |
| `projects`             | Obras                                                          | `id`, `organization_id`, `name`, `location`, `status`, `starts_on`, `ends_on`                                                                                |
| `project_members`      | Rol de una persona en una obra, con vigencia                   | `project_id`, `profile_id`, `role` (`superintendent`, `resident`, `foreman`, `warehouse`, `purchasing`, `cost_control`), `specialty`, `starts_on`, `ends_on` |
| `crews`                | Cuadrillas de una obra                                         | `id`, `project_id`, `name`, `foreman_profile_id`                                                                                                             |
| `workers`              | Obreros sin cuenta                                             | `id`, `organization_id`, `full_name`, `trade`, `crew_id`, `phone` (opcional)                                                                                 |
| `audit_events`         | Registro de auditoría; solo se agregan filas                   | `id`, `organization_id`, `actor_profile_id`, `action`, `entity`, `entity_id`, `occurred_at`, `data`                                                          |

Reglas:

- Una persona ve una obra si es `owner` o `admin` vigente de su constructora, o miembro vigente de la
  obra.
- Vigente significa que hoy está entre `starts_on` y `ends_on`, o que no tiene `ends_on`.
- Borrar una cuenta (DEC-012) borra los datos de contacto de `profiles` y conserva el nombre en los
  registros que firmó (pendiente de Q-08).
- `audit_events` no permite `UPDATE` ni `DELETE`, y eso lo garantiza la base, no solo la API.
- Compras y costos pueden necesitar alcance de constructora en lugar de obra; lo decide el responsable
  de la API.

## Convenciones de la API (P-03)

- Prefijo `/v1`. JSON en `camelCase`, igual que los tipos del front.
- Rutas de obra anidadas (`/v1/projects/{projectId}/...`); la API verifica la membresía en cada una.
- Errores con forma estable: `{ "error": { "code": "not_found", "message": "..." } }`.
- Sin token: 401. Recurso de otra constructora o sin permiso de lectura: 404. Sin permiso de
  escritura sobre algo que sí puede ver: 403.
- Listas con paginación por cursor.
- Escrituras idempotentes: el cliente manda el `id`; repetir la misma creación devuelve el registro
  existente.

| Endpoint                                             | Devuelve                                           | PR  |
| ---------------------------------------------------- | -------------------------------------------------- | --- |
| `GET /health`                                        | Ya existe                                          | —   |
| `GET /v1/me`                                         | La persona, sus constructoras y sus roles vigentes | 1   |
| `GET /v1/projects`                                   | Las obras que la persona puede ver                 | 1   |
| `GET /v1/projects/{projectId}`                       | Una obra                                           | 1   |
| Invitaciones, miembros de obra, cuadrillas y obreros | Alta, cambio de rol y fin de vigencia              | 3   |

## Plan de PRs (P-04)

### PR 1: base y API conectadas

- `supabase/` con la configuración local, la migración del esquema v0 y datos de prueba: dos
  constructoras ficticias, cada una con sus obras y usuarios.
- `apiRose`: `internal/platform` (configuración, conexión a la base y verificación del login), los
  dominios necesarios en `internal/<dominio>` y los tres endpoints.
- `webRose`: pantalla de login; `projects-api.ts` deja `fromFixture` y llama a la API; el selector de
  obra cambia de obra de verdad.
- Pruebas de Go contra la base local; el CI levanta una base para correrlas.
- Documentación: [03-api.md](../monorepo/03-api.md) y cómo levantar Supabase en local.

Cómo se prueba:

- La persona de la constructora A ve solo las obras de A; la de B, solo las de B.
- Sin sesión la API responde 401; con sesión, una obra de otra constructora responde 404.
- Con la llave pública de la app no se puede leer ninguna tabla desde la API de datos de Supabase.
- `pnpm verify` y el CI pasan.

### PR 2: login en el móvil

- La app inicia sesión con Supabase, guarda la sesión de forma segura en el dispositivo y llama a la
  misma API.
- Se crea la capa `src/features/<feature>/api/` en `mobileRose` para las obras, igual que en web.

Cómo se prueba: desde Expo Go, las mismas pruebas de aislamiento del PR 1.

### PR 3: invitaciones y roles

- El administrador invita por correo, asigna rol por obra con vigencia y registra cuadrillas y obreros
  sin cuenta.
- Cada cambio de permisos queda en `audit_events`.

Cómo se prueba: una persona invitada entra y ve solo su obra; cuando pasa su `ends_on` deja de verla;
los cambios aparecen en la auditoría.

## Dependencias (P-05)

| Dónde               | Dependencia                                                                                 | Para qué                                                   |
| ------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Raíz (desarrollo)   | `supabase`                                                                                  | Herramienta de comandos: base local en Docker, migraciones |
| `webRose`           | `@supabase/supabase-js`, `@supabase/ssr`                                                    | Login y sesión en Next                                     |
| `mobileRose` (PR 2) | `@supabase/supabase-js`, `expo-secure-store`                                                | Login y sesión guardada en el dispositivo                  |
| `apiRose`           | `github.com/jackc/pgx/v5`                                                                   | Conexión a Postgres                                        |
| `apiRose`           | `github.com/golang-jwt/jwt/v5`, más un lector de llaves públicas si se usa firma asimétrica | Verificar el token de sesión                               |

## Lo que exige el repo

Resumen de `AGENTS.md` y de [09-modularization.md](../monorepo/09-modularization.md) aplicado a esta
fase:

- Agregar dependencias o cambiar el esquema o la API pública requiere preguntar antes. Esta página es
  esa pregunta; la respuesta va en los puntos de visto bueno.
- Go: `cmd/<binary>` más `internal/<dominio>` más `internal/platform`; `platform` no importa dominios;
  complejidad ciclomática máxima de 10.
- Puertos: nunca fijos. Supabase en local usa sus propios puertos (configurables en
  `supabase/config.toml`); hay que integrarlos con `pnpm dev:start` y `.dev/services.json`, o
  documentar por qué no.
- `supabase/` es una carpeta nueva en la raíz: hay que registrarla en
  [01-structure.md](../monorepo/01-structure.md).
- Nunca subir `.env`; solo `.env.example`.
- Ramas desde `dev`, PR a `dev` con squash, aprobación de alguien que no sea el autor y `pnpm verify`
  antes de abrir.

## Fuera de la fase 0

Tiempo real, notificaciones push, IA, carga de archivos y sincronización sin señal llegan en la fase 1.
La fase 0 ya deja lo que esas piezas necesitan: IDs generados por el cliente, escrituras idempotentes y
`audit_events`.

## Puntos de visto bueno

| ID   | Propuesta                                                                    | Recomendación                          | Estado    |
| ---- | ---------------------------------------------------------------------------- | -------------------------------------- | --------- |
| P-01 | Arquitectura: todo pasa por la API en Go; Supabase da base, login y archivos | Aprobar                                | Pendiente |
| P-02 | Esquema v0, convenciones de datos e identificadores del glosario             | Aprobar; ajustar nombres si hace falta | Pendiente |
| P-03 | Convenciones de la API y endpoints de la fase 0                              | Aprobar                                | Pendiente |
| P-04 | Plan de tres PR con sus pruebas de aceptación                                | Aprobar                                | Pendiente |
| P-05 | Dependencias                                                                 | Aprobar                                | Pendiente |

Al revisar cada punto, cambia "Pendiente" por "Aprobada" o "Cambiada", con una línea de razón, y
registra la decisión en [01-decisiones.md](./01-decisiones.md).
