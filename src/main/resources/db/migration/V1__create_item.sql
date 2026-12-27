-- Catálogo de elementos.
CREATE TABLE item (
    id           UUID          PRIMARY KEY,
    name         VARCHAR(255)  NOT NULL,
    category     VARCHAR(255),
    notes        VARCHAR(512),
    description  VARCHAR(2048),
    source       VARCHAR(255),
    -- Nombre, categoría y notas en minúsculas y sin tildes, para filtrar.
    search_text  VARCHAR(1100) NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    -- También es el dueño, si el catálogo no es compartido (module.yml).
    created_by   VARCHAR(255)  NOT NULL,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_by   VARCHAR(255)  NOT NULL,
    version      BIGINT        NOT NULL DEFAULT 0
);

CREATE INDEX ix_item_owner ON item (created_by);
