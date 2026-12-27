package com.hometools.apps.cocina.domain.model;

/** Se lanza cuando un dato rompe una regla del dominio. El mensaje es apto para mostrarse al usuario. */
public class DomainValidationException extends RuntimeException {

    private final String field;

    public DomainValidationException(String field, String message) {
        super(message);
        this.field = field;
    }

    public String field() {
        return field;
    }
}
