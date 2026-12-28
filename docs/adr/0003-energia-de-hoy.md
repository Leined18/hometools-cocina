# ADR-0003 (cocina): ¿con cuánta energía llegas hoy?

- Estado: aceptado
- Fecha: 2026-12-28

## Contexto

Daniel aceptó del buzón de ideas que el menú pregunte con cuánta energía se llega y proponga platos acordes.

## Decisiones

1. **Es una sola pregunta, antes del menú de hoy, y se puede saltar.** La respuesta vale para hoy y vive en el
   dispositivo: no se manda al servidor ni se guarda un historial de cómo estuvo cada persona.
2. **Solo cambia el menú de hoy.** El resto de la semana, y la compra que ya se contó, se quedan como estaban. Al cambiar
   de respuesta se vuelve al plato que tocaba si encaja.
3. **El esfuerzo se deduce de la receta** (minutos, pasos e ingredientes, en `ui/src/app/energy.ts`), así que también vale
   para las recetas propias y no pide un campo más.
4. **Se añaden ocho recetas fáciles** al recetario, para que haya variedad en los días sin fuerzas.

## Consecuencias

- Si ninguna receta encaja, se enseña la que tocaba.
