package com.hometools.apps.cocina.infrastructure.observability;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/**
 * Actuator vive en un puerto interno: ahí la salud y las métricas Prometheus se leen sin token, y en el puerto
 * público (el que ve el gateway) no existen.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "management.server.port=0")
@ActiveProfiles("h2")
class ManagementPortTest {

    private static final HttpClient HTTP = HttpClient.newHttpClient();

    @Value("${local.server.port}")
    private int publicPort;

    @Value("${local.management.port}")
    private int managementPort;

    @Test
    void exposesHealthAndPrometheusMetricsOnTheManagementPort() throws Exception {
        HttpResponse<String> health = get(managementPort, "/actuator/health/readiness");
        assertThat(health.statusCode()).isEqualTo(200);
        assertThat(health.body()).contains("\"UP\"");

        // Una petición antes, para que existan métricas HTTP con su etiqueta de aplicación.
        get(publicPort, "/manifest");
        HttpResponse<String> metrics = get(managementPort, "/actuator/prometheus");
        assertThat(metrics.statusCode()).isEqualTo(200);
        assertThat(metrics.body())
                .contains("http_server_requests_seconds_count")
                .contains("http_server_requests_seconds_bucket")
                .contains("application=\"hometools-cocina\"");
    }

    @Test
    void keepsActuatorOffThePublicPort() throws Exception {
        assertThat(get(publicPort, "/actuator/prometheus").statusCode()).isIn(401, 403, 404);
        assertThat(get(publicPort, "/actuator/health").statusCode()).isIn(401, 403, 404);
    }

    private static HttpResponse<String> get(int port, String path) throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .GET()
                .build();
        return HTTP.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
