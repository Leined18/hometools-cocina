package com.hometools.apps.cocina.infrastructure.web;

import com.hometools.apps.cocina.application.service.ItemService;
import com.hometools.apps.cocina.domain.model.Item;
import com.hometools.apps.cocina.domain.model.ItemId;
import com.hometools.apps.cocina.domain.model.ItemSearch;
import com.hometools.apps.cocina.infrastructure.web.dto.ItemRequest;
import com.hometools.apps.cocina.infrastructure.web.dto.ItemResponse;
import com.hometools.apps.cocina.infrastructure.web.dto.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

/** Adaptador de entrada REST del catálogo. Quién puede leer y editar se decide en module.yml. */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Elementos")
@SecurityRequirement(name = "bearer")
class ItemController {

    private final ItemService service;

    ItemController(ItemService service) {
        this.service = service;
    }

    @GetMapping("/items")
    @Operation(summary = "Buscar elementos", description = "Ordenados por nombre")
    PageResponse<ItemResponse> search(
            @Parameter(description = "Texto en nombre, notas o categoría") @RequestParam(required = false) String q,
            @Parameter(description = "Categoría exacta, sin distinguir mayúsculas") @RequestParam(required = false)
                    String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "" + ItemSearch.DEFAULT_SIZE) int size,
            @AuthenticationPrincipal Jwt jwt) {
        return PageResponse.from(service.search(new ItemSearch(q, category, page, size), jwt.getSubject())
                .map(ItemResponse::from));
    }

    @GetMapping("/items/{id}")
    @Operation(summary = "Obtener un elemento", description = "Devuelve su versión en la cabecera ETag")
    ResponseEntity<ItemResponse> get(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        return withETag(ResponseEntity.ok(), service.get(ItemId.of(id), jwt.getSubject()));
    }

    @PostMapping("/items")
    @Operation(summary = "Crear un elemento")
    ResponseEntity<ItemResponse> create(@Valid @RequestBody ItemRequest request, @AuthenticationPrincipal Jwt jwt) {
        Item created = service.create(request.toData(), jwt.getSubject());
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .build(created.id().value());
        return withETag(ResponseEntity.created(location), created);
    }

    @PutMapping("/items/{id}")
    @Operation(
            summary = "Modificar un elemento",
            description =
                    "Envía en If-Match el ETag que leíste para no pisar cambios de otra persona (412 si ha cambiado)")
    ResponseEntity<ItemResponse> update(
            @PathVariable String id,
            @Valid @RequestBody ItemRequest request,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @AuthenticationPrincipal Jwt jwt) {
        Item updated = service.update(ItemId.of(id), request.toData(), ETags.parseVersion(ifMatch), jwt.getSubject());
        return withETag(ResponseEntity.ok(), updated);
    }

    @DeleteMapping("/items/{id}")
    @Operation(summary = "Borrar un elemento")
    ResponseEntity<Void> delete(@PathVariable String id, @AuthenticationPrincipal Jwt jwt) {
        service.delete(ItemId.of(id), jwt.getSubject());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/categories")
    @Operation(summary = "Categorías usadas en el catálogo")
    List<String> categories(@AuthenticationPrincipal Jwt jwt) {
        return service.categories(jwt.getSubject());
    }

    private static ResponseEntity<ItemResponse> withETag(ResponseEntity.BodyBuilder builder, Item item) {
        return builder.eTag(ETags.of(item.version())).body(ItemResponse.from(item));
    }
}
