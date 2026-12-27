# hometools-cocina

**Cocina**, app de HomeTools en [VitaTools](https://github.com/Leined18/VitaTools).

Funciona de dos formas con la misma imagen:

- **Dentro del portal**, detrás del gateway: `http://localhost:8080/apps/cocina/`.
- **Sola**, como aplicación independiente: `http://localhost:8094/`.

## Qué es de este módulo y qué es común

| Quieres cambiar | Dónde |
|---|---|
| Nombre, descripción, icono, quién lee y quién edita, catálogo común o personal | `src/main/resources/module.yml` (API) y `ui/src/app/module.ts` (interfaz): los dos a la vez |
| Colores | `ui/src/theme.css` |
| Qué datos guarda | `domain/model/ItemDetails`, `ItemJpaEntity` y la migración `V1__create_item.sql`; en la interfaz, `items.api.ts`, `item-form.ts` y `catalog.html` |
| Lo demás (sesión, permisos, errores, caché, métricas, imagen, CI) | es igual en todos los módulos: mejor no tocarlo |

Una migración que ya se ha ejecutado en un servidor con datos no se edita: se añade `V2__...sql`.

## Contrato de app enchufable (ADR-001 de VitaTools)

| Qué | Dónde | Acceso |
|---|---|---|
| Interfaz web | `/` | pública (el login lo hace la propia interfaz) |
| Manifiesto para el portal | `GET /manifest` | público |
| API REST | `/api/v1/...` | token de Auth0 |
| OpenAPI | `/v3/api-docs`, `/swagger-ui.html` | público |
| Salud y métricas | `:9094/actuator/health` (`/liveness`, `/readiness`), `:9094/actuator/prometheus` | puerto de gestión, solo red interna |
| Base de datos propia | PostgreSQL, migraciones Flyway | solo la app |
| Sesión dentro del portal | pide el token al portal por `postMessage` (ADR-004 de VitaTools) | sin login propio ni ventanas emergentes |

## API

| Método | Ruta | Quién | Notas |
|---|---|---|---|
| GET | `/api/v1/items?q=&category=&page=&size=` | lectores | `size` de 1 a 100, por nombre; `q` sin distinguir tildes |
| GET | `/api/v1/items/{id}` | lectores | devuelve `ETag` |
| POST | `/api/v1/items` | editores | 201 + `Location` + `ETag` |
| PUT | `/api/v1/items/{id}` | editores | manda `If-Match` con el ETag: si otra persona guardó antes, 412 |
| DELETE | `/api/v1/items/{id}` | editores | 204 |
| GET | `/api/v1/categories` | lectores | categorías en uso |
| GET | `/search?q=&limit=&synonyms=` | lectores | buscador universal (ADR-006). La consulta no se guarda |

Lectores y editores se eligen en `module.yml`. Con `catalog.shared: false`, cada persona solo alcanza lo que ha
creado y lo ajeno responde 404.

Los errores siguen [RFC 9457 (Problem Details)](https://www.rfc-editor.org/rfc/rfc9457) con `type`
`https://hometools.org/problems/<motivo>`, el `traceId` de la petición y, en validaciones, un mapa `errors`
campo → mensaje. Un fallo no previsto responde 500 `internal` sin detalles internos; la causa queda en el log
con el mismo `traceId`, y la interfaz muestra sus 8 primeros caracteres como referencia.

Los roles salen del claim `permissions` del token de Auth0. La API de Auth0 es común a VitaTools (ADR-008), así que
cualquier cuenta tiene un token válido: lo que abre la puerta es el rol. Se valida emisor, audiencia
(`https://health-tools-api`) y firma RS256.

## Arrancarla sola con Docker

```bash
cp .env.example .env        # pon una contraseña
docker compose up --build
```

Abre <http://localhost:8094/>. La base de datos no publica puerto: solo la app llega a ella.

## Desarrollo

Requisitos: Java 21, Node 22 y PostgreSQL (o Docker).

```bash
# Base de datos local en el puerto 5434
docker run -d --name cocina-db -p 5434:5432 -e POSTGRES_DB=cocina \
  -e POSTGRES_USER=cocina -e POSTGRES_PASSWORD=dev postgres:16-alpine

# API en http://localhost:8094
DATABASE_PASSWORD=dev ./mvnw spring-boot:run

# Interfaz con recarga en caliente en http://localhost:4200 (redirige /api a 8094)
cd ui && npm ci && npm start
```

Pruebas:

```bash
./mvnw verify          # formato (Spotless), unitarias, API con seguridad (H2) y PostgreSQL real (Testcontainers)
./mvnw spotless:apply  # corrige el formato Java
cd ui && npm test      # interfaz (Vitest)
npm run format         # corrige el formato de la interfaz (Prettier)
```

## Operación

| Qué | Dónde |
|---|---|
| Salud | `http://<app>:9094/actuator/health/liveness` y `/readiness` (la usa el `HEALTHCHECK` de la imagen) |
| Métricas | `http://<app>:9094/actuator/prometheus`, con la etiqueta `application` e histograma de tiempos |
| Logs | salida estándar; en la imagen, JSON (ECS) con `traceId` y `spanId`. Sin nombres ni contenido: solo identificadores |
| Trazas | OpenTelemetry; se envían si se define `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT` |

El puerto de gestión (`MANAGEMENT_PORT`, 9094) no se publica ni pasa por el gateway. En el puerto público
`/actuator` no existe. El panel de Grafana y la guía de operación están en VitaTools
(`docs/operacion.md`).

## Publicación

La CI publica `ghcr.io/leined18/hometools-cocina` al fusionar en `main` (`sha-<commit>`, `main`) y
al etiquetar `v1.2.3` (`1.2.3`, `1.2`), tras analizar la imagen con Grype. La firma con cosign es opcional:
crea las claves con `cosign generate-key-pair` y guarda `COSIGN_PRIVATE_KEY` y `COSIGN_PASSWORD` en los
secretos del repo (detalles en `docs/operacion.md` de VitaTools).

## Auth0

Usa la misma aplicación SPA que el portal, así que la sesión es la misma. En el panel de Auth0, la
aplicación necesita estas URLs además de las del portal:

- **Allowed Callback URLs** y **Allowed Logout URLs**: `http://localhost:8080/apps/cocina/`, `http://localhost:8094/`
- **Allowed Web Origins**: `http://localhost:8094`

Dentro del portal no hacen falta: la app usa la sesión del portal.

## Configuración

| Variable | Por defecto | Para qué |
|---|---|---|
| `DATABASE_URL` / `DATABASE_USER` / `DATABASE_PASSWORD` | `jdbc:postgresql://localhost:5434/cocina`, `cocina`, vacío | base de datos |
| `AUTH0_ISSUER_URI` | `https://leined-dev.eu.auth0.com/` | emisor de tokens (https obligatorio) |
| `AUTH0_AUDIENCE` | `https://health-tools-api` | audiencia exigida |
| `API_DOCS_ENABLED` | `true` | OpenAPI y Swagger UI; `false` en un servidor público |
| `AUTH0_ROLES_CLAIM` | `permissions` | claim con los roles |
| `AUTH0_JWK_SET_URI` | `<emisor>/.well-known/jwks.json` | otra URL para las claves públicas |
| `HOMETOOLS_CORS_ALLOWED_ORIGINS` | 4200, 8080, 8094 de localhost | orígenes permitidos |
| `MANAGEMENT_PORT` | `9094` | puerto interno de Actuator (salud y métricas) |
| `DATABASE_CONNECTION_TIMEOUT_MS` | `5000` | cuánto espera una conexión a la base de datos antes de fallar |
| `TRACING_SAMPLING_PROBABILITY` | `1.0` | proporción de peticiones con traza |
| `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT` | vacío (no envía) | destino OTLP de las trazas; no la definas vacía |
| `OTLP_METRICS_ENABLED` | `false` | envía también las métricas por OTLP |
| `COCINA_PUBLIC_ROUTE` | `/apps/cocina/` | ruta que anuncia el manifiesto |

## Arquitectura

Hexagonal: el dominio no depende de Spring.

```
domain/          Item, ItemDetails, CatalogRules, búsqueda y el puerto ItemRepository
application/     ItemService (casos de uso), excepciones de aplicación
infrastructure/
  persistence/   JPA y el adaptador del puerto
  web/           ItemController, SearchController, ManifestController, Problem Details, ETags
  config/        seguridad OIDC, CORS, OpenAPI, caché de la interfaz
ui/              Angular 22 sin router, servida por la propia app
```

## Datos y privacidad

- La API exige sesión incluso para leer.
- Se guarda quién creó o modificó cada elemento (el `sub` del token, nunca nombre ni email) y no se expone en la API.
- El registro de auditoría (`audit`) anota la acción, el elemento y el `sub`.
- Cabeceras de seguridad: CSP estricta sin scripts en línea, `X-Frame-Options: SAMEORIGIN`, sin cookies de sesión.
