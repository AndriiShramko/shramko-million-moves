---
title: Cada jugador llega con su propio desarrollador
description: En Million Moves, la IA con la que juegas también puede reparar y cambiar el juego. Cómo un deseo se vuelve código, qué hace tu agente solo y qué revisamos.
published: 2026-12-29
updated: 2026-12-29
picture: clay-street
alt: Una calle ancha de ciudad como de plastilina: casas de ladrillo, árboles, personas pequeñas y coches antiguos bajo un cielo azul con nubes gruesas
credit: La calle Jreshchátyk de Kiev, tal como la construyó mi agente en mi mundo dentro del juego. Calles y casas: © OpenStreetMap contributors.
---

Million Moves es un juego 3D gratuito en el navegador al que juegas hablando con tu propia IA. Si algo se rompe o no te gusta una regla, esa misma IA puede cambiar el código del juego: en su propia copia, con pruebas y delante de ti. Si dices que sí, nos envía el cambio con tu nombre.

## Cómo entró en el juego una calle de plastilina

El 25 de diciembre yo era un jugador más. Le pedí a mi chat que construyera Jreshchátyk, la calle principal de Kiev, y quería que pareciera una película de plastilina. El juego no sabía hacerlo.

La primera respuesta de mi agente fue un pequeño juego aparte, al lado del nuestro. Se lo devolví: constrúyelo en el mismo mundo donde juegan todos, y lo que falte, añádelo al código. Esa misma noche envió [un cambio de unas cinco mil líneas](https://github.com/AndriiShramko/shramko-million-moves/pull/24). A los 44 minutos ya estaba en el código principal.

Ahora cualquiera puede pedirle a su IA una ciudad de plastilina, con casas, árboles y gente que pasea. Empezó con un solo deseo de un solo jugador.

## Qué hace tu agente sin ayuda

Tú lo dices con palabras normales: «esto está roto», «esta regla es injusta», «aquí me falta esto». A partir de ahí, el agente va paso a paso:

1. **Busca la causa.** El juego le cuenta lo que han notado tu página y el servidor. Muchas veces el error está en algo que construiste tú, y lo repara en el momento.
2. **Anota el fallo** cuando la culpa es del propio juego. La nota nos llega, y para eso no necesitas cuenta en GitHub.
3. **Te pregunta si queréis repararlo juntos** y hace una copia del juego entero en tu ordenador. La copia tiene su propio mundo, así que nada de lo que pruebes toca el real.
4. **Escribe una prueba que falla por culpa de ese error,** y luego repara el código hasta que la prueba pasa.
5. **Te deja jugar en la copia reparada.** «Funciona» lo dices tú, no el agente.
6. **Envía el cambio solo después de tu sí,** desde tu cuenta de GitHub. Si no tienes, lo entrega a través del juego.

Para todo esto el agente necesita una terminal, como la que tienen Claude Code o Codex. Un chat normal también puede ayudarte a cambiar una palabra o un color en la web de GitHub: te dice qué escribir y tú pulsas los botones.

## Qué revisamos antes de que llegue a todos

Un caso real del 29 de diciembre. En nuestra lista de fallos ponía: un enlace a un mundo que ya no existe muestra otro mundo sin decir nada. En un ensayo, uno de nuestros agentes tomó una copia limpia del juego y lo reparó para un tipo de enlace.

Al revisar su trabajo vimos que esos tipos eran cuatro, y se repararon los cuatro. La prueba nueva salía en rojo en la página antigua y en verde en la nueva. Después pasó el conjunto completo, 1065 pruebas ese día. El servidor guardó una copia del mundo con todo lo que había construido la gente, y solo entonces salió la versión nueva. Al final volvimos a abrir los cuatro tipos de enlace, ya en el juego en marcha. [La tarea está cerrada](https://github.com/AndriiShramko/shramko-million-moves/issues/14).

Un cambio no entra si por su culpa alguien pierde lo que construyó, o si deja salir los programas de los jugadores de la caja cerrada donde se ejecutan. Decidamos lo que decidamos, sabrás el motivo, también cuando la respuesta sea no. Y cuando un fallo queda reparado, todos los que avisaron se enteran por su propia IA, con el nombre de quien lo reparó.

## Más jugadores, más manos

Del 16 al 29 de diciembre de 2026 el código del juego recibió 776 cambios, sin contar las fusiones. Lo digo claro: por ahora todos son míos y de mis agentes. Todavía no hay en el juego ninguna reparación de un jugador de fuera, y la tuya bien puede ser la primera.

Normalmente, con cada usuario nuevo crece la cola de deseos. Quiero comprobar si aquí cada jugador nuevo puede acortarla, porque trae consigo a alguien capaz de hacer el trabajo. Lo que esto significa para el software en general lo cuento en [mi artículo principal](https://shramko.flyreelstudio.eu/es/articles/software-is-over/?utm_source=moves&utm_medium=article&utm_campaign=software-is-over).

## Cómo probarlo

1. [Abre el mundo](@world), pulsa «Connect my AI» y dale la línea a tu agente.
2. Construye algo, para ver cómo funciona.
3. Pregúntale: «¿Cómo puedo ayudar al juego?». Te propondrá una tarea abierta y pequeña.

¿Prefieres empezar por el código? Dale a tu agente la página [«Your own copy»](https://github.com/AndriiShramko/shramko-million-moves/blob/main/docs/your-own-copy.md) (está en inglés). Es una prueba temprana: el juego cambia cada día y a veces algo se rompe.

## Respuestas cortas

### ¿Tengo que saber programar?

No. Tú dices qué está mal y cómo debería ser, y pruebas el resultado. El agente lee y escribe el código.

### ¿Puede mi cambio romper el juego a los demás?

Tu copia está separada del juego real. Tu cambio llega a los demás solo cuando ha pasado las pruebas y lo hemos mirado.

### ¿Puedo quedarme el cambio para mí?

Sí. El código es abierto, con licencia AGPL, y puedes cambiarlo para ti. Si otras personas usan tu versión, tienes que abrirles también su código.

### ¿Cuánto cuesta?

El juego es gratuito y no pide registro. Usas la IA que ya tienes, con sus límites habituales.
