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

# 3) Imagen final: solo JRE, usuario sin privilegios
FROM ${REGISTRY}/eclipse-temurin:21-jre-alpine
# Parches de seguridad de Alpine publicados después de la imagen base (los detecta Grype en la CI).
RUN apk upgrade --no-cache && addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY --from=build /src/target/hometools-cocina-*.jar app.jar
USER app
# 8094: interfaz y API. 9094: Actuator (salud y métricas), solo para la red interna; no lo publiques.
EXPOSE 8094 9094
# Logs en JSON (formato ECS), una línea por evento, con traceId y spanId para cruzarlos con las trazas.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75.0" \
    LOGGING_STRUCTURED_FORMAT_CONSOLE=ecs
HEALTHCHECK --interval=20s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -q --spider http://localhost:9094/actuator/health/liveness || exit 1
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
