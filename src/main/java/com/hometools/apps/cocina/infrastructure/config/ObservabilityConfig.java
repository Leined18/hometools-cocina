package com.hometools.apps.cocina.infrastructure.config;

import io.micrometer.observation.ObservationPredicate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.observation.ServerRequestObservationContext;

/** Qué se observa: las peticiones de usuarios, no las comprobaciones de salud ni la lectura de métricas. */
@Configuration
class ObservabilityConfig {

    /** Sin esto, Docker y Prometheus generarían una traza cada pocos segundos y taparían las reales. */
    @Bean
    ObservationPredicate skipActuatorRequests() {
        return (name, context) -> !(context instanceof ServerRequestObservationContext request
                && isActuator(request.getCarrier().getRequestURI()));
    }

    static boolean isActuator(String path) {
        return path != null && (path.equals("/actuator") || path.startsWith("/actuator/"));
    }
}
