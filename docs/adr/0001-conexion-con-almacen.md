# ADR-0001 (cocina): conexión con Almacén

- Estado: aceptado
- Fecha: 2026-12-27

## Contexto

Daniel pidió que Cocina enseñe qué ingredientes hay en Almacén y que, al hacer una receta, lo gastado se reste allí.

## Decisiones

1. **La interfaz llama a la API de Almacén** (`../almacen/api/v1`) con la sesión de la persona, por el mismo gateway. No
   hay llamadas entre servidores ni una cuenta especial: cada uno llega solo a sus espacios, con los permisos que ya
   aplica Almacén, y Cocina funciona igual si Almacén no está. Almacén no cambia.
2. **Los ingredientes se reconocen por el nombre** (`ui/src/app/pantry.ts`): sin tildes ni plurales, y sin contar marcas
   ni envases («Lata de atún» es atún). Si el nombre es de otro producto («Pan rallado», «Salsa de tomate»), no vale.
3. **Nada se resta sin confirmarlo.** Al terminar se propone lo gastado y la persona lo corrige. Si Almacén lo mide de
   otra forma (gramos y la receta pide unidades), empieza en 0. Nunca se resta más de lo que hay.
4. **Las recetas incluidas van en un fichero de la aplicación**, no en la base de datos: se corrigen con una versión nueva
   y nadie las puede cambiar. Cada persona puede hacer su propia versión.

## Consecuencias

- Un nombre poco corriente en Almacén no se reconoce: ese ingrediente sale como «No hay» y no se resta.
- Si falla parte de la resta, lo hecho queda hecho y solo se reintenta lo que falló.
- La receta que se está cocinando se recuerda en el dispositivo, no en la cuenta.
