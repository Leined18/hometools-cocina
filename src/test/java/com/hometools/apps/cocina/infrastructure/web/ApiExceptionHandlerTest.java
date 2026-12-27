package com.hometools.apps.cocina.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.micrometer.tracing.Tracer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.http.ProblemDetail;
import org.springframework.security.access.AccessDeniedException;

class ApiExceptionHandlerTest {

    private final ApiExceptionHandler handler =
            new ApiExceptionHandler(new StaticListableBeanFactory().getBeanProvider(Tracer.class));

    @Test
    void hidesInternalDetailsOfUnexpectedErrors() throws Exception {
        ProblemDetail problem = handler.unexpected(new IllegalStateException("SELECT * FROM item ... clave=123"));

        assertThat(problem.getStatus()).isEqualTo(500);
        assertThat(problem.getType()).hasToString("https://hometools.org/problems/internal");
        assertThat(problem.getDetail()).doesNotContain("SELECT").doesNotContain("clave");
    }

    @Test
    void leavesSecurityErrorsToSpringSecurity() {
        AccessDeniedException denied = new AccessDeniedException("no");

        assertThatThrownBy(() -> handler.unexpected(denied)).isSameAs(denied);
    }
}
