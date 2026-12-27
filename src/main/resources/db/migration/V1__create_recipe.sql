-- Recetas de cada persona. Las del recetario incluido no están aquí: vienen en la aplicación (recetario.json).
CREATE TABLE recipe (
    id           UUID          PRIMARY KEY,
    owner        VARCHAR(255)  NOT NULL,
    name         VARCHAR(120)  NOT NULL,
    meal         VARCHAR(20)   NOT NULL,
    minutes      INTEGER       NOT NULL,
    servings     INTEGER       NOT NULL,
    notes        VARCHAR(500),
    -- Listas en JSON: siempre se leen y se guardan enteras, con su receta.
    ingredients  VARCHAR(20000) NOT NULL,
    steps        VARCHAR(60000) NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    version      BIGINT        NOT NULL DEFAULT 0
);

CREATE INDEX ix_recipe_owner ON recipe (owner);

-- Recetas que cada persona marca para tenerlas a mano. Sin clave ajena: pueden ser del recetario incluido.
CREATE TABLE saved_recipe (
    person     VARCHAR(255) NOT NULL,
    recipe_id  UUID         NOT NULL,
    PRIMARY KEY (person, recipe_id)
);
