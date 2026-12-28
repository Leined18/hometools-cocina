# ADR-0002 (cocina): menú de la semana, la siguiente y el mes

- Estado: aceptado
- Fecha: 2026-12-28

## Contexto

Daniel pidió ver el menú al azar de cada día de la semana, con una previsualización de la siguiente y del mes, para saber
si tiene los ingredientes e ir añadiendo a la lista lo que falte.

## Decisiones

1. **El sorteo se calcula, no se guarda en el servidor.** Sale igual en todos los dispositivos porque depende solo de la
   semana y de las recetas. Dentro de una semana no se repite ninguna mientras haya siete.
2. **Esta semana y la siguiente se fijan en el dispositivo.** Si no, una receta nueva cambiaría un menú para el que quizá
   ya se ha comprado. El resto del mes es una previsualización y puede variar.
3. **La compra se cuenta desde hoy hasta el último día que se mira**, gastando en orden lo que hay en casa. Así
   «La siguiente» incluye lo que falta esta semana, y apuntar dos veces no pide dos veces lo mismo: si algo ya estaba en
   la lista con menos cantidad, se sube hasta la necesaria.
4. **Se cuentan las raciones de cada receta**, no un número de personas común.

## Consecuencias

- Lo que se cambia con «Otra» se recuerda en ese dispositivo, no en los demás.
- Lo que Almacén mide de otra forma que la receta se da por bueno: no se sabe si alcanza.
