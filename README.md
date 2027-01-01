# hometools-cocina

**Cocina**, app de HomeTools en [VitaTools](https://github.com/Leined18/VitaTools).

- **Hoy**: la cocina y el desayuno, la comida y la cena de hoy, al azar. «Otra» propone la siguiente sin repetir.
- **El menú** ([ADR-0002](docs/adr/0002-menu-de-la-semana.md)): esta semana, la siguiente y el mes, con lo que falta para
  cocinarlo y un toque para apuntarlo en la compra.
- **¿Con cuánta energía llegas hoy?** ([ADR-0003](docs/adr/0003-energia-de-hoy.md)): solo cambia el menú de hoy.
- **Recetas**: 45 incluidas y las tuyas, que solo ves tú. Se guardan con el corazón y se adaptan al número de personas.
- **Cocinar**: ingredientes y pasos para ir tachando. Se recuerda en el dispositivo por si se bloquea el móvil.
- **Con Almacén** ([ADR-0001](docs/adr/0001-conexion-con-almacen.md)): dice qué hay de cada ingrediente, apunta en la lista
  de la compra lo que falta y, al terminar, resta lo gastado. Sin Almacén, todo lo demás funciona igual.

Funciona de dos formas con la misma imagen:

- **Dentro del portal**, detrás del gateway: `http://localhost:8080/apps/cocina/`.
- **Sola**, como aplicación independiente: `http://localhost:8094/`.

## Qué es de este módulo y qué es común

| Quieres cambiar | Dónde |
|---|---|
| Nombre, descripción, icono, quién lee y quién edita | `src/main/resources/module.yml` (API) y `ui/src/app/module.ts` (interfaz): los dos a la vez |
| Colores | `ui/src/theme.css` |
| Qué datos guarda | `domain/model/RecipeDetails`, `RecipeJpaEntity` y la migración `V1__create_recipe.sql`; en la interfaz, `recipes.api.ts` y `recipe-form.ts` |
| Recetas incluidas | `src/main/resources/recetario.json`. El id no se cambia nunca: la gente guarda recetas por su id |
| Qué receta toca cada día | `ui/src/app/daily.ts` (el sorteo) y `menu.store.ts` (lo que se guarda) |
| La imagen de la portada | `ui/src/art/kitchen.webp` y el vapor, en `ui/src/app/hero.ts` |
| Cómo se reconoce un ingrediente en Almacén | `ui/src/app/pantry.ts` |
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
| Volver donde estabas al recargar | cuenta su sección al portal con `healthtools:place` | un mensaje por cambio, solo al portal |
| Instalarse como app propia | `ui/public/app.webmanifest` e `icons/` | públicos; sin service worker: necesita conexión |

## API

| Método | Ruta | Quién | Notas |
|---|---|---|---|
| GET | `/api/v1/recipes` | lectores | todas: las incluidas y las propias, por nombre |
| GET | `/api/v1/recipes/{id}` | lectores | devuelve `ETag` |
| POST | `/api/v1/recipes` | editores | 201 + `Location` + `ETag`; hasta 300 por persona |
| PUT | `/api/v1/recipes/{id}` | editores | manda `If-Match` con el ETag: 412 si cambió. Una receta incluida responde 409 |
| DELETE | `/api/v1/recipes/{id}` | editores | 204 |
| PUT, DELETE | `/api/v1/recipes/{id}/saved` | editores | 204; guardarla o dejar de guardarla |
| GET | `/search?q=&limit=&synonyms=` | lectores | buscador universal (ADR-006). La consulta no se guarda |

Lectores y editores se eligen en `module.yml`. Las recetas de otra persona responden 404. Las cantidades son enteros en
unidades, gramos o mililitros, como en Almacén; sin cantidad es «al gusto».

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
