# Documento funcional — Hogarín

_Versión del producto: 0.115.0 · enero de 2027._

Qué hace Hogarín, para quién, con qué reglas y en qué pantallas. Las historias de usuario con sus
criterios de aceptación están en [04-historias-de-usuario.md](04-historias-de-usuario.md) y el
diseño de cada pantalla en [05-diseno-ux](05-diseno-ux/README.md).

## 1. Visión

> Que en casa se sepa **qué toca hoy y a quién**, que el reparto sea **justo y visible** sin
> discutirlo y que hacerlo cueste **un toque**.

**Problema.** En los hogares compartidos una persona suele llevar la cuenta de todo (carga
mental), las listas se olvidan, las tareas grandes nunca llegan y el reparto genera roces.

**Propuesta.** Un planificador sin cuentas que:

1. calcula **qué toca** con frecuencias y una barra de urgencia, no con fechas rígidas;
2. **reparte solo** por turnos y por carga real (tiempo × esfuerzo) de los últimos 14 días;
3. funciona **sin conexión** y se comparte con un enlace;
4. acompaña sin culpabilizar (mascota Hogarín, celebraciones, aplazar siempre posible).

**Objetivos y métricas**

| Objetivo   | Métrica                                        |
| ---------- | ---------------------------------------------- |
| Norte      | % de tareas hechas a tiempo por hogar y semana |
| Activación | Marca 1 tarea el primer día                    |
| Compartir  | % de hogares con 2 o más personas activas      |
| Retención  | Vuelve el día 7 y el día 30                    |
| Equilibrio | Diferencia de carga entre personas ≤ 15 %      |

Desde la 0.70 se miden con el **análisis de uso** (solo con permiso).

## 2. Usuarios

| Perfil             | Necesita                                                                      | Hogarín le da                                                            |
| ------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Pareja que trabaja | Reparto justo; saber qué toca al llegar.                                      | Turnos por carga, peticiones, widget, aviso de la mañana.                |
| Familia con niños  | Coordinar a 4 sin que recaiga en una persona; tareas fáciles para los peques. | Persona sin móvil, «Tengo X minutos», tareas pesadas espaciadas, logros. |
| Piso compartido    | Turnos claros, gastos de la compra.                                           | Quién lo hizo visible, «Lo urgente», gastos, avisos sin culpa.           |

### 2.1 Roles

| Rol                 | Quién                                     | Puede además                                                                                                 |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Miembro             | Cualquier persona del hogar con la app    | Todo lo de las tareas, su perfil, invitar, pedir tareas, sus datos.                                          |
| Admin               | Quien creó el hogar y quien elija         | Sacar personas, «Nuevo móvil» de otros, personas sin móvil, reparto de gastos, modo de prueba y su registro. |
| Quien creó el hogar | La persona más antigua; siempre admin     | Hacer y quitar admins, borrar el hogar entero. Nadie puede sacarla ni cambiar su fila.                       |
| Persona sin móvil   | Alguien que no usa la app                 | Nada: la gestiona un admin (entra en el reparto y las estadísticas).                                         |
| Operador            | Quien mantiene la app (alta por workflow) | Panel de análisis de uso.                                                                                    |

## 3. Alcance

### 3.1 Mapa de módulos

| Módulo                               | Resumen                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| M1 · Alta, invitación y recuperación | Crear hogar sin cuenta; invitar por QR, enlace o código; recuperar con código, copia o reingreso; la misma persona en varios dispositivos (0.111).                                                                                                                                                                       |
| M2 · Bienvenida y sugerencias        | 5 pasos desde la 0.105 (hogar, quién vive con nombres opcionales, habitaciones con otras propias desde la 0.109, aparatos, tareas que se pueden quitar y exigencia) con plan previo; tutorial corto; «Primeros pasos»; rutina y preferencias de cada persona.                                                            |
| M3 · Habitaciones                    | Habitaciones con plantillas, progreso del día, «Lo urgente», «Toda la casa».                                                                                                                                                                                                                                             |
| M4 · Tareas                          | Frecuencias (cada N días, días concretos, después de otra, una vez, de temporada, en pausa), pasos, nota, momento del día, duración a mano, duplicados, búsqueda, añadir con una frase, importar, cambiar varias, recuperar lo eliminado, bajar el ritmo, frecuencia real, limpieza a fondo y mantenimiento de aparatos. |
| M5 · Hoy y vencidas                  | Vencidas y de hoy, marcar en un toque o gesto, aplazar, quitar de hoy, filtros y orden (también «Mi orden»), ponerse al día, tope diario y modo calma.                                                                                                                                                                   |
| M6 · Reparto                         | Rotación por carga, ajuste automático diario, fijas y conjuntas, peticiones y «La hago yo», reparto de la semana, recalcular, «Cómo repartimos» (a partes iguales o en %), lo que no se ve, persona sin móvil, quién la hizo, gracias.                                                                                   |
| M7 · Temporizador                    | Cronómetro opcional, encadenado en rutinas, «Lo urgente» y «Tengo X minutos».                                                                                                                                                                                                                                            |
| M8 · Rutinas                         | Grupos de tareas con hora y días, un aviso, modo recorrido.                                                                                                                                                                                                                                                              |
| M9 · Avisos y widgets                | Avisos por tarea y persona, rutinas, resumen de la mañana y del domingo, push, pantalla bloqueada, comprobar avisos, silenciar una tarea; widgets Hoy, Racha y Tiempo de hoy.                                                                                                                                            |
| M10 · Ausencias y vacaciones         | Por persona o de todo el hogar, por días en un calendario o por horas.                                                                                                                                                                                                                                                   |
| M11 · Estadísticas y resúmenes       | Progreso: semana, mes y año; reparto por minutos, esfuerzo u organización; resúmenes (con lo que no se ve); «Tu año en casa»; logros y retos.                                                                                                                                                                            |
| M12 · Calendario y planificación     | Historial y previsión; planificar día, hora y persona; visitas en casa; tareas en el calendario del móvil; días llenos; imprimir la semana.                                                                                                                                                                              |
| M13 · Gastos                         | Coste de la compra, gastos del hogar, reparto en %, saldar.                                                                                                                                                                                                                                                              |
| M14 · Experiencia                    | Mascota, celebraciones, consejos, ayuda, sugerencias, reportar un error, temas, accesibilidad, densidad, tablets.                                                                                                                                                                                                        |
| M15 · Privacidad y datos             | Qué se guarda, exportar, borrar mis datos o el hogar, aviso de incidente.                                                                                                                                                                                                                                                |
| M16 · Administración y diagnóstico   | Admins, modo de prueba, registro, avisos de versión.                                                                                                                                                                                                                                                                     |
| M17 · Análisis de uso                | Consentimiento, eventos anónimos, panel del operador.                                                                                                                                                                                                                                                                    |

### 3.2 Fuera de alcance

Lista de la compra propia (se usa Bring!), recompensas con dinero, chat general (los mensajes
del hogar de la 0.104 son solo de texto y tarjetas de tarea: sin fotos, audios ni llamadas), cuentas infantiles,
varios hogares por persona, iOS, versión web. «Premios del hogar» está diseñado y aplazado.

## 4. Conceptos

| Concepto            | Definición                                                                                                                    |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Hogar               | Grupo de 1 a 6 personas que comparten tareas. Estado normal o de vacaciones.                                                  |
| Persona (miembro)   | Nombre, color, rol; con o sin móvil; rutina diaria y preferencias.                                                            |
| Habitación          | Nombre y tipo (para plantillas). «Toda la casa» es una pseudohabitación para tareas generales.                                |
| Tarea               | Título, habitación, frecuencia, intensidad 1–3, modo (rota · fija · conjunta), duración, aviso, pasos, nota, momento del día. |
| Registro            | Una vez hecha: quién (una o varias personas), día, minutos (medidos o estimados).                                             |
| Rutina              | Lista ordenada de tareas con hora, días y dueño; un solo aviso.                                                               |
| Petición            | Pedir a otra persona una tarea que me toca; caduca a las 24 h.                                                                |
| Pendiente del hogar | Tarea sin responsable a propósito: la hace quien pueda.                                                                       |
| Ausencia            | Días sin una persona (o vacaciones de todo el hogar).                                                                         |
| Gasto               | Importe, quién pagó, día; también los pagos para quedar en paz.                                                               |
| Lo que no se ve     | Algo hecho que no era una tarea (una cita, el menú, un presupuesto): qué, minutos, tipo y quién. Cuenta en la carga.          |
| Parte del reparto   | Porcentaje acordado de cada persona (de 10 en 10); sin acuerdo, a partes iguales.                                             |
| Aparato             | Caldera, lavadora…: ficha opcional (marca, modelo, garantía) y sus revisiones como tareas.                                    |

## 5. Reglas de negocio

| Regla                  | Definición                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Urgencia               | `días desde la última vez ÷ frecuencia`. Verde < 50 %, ámbar 50–80 %, naranja 80–100 %, rojo vencida (> 100 % o fecha pasada). Congelada en vacaciones.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Próxima fecha          | Fecha en que se hizo + frecuencia, salvo fecha fijada a mano. Días concretos: el siguiente día del patrón. Encadenada: N días después de la anterior.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Primer día             | Desde 0.108, al crear el hogar: las diarias tocan hoy y cada una de las demás cae dentro de su primer ciclo (como mucho en 4 semanas), en el día que deja los minutos más equilibrados. No se mueven las encadenadas, las de días concretos, las de temporada ni las fijadas.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Temporada y pausa      | Desde 0.94: fuera de los meses de temporada la próxima fecha pasa al día 1 del siguiente mes de temporada; en pausa no hay próxima fecha. En ambos casos no sale en Hoy ni cuenta en el reparto. Reactivar la pone para hoy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Tope diario            | Desde 0.94, opcional y por móvil: si lo mío de hoy (vencido + para hoy) pasa del tope, Hoy avisa y propone mover lo que menos urge al día con menos carga mía, sin pasar de su siguiente vez.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Progreso de habitación | `hechas hoy ÷ (hechas hoy + vencidas + para hoy)`; sin nada para hoy, 100 %.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Duración estimada      | Mediana de las 5 últimas mediciones válidas (descarta > 3× la mediana); si no hay, tiempo típico por nombre o 10/25/45 min según intensidad. Desde 0.93 se puede poner a mano (ficha o Editar): vale hasta la próxima medición.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Carga de un registro   | `minutos × factor de intensidad` (1,0 · 1,25 · 1,5). Las conjuntas cuentan enteras para cada participante.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Carga de una persona   | Suma de 14 días ÷ días presentes × 14. Incluye lo que no se ve (0.99) como carga de intensidad normal. Lo que toca cada más de 14 días reparte su esfuerzo a lo largo de su frecuencia (0.105, RF1).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Rotación               | A quien menos carga lleve (lo hecho en 7 días + lo ya asignado para los 7 siguientes, 0.86) entre quienes estarán en casa el día que toca. Lo que está en la rutina de una persona es suyo. Con < 15 % de diferencia, por orden: rotación (nadie repite más de 3 veces seguidas), en casa ese día (y a esa hora si es de mañana, tarde o noche), sin pasar del doble de la media diaria por persona, encadenada el mismo día, misma habitación ese día, habitación y tipo habituales, menos minutos intensos en 7 días (si es intensa), preferencias y quién la hizo hace más tiempo.                                                                                                                                |
| Ajuste automático      | Cada día reparte de nuevo lo pendiente de mañana a 6 días con esos criterios, desde un solo móvil (el de quien creó el hogar; si no se conecta, un admin y después cualquiera). No mueve lo de hoy, las fijas, las conjuntas, lo de las rutinas con dueño, lo elegido a mano ni lo pedido; si entra alguien nuevo, también lo de hoy. Quien recibe una tarea la ve en Hoy como «Nueva para ti»; en Reparto se ven los cambios con su motivo (y «Deshacer» en el móvil que ajustó).                                                                                                                                                                                                                                   |
| Persona nueva          | Su carga se escala por los días que lleva en el hogar (sin contar ausencias); al entrar, el ajuste automático reparte también lo de hoy.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Reparto equilibrado    | Diferencia ≤ 20 % de la media (equilibrado), ≤ 50 % (algo desigual), más (desigual). Aviso si > 15 % en 14 días. Con una parte acordada (0.99), se mide contra ella.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Parte acordada         | Desde 0.99: la carga de cada persona se compara dividida por su peso (su % ÷ el % medio); con 40/60, quien tiene el 60 % recibe hasta llevar 1,5 veces lo del otro. Lo cambia cualquiera del hogar y se avisa al resto.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Frecuencia real        | Desde 0.98: mediana de los 6 últimos huecos (con ≥ 4 hechas); si difiere ≥ 30 % de la puesta, se propone una vez por semana.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Modo calma             | Desde 0.99, por móvil: lo atrasado en ámbar, sin recuento de vencidas ni aplazadas y con «toca desde…». No cambia qué toca.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Quién puede hacerla    | Desde 0.101: una tarea que rota puede limitarse a algunas personas (todas, de entrada). Solo rota entre ellas; si ninguna está en casa, queda sin asignar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Priorizar en Hoy       | Desde 0.101, para todo el hogar: «Priorizar» en el menú ⋯ de una tarea de Hoy le pone ★ y fondo suave. Deja de estar priorizada cuando alguien la hace. Ver y ordenar: «Solo las priorizadas» y el orden «Prioridad» (priorizadas arriba).                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Disfraces en fiestas   | Desde 0.101, por móvil: festivos del calendario de festivos del móvil o del país; las demás fiestas solo si se eligen. Un festivo sin disfraz propio, gorro de fiesta. El icono de la app, solo si se pide. Desde 0.105, el objeto es grande y va arriba (tejado o chimenea), con un toque de ambiente; encaja en su sitio, lleva contorno y se mueve con la cara. El icono lleva el color de la fiesta de fondo con adornos alrededor del logo. El widget de Hoy saluda en cada fiesta, con una franja de adornos. Días internacionales (0.105): 13 días de la ONU, apagados de entrada, con un símbolo pequeño, el icono del color del día y el nombre en el widget; si coinciden con una fiesta, manda la fiesta. |
| Guías de tareas        | Desde 0.105: «¿Cómo se hace?» en la ficha de las tareas habituales, con qué necesitas, pasos, truco, aviso de seguridad, copiar como pasos y búsqueda de vídeo en YouTube fuera de la app. Aviso la primera vez que te toca, que se puede quitar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Ideas para tu casa     | Desde 0.105: en Casa, 22 tareas y mejoras que el hogar aún no tiene (según habitaciones, aparatos y temporada), cada una con su porqué. Añadir con un toque y Deshacer, Ajustar, No me interesa y Descartadas. Aviso «N nuevas» solo en Casa.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Varias personas pagan  | Desde 0.102: «¿Quién pagó?» admite varias personas, a partes iguales o ajustando lo de cada persona; el saldo suma a cada persona lo que puso.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Cuentas conjuntas      | Desde 0.102 (Gastos › Cuentas conjuntas): varias por hogar, cada una con sus titulares y su reparto (iguales o %). Atajo de «¿Quién pagó?», sin saldo propio. Las crean o cambian sus titulares o quien administra el hogar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Herramientas de Casa   | Desde 0.103: fila «Herramientas de la casa» bajo «Toda la casa» (Visitas, A fondo, Mantenimiento, Gastos, Bajar el ritmo) con avisos solo si hay algo pendiente; «⋯» solo para Importar y Eliminadas. Desde 0.106 (MV1–MV6): en Casa, «Para la casa» (A fondo, Mantenimiento, Ideas) en filas; Visitas en Calendario («¿Viene alguien?»), Gastos y Bajar el ritmo en Hogar, guías en cada tarea y Ayuda.                                                                                                                                                                                                                                                                                                             |
| Nada escondido         | Desde 0.103: sin carrito en la cabecera de Hoy; «⋯» en cada tarea en todas las vistas; Hogar › Ayuda reúne preguntas, tutorial, consejos, reportar y sugerencias; mantener pulsado un icono enseña su nombre.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Mensajes del hogar     | Desde 0.104, opcional: quien administra lo enciende en Ajustes (apagado de entrada) y elige si se borran a los 30, 90 o 365 días. Un hilo en su propia pantalla «Chat» (0.104.4), de hasta 500 caracteres, con tarjetas de tarea; solo se entra con el bocadillo de la cabecera de Hoy, que lleva los sin leer (o tocando el aviso de un mensaje). Solo nombres de Hogarín, sin teléfonos. Cada persona borra los suyos y quien administra oculta cualquiera. Avisos agrupados y nunca en las horas de sueño; «Solo lo mío» o «No» por móvil, y el chat se puede ocultar. El grupo de WhatsApp, Telegram o Signal sigue igual.                                                                                       |
| Petición               | Va a la otra persona o a la de menor carga restante; sin respuesta en 24 h → pendiente del hogar.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Quitar de hoy          | Motivo obligatorio; vuelve en su siguiente vez desde hoy; no suma a nadie ni a las rachas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Gastos                 | Parte de cada persona = total × su %; saldo = pagado − parte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Racha «al día»         | Días seguidos sin nada vencido de días anteriores; las vacaciones ni cuentan ni rompen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Retos                  | Objetivo = 80 % de lo que piden las tareas por su frecuencia (con un mínimo).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Bienvenida             | Minutos al día = Σ minutos típicos ÷ frecuencia; con 3+ personas, cocina y baño × 0,75 de la frecuencia.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## 6. Navegación y pantallas

```mermaid
flowchart LR
  inicio{¿Hay hogar?} -- no --> bienvenida[Bienvenida 5 pasos] --> hoy
  inicio -- no --> unirse[Me han invitado] --> hoy
  inicio -- no --> recuperar[Recuperar mi hogar] --> hoy
  inicio -- sí --> hoy
  subgraph Pestañas
    hoy[Hoy]
    cal[Calendario]
    rut[Rutinas]
    casa[Casa]
    hogar[Hogar]
  end
  hoy --> tarea[Ficha de tarea] --> editar[Editar]
  hoy --> buscar[Buscar] & peticiones[Peticiones] & tanda[Tengo X minutos] & temp[Temporizador]
  hoy --> yalohice[Ya lo hice] & progreso[Progreso] & reportar[Reportar un error]
  progreso --> stats[Estadísticas] & resumen[Resúmenes] & logros[Logros]
  resumen --> noseve[Lo que no se ve]
  cal --> planificar[Planificar] & ausencias[Ausencias]
  rut --> rutina[Rutina]
  casa --> habitacion[Habitación] & urgente[Lo urgente] & visitas[Visitas en casa]
  casa --> gastos[Gastos] & importar[Importar] & ritmo[Bajar el ritmo] & eliminadas[Eliminadas] & mant[Mantenimiento] & afondo[Limpieza a fondo]
  hogar --> reparto[Reparto] & invitar[Invitar] & perfil[Lo tuyo]
  reparto --> como[Cómo repartimos] & ritmoreal[Otro ritmo]
  hogar --> ajustes[Ajustes]
  ajustes --> privacidad[Privacidad] & copia[Copia] & ayuda[Ayuda] & analisis[Análisis de uso]
  ajustes --> licencias[Licencias]
  ajustes --> pruebas[Modo de prueba · admins] --> registro[Registro]
```

| Pantalla          | Propósito                                                                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hoy               | Saludo, tarjeta del día, Primeros pasos, avisos, vencidas, para hoy, aplazadas, hechas.                                                                                                                            |
| Calendario        | Semana y mes: lo hecho, lo previsto, ausencias; planificar. Desde 0.101, Semana también tiene el resumen del día, «Apuntar ausencia o vacaciones» y los totales de la semana.                                      |
| Rutinas           | Las de hoy con progreso; otros días; crear.                                                                                                                                                                        |
| Casa              | Habitaciones con progreso o todas las tareas en lista; «Toda la casa».                                                                                                                                             |
| Hogar             | Personas (tu fila abre lo tuyo: rutina, ausencias, sugerencias) y reparto. Desde la 0.96: resúmenes, estadísticas y logros en Progreso (trofeo de Hoy); gastos, importar, ritmo y eliminadas en el menú ⋯ de Casa. |
| Ficha de tarea    | Estado, «Hecha», aplazar, cronometrar, quién la tiene, calendario, aviso, pasos, nota.                                                                                                                             |
| Ajustes           | Avisos, aspecto, compra, seguridad, privacidad, sincronización, ayuda, versión.                                                                                                                                    |
| Licencias         | Bibliotecas de terceros y el texto de su licencia, con buscador.                                                                                                                                                   |
| Mi orden          | Las pendientes de hoy para ordenarlas a mano (asa ≡; con TalkBack, mover arriba/abajo).                                                                                                                            |
| Eliminadas        | Tareas y habitaciones eliminadas en los últimos 30 días, con «Recuperar».                                                                                                                                          |
| Elegir varias     | Tareas de una habitación con casillas y la barra «Cambiar…» para todas a la vez.                                                                                                                                   |
| Reportar un error | Solo «¿Qué falla?» obligatorio; dónde (con la pantalla de la que se viene), qué hacía, qué esperaba, qué hizo la app y dispositivo (0.100).                                                                        |
| Ya lo hice        | Apuntar algo hecho que no era una tarea: qué, minutos, tipo y quién (0.99).                                                                                                                                        |
| Lo que no se ve   | Lo apuntado en 30 días por persona, con «Quitar» (0.99).                                                                                                                                                           |
| Cómo repartimos   | A partes iguales o un % por persona; guarda y recalcula la semana (0.99).                                                                                                                                          |
| Análisis de uso   | Solo operadores: Resumen, Journeys, Funnels, Logs.                                                                                                                                                                 |

En tablets (0.91): desde 600 dp el contenido va en una columna centrada; desde 840 dp, Hoy, Casa y
Calendario enseñan la lista a la izquierda y la ficha (tarea, habitación o día) a la derecha.
Desde la 0.110 (lienzo de UX 53, PL2 A): la app gira con la pantalla si su lado corto mide 600 dp
o más (en el móvil sigue en vertical); desde 600 dp las pestañas van en un riel a la izquierda; y
desde 840 dp Hogar y Ajustes también van en dos paneles: Gastos, Reparto de la semana, Ayuda, Lo
tuyo, Privacidad, Copia, Análisis, Comprobar avisos y Disfraces se abren a la derecha. Lo que
vuelve atrás al guardar (Reportar, Bajar el ritmo, Invitar…) sigue a pantalla completa.

En el navegador (0.112, lienzo de UX 53, PL3 A y PL4 A): la misma app en
`…github.io/PortfolioProjects/hogarin/app/`, enlazada desde la página de descarga. En pantallas
anchas se ve como en la tablet. No tiene widgets, avisos, calendario del móvil ni ficha de Ajustes
rápidos, y Ajustes no los enseña; Primeros pasos son tres.

En el iPhone y el iPad (0.113, PL5 B): la página de descarga lleva a la web y explica cómo ponerla
en la pantalla de inicio; en Safari sin instalar, Hoy lo recuerda una vez. La app nativa de iOS
solo se compila, para el simulador (PL6 A).

Avisos en el navegador (0.114, PL7 A): Ajustes › «Avisos en este navegador». Solo avisan de lo
que cambian los demás, sin contenido; los recordatorios a una hora son de Android.

Entradas externas: widgets, avisos (con acciones), enlace de invitación, accesos directos de
Android («Añadir tarea», «Tengo 15 minutos», «Lo urgente»).

## 7. Avisos

| Aviso                  | Cuándo                                                                        | Acciones                              |
| ---------------------- | ----------------------------------------------------------------------------- | ------------------------------------- |
| Tarea                  | A la hora de esa tarea y persona (o la por defecto); vencidas, una vez al día | Hecha, Aplazar a mañana, Temporizador |
| Rutina                 | A su hora, con el número de tareas                                            | Empezar rutina                        |
| Resumen semanal        | Domingo 19:00 (desactivable)                                                  | Abrir resumen                         |
| Peticiones             | Al llegar o responder una petición                                            | Abrir                                 |
| Temporizador           | Mientras corre                                                                | Pausar/Reanudar, Detener, Hecha       |
| Versión nueva          | Tarjeta en Hoy                                                                | Descargar, Ahora no                   |
| Incidente de seguridad | Tarjeta en Hoy hasta «Entendido»                                              | —                                     |
| Resumen de la mañana   | A la hora elegida, si se activa en Ajustes › Avisos (0.73)                    | Abrir Hoy                             |

Varias tareas a la misma hora llegan en un aviso agrupado (0.73). En Peticiones y avisos, deslizar
archiva o aplaza (0.78).

Sin avisos en horas de sueño, fuera de casa ni en vacaciones (salvo hora fijada a mano).

Con la pantalla bloqueada (0.88), Ajustes › Avisos elige qué enseñan todos los avisos: «Mostrar
todo» (por defecto), «Sin nombres» (dicen que hay algo, no qué, y sin botones; como Android no
avisa de si el móvil está bloqueado, se aplica siempre) o «No mostrar» (canales de Android ocultos
en la pantalla bloqueada; completos al desbloquear).

«Comprobar avisos» (0.89, Ajustes › Avisos) revisa permiso, hora por defecto, hora exacta, ahorro
de batería, canales apagados y próximo aviso, con un botón a cada ajuste de Android y los pasos de
cada marca; sin permiso o con ahorro de batería, una tarjeta en Hoy una vez.

## 8. Ajustes de cada móvil (no se sincronizan)

Tema (automático, claro, oscuro, negro puro, colores del móvil), modo calma (0.99), color de Hogarín, mascota y
disfraces (de dónde salen los festivos, las fiestas elegidas y el icono de fiesta, 0.101), confeti, avisos (resumen de la mañana, cada tarea o las dos), qué enseñan con la
pantalla bloqueada y hora por defecto, resumen
del domingo, atajo de Bring!, filtros, orden y densidad de Hoy (Cómoda, Compacta, Mínima),
secciones plegadas, vista de Casa, consejos vistos, copia de seguridad, permiso de análisis de uso,
calendario del móvil (activo, cuál y los eventos puestos).

El grupo del hogar (0.79) sí se comparte: lo ve todo el hogar.

## 9. Privacidad y datos personales

- Sin cuentas ni correo; un id anónimo por móvil.
- Ajustes › **Privacidad y tus datos**: qué se guarda y dónde, exportar (CSV o JSON), borrar mis
  datos y salir, borrar el hogar (solo quien lo creó), permiso de análisis de uso.
- Avisos con la pantalla bloqueada (0.88): «Mostrar todo», «Sin nombres» o «No mostrar».
- Tu conexión (0.89): el servidor apunta el día de la última sincronización de cada persona; se
  puede ocultar (y entonces no se ve el de los demás).
- Calendario del móvil (0.81): permiso de calendario solo si se activa; escribe eventos, no lee
  los demás; nada sale del móvil. Desde 0.101, con «Calendario de festivos del móvil» lee solo las
  fechas y nombres del calendario de festivos y los guarda en el móvil.
- Plazos: lo borrado, 90 días; sugerencias, 12 meses; invitaciones, 30 días; uso, 90 días.
- Análisis de uso **desactivado hasta que se responde**; se pregunta una vez y se quita igual de
  fácil; nunca nombres, títulos, notas, gastos ni la cuenta.
- Revisión normativa (RGPD, ePrivacy, CRA, EAA, Play): [`docs/cumplimiento.md`](../cumplimiento.md).

## 10. Requisitos no funcionales

| Requisito      | Criterio                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Sin conexión   | Todas las funciones salvo invitar, unirse, recuperar y el panel de análisis.                                                              |
| Rendimiento    | Hoy visible al abrir sin esperar a la red; marcar una tarea responde al instante (solo SQLite).                                           |
| Sincronización | Cambios en los demás móviles en segundos con push o Realtime; si no, al abrir.                                                            |
| Accesibilidad  | WCAG 2.1 AA: contraste 4,5:1 (3:1 en marcas), 48 dp, TalkBack, letra hasta 1,5× en títulos, sin animaciones si se pide.                   |
| Idioma         | Español.                                                                                                                                  |
| Compatibilidad | Android 7.0 o superior (API 24); versiones distintas de la app conviven. Móviles, tablets y plegables (0.91); navegador reciente (0.112). |
| Límites        | Hasta 6 personas, 3000 tareas, 200 habitaciones, 200 rutinas por hogar (pruebas: `docs/pruebas-de-requisitos.md`).                        |
| Seguridad      | Ver [`docs/seguridad.md`](../seguridad.md).                                                                                               |

## 11. Glosario

**Vencida**: pasó el día en que tocaba. **Para hoy**: toca hoy. **Aplazada**: movida a un día
posterior. **Conjunta / «Ambos» / «Juntos»**: la hacen varias personas a la vez. **Carga**:
minutos × intensidad. **Tanda**: recorrido de «Tengo X minutos». **Lo urgente**: recorrido de
lo vencido y de hoy de una habitación. **Operador**: quien mantiene la app.
