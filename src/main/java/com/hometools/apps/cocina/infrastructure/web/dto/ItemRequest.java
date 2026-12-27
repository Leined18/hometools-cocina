package com.hometools.apps.cocina.infrastructure.web.dto;

import com.hometools.apps.cocina.application.command.ItemData;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Schema(description = "Datos de un elemento para crearlo o modificarlo")
public record ItemRequest(
        @Schema(description = "Nombre del elemento", example = "Taladro") @NotBlank @Size(max = 255)
        String name,

        @Schema(description = "Categoría", example = "Herramientas") @Size(max = 255)
        String category,

        @Schema(description = "Notas breves", example = "Guardado en el garaje") @Size(max = 512)
        String notes,

        @Schema(description = "Descripción libre") @Size(max = 2048)
        String description,

        @Schema(description = "De dónde sale la información. Obligatoria en los módulos de salud") @Size(max = 255)
        String source) {

    public ItemData toData() {
        return new ItemData(name, category, notes, description, source);
    }
}
