package com.hometools.apps.cocina.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;

/**
 * La interfaz se sirve comprimida y con la caché adecuada. Con un servidor de verdad, porque la compresión la hace
 * Tomcat y las cabeceras de caché compiten con las de Spring Security.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "management.server.port=0")
@ActiveProfiles("h2")
class StaticFilesTest {

    @LocalServerPort
    private int port;

    @Test
    void hashedFilesAreCompressedAndKeptForever() throws Exception {
        HttpResponse<Void> response = fetch("/main-TEST0001.js");

        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Cache-Control")).hasValue("max-age=31536000, public, immutable");
        assertThat(response.headers().firstValue("Content-Encoding")).hasValue("gzip");
    }

    @Test
    void theIndexIsSentOnEveryVisitEvenIfTheBrowserHasAnOldCopy() throws Exception {
        for (String path : new String[] {"/", "/index.html"}) {
            HttpResponse<Void> response = fetch(path, "If-Modified-Since", "Fri, 01 Jan 2100 00:00:00 GMT");

            assertThat(response.statusCode()).isEqualTo(200);
            assertThat(response.headers().firstValue("Cache-Control")).hasValue("no-cache");
            assertThat(response.headers().firstValue("Last-Modified")).isEmpty();
        }
    }

    @Test
    void theApiIsNeverStored() throws Exception {
        assertThat(fetch("/api/v1/items").headers().firstValue("Cache-Control").orElseThrow())
                .contains("no-store");
    }

    private HttpResponse<Void> fetch(String path, String... headers) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .header("Accept-Encoding", "gzip");
            if (headers.length > 0) {
                request.headers(headers);
            }
            return client.send(request.build(), HttpResponse.BodyHandlers.discarding());
        }
    }
}
