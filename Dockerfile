# Imágenes base. En CI se usan los espejos públicos de AWS (Docker Hub responde 401 en los runners de GitHub).
ARG REGISTRY=docker.io/library

# 1) Interfaz Angular
FROM ${REGISTRY}/node:22-alpine AS ui
WORKDIR /ui
COPY ui/package.json ui/package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY ui/ ./
RUN npm run build

# 2) API Spring Boot, con la interfaz dentro como recursos estáticos
FROM ${REGISTRY}/eclipse-temurin:21-jdk-alpine AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline
COPY src src
COPY --from=ui /ui/dist src/main/resources/static
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -DskipTests
# Librerías y código por separado: arranca antes, y al cambiar el código no se vuelven a guardar las librerías.
RUN java -Djarmode=tools -jar target/hometools-cocina-*.jar extract --destination target/app

# 3) Imagen final: solo JRE, usuario sin privilegios
FROM ${REGISTRY}/eclipse-temurin:21-jre-alpine
# Parches de seguridad de Alpine publicados después de la imagen base (los detecta Grype en la CI).
RUN apk upgrade --no-cache && addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build /src/target/app/lib lib
COPY --from=build /src/target/app/*.jar app.jar
# Arranque de ensayo: guarda en app.jsa las clases ya preparadas (CDS) y el arranque real tarda un tercio.
# Tiene que hacerse con este mismo JRE. Si el fichero no sirviera, Java lo ignora y arranca como siempre.
# Aquí no hay base de datos: se apagan las migraciones y las comprobaciones que la necesitan.
RUN SPRING_FLYWAY_ENABLED=false SPRING_JPA_HIBERNATE_DDL_AUTO=none \
    SPRING_JPA_DATABASE_PLATFORM=org.hibernate.dialect.PostgreSQLDialect \
    SPRING_JPA_PROPERTIES_HIBERNATE_BOOT_ALLOW_JDBC_METADATA_ACCESS=false \
    env -u OTEL_EXPORTER_OTLP_TRACES_ENDPOINT \
    java -XX:+UseSerialGC -XX:ArchiveClassesAtExit=app.jsa -Dspring.context.exit=onRefresh -jar app.jar \
      > /tmp/ensayo.log 2>&1 || { cat /tmp/ensayo.log; exit 1; }; rm /tmp/ensayo.log
USER app
# 8094: interfaz y API. 9094: Actuator (salud y métricas), solo para la red interna; no lo publiques.
EXPOSE 8094 9094
# Memoria: pensado para un servidor pequeño con muchos módulos. Compila rápido y sin gastar de más, usa como mucho la
# mitad del límite del contenedor para datos y devuelve al sistema lo que no necesita.
# Logs en JSON (formato ECS), una línea por evento, con traceId y spanId para cruzarlos con las trazas.
ENV JAVA_OPTS="-XX:SharedArchiveFile=app.jsa -XX:TieredStopAtLevel=1 -XX:+UseSerialGC -Xss512k \
-XX:MaxRAMPercentage=50 -XX:MinHeapFreeRatio=10 -XX:MaxHeapFreeRatio=20" \
    LOGGING_STRUCTURED_FORMAT_CONSOLE=ecs
HEALTHCHECK --interval=20s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -q --spider http://localhost:9094/actuator/health/liveness || exit 1
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
