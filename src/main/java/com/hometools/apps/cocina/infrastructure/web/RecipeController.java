package com.hometools.apps.cocina.infrastructure.web;

import com.hometools.apps.cocina.application.service.RecipeService;
import com.hometools.apps.cocina.domain.model.Recipe;
import com.hometools.apps.cocina.domain.model.RecipeId;
import com.hometools.apps.cocina.infrastructure.web.dto.RecipeRequest;
import com.hometools.apps.cocina.infrastructure.web.dto.RecipeResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Adaptador de entrada REST del recetario. Quién puede leer y editar se decide en module.yml. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Recetas")
@SecurityRequirement(name = "bearer")
class RecipeController {

    private final RecipeService service;

    RecipeController(RecipeService service) {
        this.service = service;
    }

    @GetMapping("/recipes")
    @Operation(summary = "Todas las recetas", description = "Las incluidas y las tuyas, por nombre")
    List<RecipeResponse> list(@AuthenticationPrincipal Jwt jwt) {
        Set<RecipeId> saved = service.saved(jwt.getSubject());
        return service.list(jwt.getSubject()).stream()
                .map(recipe -> RecipeResponse.from(recipe, saved.contains(recipe.id())))
                .toList();
    }

    @GetMapping("/recipes/{id}")
    @Operation(summary = "Obtener una receta", description = "Devuelve su versión en la cabecera ETag")
    ResponseEntity<RecipeResponse> get(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        return withETag(ResponseEntity.ok(), service.get(RecipeId.of(id), jwt.getSubject()), jwt);
    }

    @PostMapping("/recipes")
    @Operation(summary = "Crear una receta")
    ResponseEntity<RecipeResponse> create(@Valid @RequestBody RecipeRequest request, @AuthenticationPrincipal Jwt jwt) {
        Recipe created = service.create(request.toDetails(), jwt.getSubject());
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .build(created.id().value());
        return withETag(ResponseEntity.created(location), created, jwt);
    }

    @PutMapping("/recipes/{id}")
    @Operation(
            summary = "Modificar una receta",
            description =
                    "Envía en If-Match el ETag que leíste para no pisar cambios de otra persona (412 si ha cambiado)")
    ResponseEntity<RecipeResponse> update(
            @PathVariable String id,
            @Valid @RequestBody RecipeRequest request,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @AuthenticationPrincipal Jwt jwt) {
        Recipe updated =
                service.update(RecipeId.of(id), request.toDetails(), ETags.parseVersion(ifMatch), jwt.getSubject());
        return withETag(ResponseEntity.ok(), updated, jwt);
    }

    @DeleteMapping("/recipes/{id}")
    @Operation(summary = "Borrar una receta")
    ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(RecipeId.of(id), jwt.getSubject());
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/recipes/{id}/saved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Guardar una receta", description = "Para tenerla a mano. Repetirlo no cambia nada")
    void save(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        service.save(RecipeId.of(id), jwt.getSubject());
    }

    @DeleteMapping("/recipes/{id}/saved")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Dejar de guardar una receta")
    void unsave(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        service.unsave(RecipeId.of(id), jwt.getSubject());
    }

    private ResponseEntity<RecipeResponse> withETag(ResponseEntity.BodyBuilder builder, Recipe recipe, Jwt jwt) {
        boolean saved = service.saved(jwt.getSubject()).contains(recipe.id());
        return builder.eTag(ETags.of(recipe.version())).body(RecipeResponse.from(recipe, saved));
    }
}
