package com.hometools.apps.cocina.infrastructure.config;

import com.hometools.apps.cocina.application.service.ItemService;
import com.hometools.apps.cocina.domain.port.ItemRepository;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Cablea los casos de uso (que no dependen de Spring para instanciarse) y la descripción OpenAPI. */
@Configuration
@EnableConfigurationProperties(ModuleProperties.class)
class ApplicationConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    ItemService itemService(ItemRepository repository, ModuleProperties module, Clock clock) {
        return new ItemService(repository, module.catalog(), clock);
    }

    @Bean
    OpenAPI openApi(ModuleProperties module) {
        return new OpenAPI()
                .info(new Info().title(module.name() + " API").version("v1").description(module.description()))
                .components(new Components()
                        .addSecuritySchemes(
                                "bearer",
                                new SecurityScheme()
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")));
    }
}
