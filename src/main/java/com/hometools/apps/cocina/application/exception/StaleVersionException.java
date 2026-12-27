package com.hometools.apps.cocina.application.exception;

/** Otra persona (u otra pestaña) modificó el recurso desde que se leyó. */
public class StaleVersionException extends RuntimeException {

    public StaleVersionException() {
        this("El elemento ha cambiado desde que lo abriste. Recarga y vuelve a intentarlo");
    }

    public StaleVersionException(String message) {
        super(message);
    }
}
