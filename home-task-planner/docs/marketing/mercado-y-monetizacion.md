# Mercado, marketing y monetización — Hogarín

Estudio de diciembre de 2026 para decidir si Hogarín se publica en Google Play y si se cobra por
algo. **No es asesoramiento fiscal ni legal**: los puntos de Hacienda y consumo deben confirmarse
con un asesor antes de cobrar el primer euro. Los precios de la competencia son los de sus fichas
de tienda (en dólares, sin confirmar en euros) y pueden cambiar.

Las decisiones están al final (apartado 7). **Decidido (diciembre de 2026): M2 = apoyo voluntario (B) al publicar y, más adelante, freemium (D) solo con funciones extra.** La identidad de marca está en [identidad-de-marca.md](identidad-de-marca.md). Bocetos en el lienzo «Hogarín · Marketing».

## 1. Mercado

- **Problema real y conocido en España.** Según la encuesta del INE citada por la prensa en 2022,
  el 45,9 % de las mujeres hace la mayoría de las tareas del hogar frente al 14,7 % de los hombres,
  con unas 12,5 horas más a la semana. La «carga mental» es tema habitual en medios.
- **El Gobierno ya lo trató con una app.** Igualdad lanzó «MeToca» (2023, Plan Corresponsables),
  gratuita. Confirma la demanda y el interés público; también que el reparto «justo» por sí solo
  no basta para que la gente se quede (poca presencia hoy).
- **Competencia sobre todo en inglés.** Las apps conocidas (Tody, Sweepy, Flatastic, Nipto,
  Accord) son extranjeras; algunas traducidas al español, ninguna pensada desde España.
- **No hay cifras públicas del tamaño del mercado español** de apps de tareas domésticas. Para un
  proyecto pequeño importa menos el tamaño que el canal (apartado 4).

## 2. Benchmark de competidores

| App                   | Modelo                | Precio publicado (USD)                                   | Qué cobra                                                    |
| --------------------- | --------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| **Tody**              | Freemium, anual       | 9,99/año solo; ediciones Duo/Familia más caras           | Sincronizar, varias casas, herramientas de foco              |
| **Sweepy**            | Freemium, suscripción | 3,99/mes o 19,99/año; prueba de 3 días                   | Más habitaciones, reparto, estadísticas                      |
| **Flatastic**         | Freemium, suscripción | 1,99/mes uno; **6,49/mes o 34,99/año para todo el piso** | Historial, sin anuncios; el plan «para todos» es clave       |
| **Nipto**             | Freemium              | 1,99/mes; 12,99/año; «una compra cubre a toda la tribu»  | Funciones de reparto y estadísticas                          |
| **Accord**            | Freemium, suscripción | 3,99/mes o 24,99/año                                     | Funciones de familia                                         |
| **OurHome**           | Gratis                | —                                                        | Sin mantenimiento visible: aviso de lo que pasa sin ingresos |
| **MeToca** (Gobierno) | Gratis, pública       | —                                                        | —                                                            |

**Patrones que se repiten**

1. Casi todas son **freemium**: lo básico gratis y una suscripción para lo avanzado.
2. Las que reparten tareas cobran **por hogar** (Flatastic, Nipto): una persona paga y todo el
   hogar lo tiene. Cobrar a cada miembro frena a quien invita a los demás.
3. **Anual** con descuento grande frente al mensual (≈ 50–60 %).
4. Prueba gratuita corta (3–7 días) y muro de pago al terminar el alta (Sweepy, Tody). Es lo que
   más ingresa y lo que peor sienta en las reseñas.
5. Pocos anuncios en este nicho: se ven como poco serios en una app de casa.

**Qué tiene Hogarín que no tienen**: sin anuncios ni rastreadores, datos en la UE, funciona sin
conexión, en español de España, minutos y coste por tarea, rutinas, widgets y ficha de Ajustes
rápidos, recuperación con código y copia cifrada. Es una app mucho más completa que la media
gratuita.

## 3. Formas de monetizar, de menos a más intrusiva

| #   | Modelo                                      | Intrusión | Ingreso esperable           | Trabajo técnico                                                          | Encaje con Hogarín                    |
| --- | ------------------------------------------- | --------- | --------------------------- | ------------------------------------------------------------------------ | ------------------------------------- |
| A   | **Gratis, sin cobrar**                      | Ninguna   | 0 €                         | Ninguno                                                                  | Total; costes casi nulos (apartado 5) |
| B   | **Apoyo voluntario** («Invítame a un café») | Mínima    | Muy bajo                    | Bajo: productos de compra única de Google Play                           | Muy bueno; nada se bloquea            |
| C   | **Pago único «Hogarín Plus» por hogar**     | Baja      | Bajo-medio, una vez         | Medio: compra de Play + comprobarla en el servidor y extenderla al hogar | Bueno; sin cuotas que molestan        |
| D   | **Suscripción «Plus» por hogar (freemium)** | Media     | El más alto y recurrente    | Alto: suscripciones, renovaciones, avisos de Play (RTDN) y servidor      | Bueno si lo gratis sigue siendo útil  |
| E   | **Publicidad (AdMob)**                      | Alta      | Muy bajo con pocos usuarios | Medio + consentimiento (CMP certificado, TCF)                            | Malo: rompe «sin anuncios ni rastreo» |
| F   | Afiliados (productos de limpieza) / datos   | Alta      | Incierto                    | Medio                                                                    | Malo; vender datos queda descartado   |

**Lo menos intrusivo que aún ingresa algo** es **B** (apoyo voluntario) o **C** (pago único por
hogar). **D** es lo que hace el mercado y lo que más ingresa, pero exige más trabajo y más
cuidado legal (apartado 6.3).

**Qué podría ir en «Plus»** sin quitar nada de lo que ya es gratis (nunca se retira una función a
quien ya la usa): temas y colores extra, estadísticas e historial completo (más de un año),
análisis anual «Tu año en casa» ampliado, más de N habitaciones o rutinas, exportar a hoja de
cálculo, varias casas (segunda residencia). Lo esencial —tareas, reparto, avisos, sincronizar,
widgets y copia— sigue gratis.

**Comisiones de Google Play (2026).** En la UE, Google pasa a cobrar el 10 % en suscripciones con
renovación automática, más una tarifa de facturación por usar Play Billing que se aplica por fases
(en el EEE desde junio de 2026). Las compras únicas tienen otra tarifa. Hay que mirar la cifra
vigente en Play Console antes de fijar precios.

## 4. Marketing (benchmark de canales)

| Canal                                                   | Coste    | Para Hogarín                                                                             |
| ------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| **ASO en Google Play** (título, descripción, capturas)  | 0 €      | Lo primero. Palabras: «tareas del hogar», «reparto de tareas», «limpieza casa», «pareja» |
| **Boca a boca dentro del hogar**                        | 0 €      | Ya integrado: invitar a otro móvil. Cobrar por hogar lo refuerza                         |
| **Prensa tecnológica española** (Xataka, Genbeta, etc.) | 0 €      | Funciona con una historia: app española, sin anuncios, corresponsabilidad                |
| **Comunidades** (foros, Reddit en español, Telegram)    | 0 €      | Útil para conseguir los 12 probadores de Play                                            |
| **Creadores de orden y limpieza** (Instagram, TikTok)   | 0–bajo   | Mucho alcance en el nicho; mejor con regalo de «Plus» que con pago                       |
| **Ayuntamientos / Plan Corresponsables**                | 0 €      | Encaja con su objetivo; lento pero con credibilidad                                      |
| **Anuncios pagados** (Google App Campaigns, Meta)       | Variable | No compensa sin un modelo de ingresos probado                                            |

Mensaje propuesto: **«La casa, a medias y sin discutir. Sin anuncios y con tus datos en Europa.»**

## 5. Qué hace falta y cuánto cuesta

| Necesidad                                                                                       | Coste aproximado                      |
| ----------------------------------------------------------------------------------------------- | ------------------------------------- |
| Cuenta de desarrollador de Google Play                                                          | 25 USD una vez                        |
| Prueba cerrada antes de publicar (cuentas personales nuevas: **12 probadores durante 14 días**) | 0 €, pero lleva tiempo                |
| Supabase (plan gratuito; el de pago si se supera)                                               | 0 € / ~25 USD al mes                  |
| Dominio y página web (privacidad, borrado, aviso legal)                                         | ~10–15 €/año (GitHub Pages es gratis) |
| Registro de la marca «Hogarín» en la OEPM (opcional, una clase)                                 | ~125–150 € una vez                    |
| Clave de firma propia (ya preparada en la CI)                                                   | 0 €                                   |
| Asesor fiscal (si se cobra)                                                                     | Variable                              |

Firebase y Resend tienen planes gratuitos suficientes para un proyecto así.

## 6. Requisitos legales

### 6.1 Para publicar en Play, aunque sea gratis

- **Fase 5 de [cumplimiento](../cumplimiento.md)**: política de privacidad pública, página de
  borrado de cuenta, formulario de seguridad de los datos, región UE en Supabase y DPA.
- **Ley de Servicios Digitales (DSA)**: Google pide declarar si eres **comerciante**. Si cobras,
  lo eres, y Play **muestra públicamente tu nombre, dirección, correo y teléfono**. Si no cobras,
  puedes declararte no comerciante. Esto pesa mucho en la decisión de cobrar como particular.
- **Cuenta personal u organización**: la personal exige la prueba cerrada de 12 personas y
  14 días; la de organización necesita una empresa con número D-U-N-S (puede tardar semanas).

### 6.2 Para cobrar (Hacienda y Seguridad Social)

- **IVA**: en la UE, Google es quien cobra e ingresa el IVA de las ventas en Play (actúa como
  vendedor). Hay que confirmar que España está en la lista del acuerdo de distribución.
- **Alta en Hacienda** (modelo 036/037) antes de empezar a cobrar, aunque sea poco. Lo que se
  ingresa se declara en el IRPF como actividad económica.
- **Alta de autónomo (RETA)**: depende de si la actividad es «habitual». Con ventas continuas en
  Play suele considerarse habitual. La cuota mínima puede superar lo que se ingresa al principio.
  Es la decisión que más condiciona: **confírmalo con un asesor**.
- **Aviso legal (LSSI)**: con actividad económica, la web debe identificar al titular.

### 6.3 Si se cobra: consumidores

- Precio total claro antes de pagar, y en suscripciones, cuándo se renueva y cómo se cancela
  (desde Play, en un paso). Nada de casillas premarcadas ni pruebas que se convierten en pago sin
  avisar.
- **Desistimiento** de 14 días en contenido digital, salvo consentimiento expreso a empezar ya;
  Play gestiona los reembolsos, pero las condiciones deben decirlo.
- **Nunca quitar** una función gratuita a quien ya la usa para pasarla a pago.
- Publicidad (si se eligiera E): consentimiento con un CMP certificado por Google y TCF v2.2 en la
  UE; habría que cambiar la política de privacidad y el formulario de Play.

### 6.4 Otros

- **Marca**: comprobar que «Hogarín» está libre en la OEPM y en la EUIPO antes de invertir en ella.
- **Accesibilidad (Ley 11/2023, Acta Europea de Accesibilidad)**: las microempresas de servicios
  están exentas, pero D2 (accesibilidad comprobada) ya va en esa línea.
- Los ingresos no cambian el RGPD; la compra solo añade el token de Play, que se guarda lo mínimo.

## 7. Decisiones (tomadas el 27-12-2026: todas las recomendadas)

| #      | Decisión                    | Opciones                                                                                      | Recomendación                                                                                                |
| ------ | --------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **M1** | Objetivo                    | a) uso propio y portfolio · b) publicar gratis · c) cubrir costes · d) negocio                | **b o c**: publicar gratis y ver si alguien la usa antes de montar cobros                                    |
| **M2** | Modelo de ingresos          | A gratis · B apoyo voluntario · C pago único por hogar · D suscripción por hogar · E anuncios | **Decidido:** B (apoyo voluntario) al publicar; más adelante D (freemium solo con extras). Descartados E y F |
| **M3** | Qué sería «Plus» (si C o D) | temas extra, historial completo, varias casas, exportar, estadísticas ampliadas…              | Solo extras; nada de lo que ya es gratis                                                                     |
| **M4** | Precio (si C o D)           | C: 4,99–9,99 € una vez · D: 1,99 €/mes o 14,99 €/año por hogar                                | En la media baja del mercado y siempre **por hogar**                                                         |
| **M5** | Forma legal                 | publicar como particular no comerciante · alta en Hacienda (y RETA si procede) · empresa      | **No comerciante mientras sea gratis**; asesor antes de cobrar                                               |
| **M6** | Cuenta de Play              | personal (12 probadores, 14 días) · organización (D-U-N-S)                                    | **Personal**                                                                                                 |
| **M7** | Ámbito                      | España · España + hispanohablantes · también inglés                                           | **España primero**; el resto, más adelante                                                                   |
| **M8** | Marketing de salida         | ASO · prensa · comunidades · creadores · ayuntamientos · anuncios                             | **ASO + comunidades** (para los probadores) **+ prensa** con la historia de app española sin anuncios        |
| **M9** | Marca                       | registrar «Hogarín» · no registrar de momento                                                 | Comprobar que está libre ahora; registrar solo si se publica                                                 |

**Ruta decidida**

1. Terminar la clave de firma y la Fase 5 de cumplimiento.
2. Ficha de Play (ASO), capturas y textos; prueba cerrada con 12 personas durante 14 días.
3. Publicar gratis, como no comerciante.
4. Medir 2–3 meses (el análisis de uso ya existe) y decidir entonces si añadir «Apoyar a Hogarín»
   (B) o «Plus» (C/D), con asesor fiscal antes de cobrar.

## Fuentes

- Precios: fichas de App Store y Google Play de Sweepy, Flatastic, Nipto y Accord;
  [Flatastic Premium](https://flatastic-app.com/en/premium); biblioteca de muros de pago de
  [Adapty (Tody)](https://adapty.io/paywall-library/tody/) y
  [(Sweepy)](https://adapty.io/paywall-library/sweepy/).
- Mercado: [La Moncloa — MeToca](https://www.lamoncloa.gob.es/serviciosdeprensa/notasprensa/igualdad/paginas/2023/070923-montero-reparto-tareas.aspx);
  [Euronews (2025)](https://es.euronews.com/2025/07/08/haces-casi-todo-en-casa-esta-app-te-ayuda-a-dividir-las-tareas);
  [CBS News (datos INE)](https://cbsnews.com/miami/news/do-men-shun-household-chores-spain-is-launching-an-app-to-find-out).
- Google Play: [comisiones de servicio](https://support.google.com/googleplay/android-developer/answer/112622);
  [cambios de 2026](https://android-developers.googleblog.com/2026/03/a-new-era-for-choice-and-openness.html);
  [impuestos en la UE](https://support.google.com/paymentscenter/answer/7161449);
  [requisito de prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465);
  [política de pagos](https://play.google.com/about/monetization-ads/payments);
  [AdMob y consentimiento en el EEE](https://support.google.com/admob/answer/13554116).
- Fiscalidad (orientativo, no oficial):
  [Xataka Android — declarar ventas de apps](https://www.xatakandroid.com/play-store/como-se-declaran-en-hacienda-la-venta-de-aplicaciones-en-google-play).
