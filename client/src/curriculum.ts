export type Lesson = {
  id: string;
  title: string;
  mins: number;
  free?: boolean;
  body: string[];
  prompt: string;
  practice: string;
};

export type Module = {
  id: string;
  title: string;
  tool: string;
  desc: string;
  lessons: Lesson[];
};

export const MODULES: Module[] = [
  {
    id: "m1",
    title: "Fundamentos: hablarle bien a cualquier IA",
    tool: "Todas",
    desc: "La base que sirve para Claude, ChatGPT, Grok y cualquier IA que salga mañana.",
    lessons: [
      {
        id: "m1l1", title: "Qué es la IA y qué puede (y no puede) hacer por ti", mins: 12, free: true,
        body: [
          "Una IA como Claude, ChatGPT o Grok es un asistente que entiende texto (y cada vez más: imágenes, voz y archivos) y responde en segundos. Sirve para escribir, resumir, explicar, planear, analizar y crear. No es una calculadora perfecta ni una fuente infalible: puede equivocarse con seguridad, por eso siempre revisas lo importante.",
          "Piensa en la IA como un empleado muy rápido y muy leído, pero nuevo: si le das instrucciones claras y contexto, trabaja excelente; si le pides «hazme algo bonito», te entrega algo genérico. Todo el curso se trata de darle buenas instrucciones.",
          "Regla de oro: la IA propone, tú decides. Nunca pegues contraseñas, datos bancarios ni información sensible de clientes en un chat.",
        ],
        prompt: "Actúa como mi asistente. Te voy a dar tareas de mi trabajo y quiero que me respondas claro, paso a paso y en español sencillo. Si algo no te queda claro, pregúntame antes de responder.",
        practice: "Abre cualquier IA gratuita y pídele que te explique un tema que no entiendas, como si tuvieras 12 años. Luego pídele lo mismo en tono formal. Compara.",
      },
      {
        id: "m1l2", title: "La fórmula del prompt perfecto: Rol + Tarea + Contexto + Formato", mins: 15, free: true,
        body: [
          "Un prompt es la instrucción que le das a la IA. La fórmula que funciona en todas: Rol (quién debe ser), Tarea (qué debe hacer), Contexto (tu situación, datos, ejemplos) y Formato (cómo quieres la respuesta: tabla, lista, correo, guion…).",
          "Ejemplo débil: «Hazme un anuncio». Ejemplo fuerte: «Actúa como publicista (rol). Escribe un anuncio de WhatsApp (tarea) para mi cafetería en Cancún, café de especialidad a $549 el kilo, envío a todo México (contexto). Máximo 5 líneas, con llamado a pedir por WhatsApp (formato)».",
          "Si la respuesta no te gusta, no empieces de cero: corrige en el mismo chat. «Más corto», «más formal», «dame 3 opciones», «quita lo exagerado». La IA recuerda la conversación.",
        ],
        prompt: "Actúa como [rol experto]. Tu tarea es [tarea concreta]. Contexto: [mi situación y datos]. Entrégalo en formato [tabla / lista / correo / guion], en tono [formal / cercano / vendedor] y con extensión [corta / detallada].",
        practice: "Toma una tarea real de tu semana y escríbela con la fórmula completa. Guárdala: será tu plantilla base.",
      },
      {
        id: "m1l3", title: "Errores que comete todo el mundo (y cómo evitarlos)", mins: 10, free: true,
        body: [
          "Error 1: pedir sin contexto y culpar a la IA. Error 2: creer todo sin verificar, sobre todo cifras, fechas y leyes. Error 3: pedir todo en un solo mensaje gigante; mejor paso a paso. Error 4: no darle ejemplos de cómo te gusta el resultado.",
          "Para datos que deben ser exactos, pide fuentes y verifica en la página oficial. Para cálculos importantes, pide que muestre el procedimiento y revísalo con calculadora o Excel.",
          "Truco profesional: termina tus prompts con «Antes de responder, dime si te falta algún dato» o «Hazme 3 preguntas para hacerlo mejor». La IA te pedirá justo lo que necesita.",
        ],
        prompt: "Quiero que me ayudes con [tarea]. Antes de hacerlo, hazme las preguntas que necesites para entregar un resultado excelente. Luego espera mis respuestas.",
        practice: "Repite tu prompt de la lección anterior agregando la frase de preguntas. Nota la diferencia en la calidad.",
      },
      {
        id: "m1l4", title: "Seguridad y privacidad: qué nunca compartir", mins: 8,
        body: [
          "Nunca compartas contraseñas, claves bancarias, códigos de verificación, ni datos personales de terceros. Para documentos de trabajo, borra nombres y cifras sensibles o usa datos de ejemplo.",
          "Revisa la configuración de privacidad de cada herramienta: muchas permiten desactivar que tus chats se usen para entrenar modelos. En cuentas de empresa, usa los planes empresariales cuando el trabajo lo exija.",
          "Y ojo con estafas: ninguna IA oficial te pedirá dinero por WhatsApp ni te mandará enlaces raros. Entra siempre escribiendo tú la dirección oficial.",
        ],
        prompt: "Revisa este texto y dime qué datos sensibles debería quitar antes de compartirlo con una IA o con un cliente: [pega el texto sin datos reales]",
        practice: "Entra a la configuración de tu IA favorita y localiza las opciones de privacidad y de historial.",
      },
    ],
  },
  {
    id: "m2",
    title: "Claude a fondo",
    tool: "Claude (Anthropic)",
    desc: "Documentos largos, escritura fina, análisis y proyectos completos.",
    lessons: [
      {
        id: "m2l1", title: "Por qué Claude brilla con documentos largos", mins: 12,
        body: [
          "Claude es especialmente fuerte leyendo y trabajando con textos largos: contratos, reportes, libros, manuales. Puedes subir un archivo extenso y pedirle resumen, puntos clave, riesgos o preguntas de examen.",
          "Su tono de escritura suele ser natural y cuidadoso, por eso muchos lo prefieren para correos delicados, propuestas y textos que deben sonar humanos.",
          "Flujo ganador: sube el documento, pide primero un resumen en 10 puntos, luego preguntas concretas citando la parte del texto que las respalda.",
        ],
        prompt: "Te subí un documento. Primero dame un resumen en 10 puntos. Después dime: 1) lo más importante que debo decidir, 2) riesgos o letras chicas, 3) qué preguntas debería hacer. Cita la parte del texto en cada respuesta.",
        practice: "Sube un PDF que tengas guardado y hazle las tres preguntas del prompt.",
      },
      {
        id: "m2l2", title: "Escribir y corregir como profesional con Claude", mins: 14,
        body: [
          "Para corregir, no pidas solo «corrige esto»: pide qué tipo de corrección. Ortografía, claridad, tono, brevedad o persuasión son trabajos distintos.",
          "Dale tu estilo con un ejemplo: «Así escribo yo: [ejemplo]. Ahora escribe esto en mi estilo». Claude imita muy bien el tono cuando tiene una muestra.",
          "Para textos importantes pide dos versiones: una segura y formal, otra cercana y directa. Tú eliges o combinas.",
        ],
        prompt: "Corrige este texto en 3 pasos: 1) ortografía y gramática, 2) claridad (frases cortas, sin rodeos), 3) tono profesional y amable. Al final dime qué cambiaste y por qué. Texto: [pega tu texto]",
        practice: "Corrige un correo real que vayas a enviar, usando los 3 pasos.",
      },
      {
        id: "m2l3", title: "Proyectos e instrucciones permanentes", mins: 12,
        body: [
          "Los proyectos de Claude te dejan guardar instrucciones y archivos de referencia para un tema: tu negocio, tu curso, tu cliente. Así no repites el contexto en cada chat.",
          "Escribe instrucciones de proyecto como si entrenaras a un empleado: quién eres, qué vendes, tu tono, qué nunca debe decir, formatos que usas.",
          "Un proyecto por área de tu vida: Trabajo, Negocio, Estudios, Personal. Cada uno con sus archivos clave.",
        ],
        prompt: "Instrucciones para mi proyecto: Soy [quién eres]. Mi objetivo es [objetivo]. Mi tono es [tono]. Nunca digas [lo que debe evitar]. Cuando te pida textos para clientes, entrégalos listos para copiar y pegar.",
        practice: "Crea tu primer proyecto con instrucciones y un archivo de referencia.",
      },
      {
        id: "m2l4", title: "Análisis, tablas y ayuda con código", mins: 14,
        body: [
          "Claude razona paso a paso muy bien: presupuestos, comparaciones, planes, pros y contras. Pídele que piense en voz alta y que separe hechos de suposiciones.",
          "También ayuda a crear páginas, calculadoras y herramientas sencillas describiendo lo que quieres, aunque no sepas programar. Describe el resultado, no el código.",
          "Para decidir mejor: «Dame 3 opciones con ventajas, desventajas, costo y riesgo. Al final recomienda una y explica por qué».",
        ],
        prompt: "Necesito decidir [decisión]. Dame 3 opciones en una tabla con ventajas, desventajas, costo aproximado y riesgo. Separa hechos de suposiciones y al final recomienda una opción con tus razones.",
        practice: "Pide a Claude que te ayude con una decisión real que tengas pendiente.",
      },
    ],
  },
  {
    id: "m3",
    title: "ChatGPT a fondo",
    tool: "ChatGPT (OpenAI)",
    desc: "Voz, imágenes, datos, estudio y asistentes personalizados.",
    lessons: [
      {
        id: "m3l1", title: "ChatGPT como asistente de todos los días", mins: 12,
        body: [
          "ChatGPT es el asistente más versátil para el día a día: conversa por voz, crea imágenes, analiza fotos y archivos, y ayuda con tareas de oficina y estudio.",
          "Usa la voz para practicar idiomas, ensayar una presentación o pensar en voz alta manejando. Pídele que te corrija y te haga preguntas.",
          "Configura las instrucciones personalizadas: tu nombre, tu trabajo, cómo quieres las respuestas. Ahorras repetirlo en cada chat.",
        ],
        prompt: "Quiero practicar inglés hablado. Conversa conmigo en inglés sencillo, corrígeme con amabilidad después de cada respuesta y hazme preguntas de la vida diaria. Empecemos.",
        practice: "Ten una conversación por voz de 5 minutos practicando algo útil para ti.",
      },
      {
        id: "m3l2", title: "Datos y Excel con ChatGPT", mins: 14,
        body: [
          "Sube una tabla o archivo y pide análisis: totales, promedios, productos más vendidos, meses flojos. Pide gráficas y conclusiones en lenguaje sencillo.",
          "También escribe fórmulas de Excel y Google Sheets explicando qué quieres: «Quiero sumar solo las ventas de marzo del vendedor Juan». Te da la fórmula y te la explica.",
          "Verifica siempre los números importantes: pide el procedimiento y compáralo con una suma manual de control.",
        ],
        prompt: "Te subí una tabla de ventas. Dime: 1) total y promedio, 2) los 5 productos más vendidos, 3) el mes más flojo y posibles razones, 4) 3 acciones concretas para vender más. Muestra cómo calculaste cada cifra.",
        practice: "Sube una tabla tuya (o inventa 20 filas de ejemplo) y pide el análisis completo.",
      },
      {
        id: "m3l3", title: "Estudiar y aprender cualquier tema", mins: 12,
        body: [
          "Pide un plan de estudio por días según tu nivel y tu tiempo, con ejercicios y mini exámenes. La IA puede ser tu tutor paciente a cualquier hora.",
          "Método que funciona: pide explicación sencilla, luego un ejemplo, luego que te pregunte a ti. Enseñar de vuelta es donde se aprende.",
          "Sube tus apuntes o el temario y pide preguntas tipo examen con respuestas explicadas.",
        ],
        prompt: "Actúa como mi tutor de [tema]. Mi nivel es [principiante/intermedio] y tengo [30 minutos] al día. Hazme un plan de 14 días. Hoy empieza con la lección 1: explicación sencilla, un ejemplo y 3 preguntas para mí.",
        practice: "Inicia hoy la lección 1 de algo que quieras aprender.",
      },
      {
        id: "m3l4", title: "Asistentes personalizados para tu trabajo", mins: 12,
        body: [
          "Puedes crear asistentes con instrucciones fijas para tareas repetidas: responder clientes, redactar cotizaciones, crear contenido, revisar textos.",
          "La receta: rol claro, reglas de tu negocio (precios, horarios, políticas), tono y ejemplos de respuestas buenas.",
          "Empieza con un solo asistente para tu tarea más repetida. Mide cuánto tiempo te ahorra en una semana.",
        ],
        prompt: "Actúa como asistente de atención de [mi negocio]. Reglas: [precios, horarios, políticas]. Tono: amable y breve. Si te preguntan algo fuera de estas reglas, responde que lo confirmas y pides su WhatsApp. Ejemplo de buena respuesta: [ejemplo]",
        practice: "Escribe las reglas de tu negocio en una lista y crea tu primer asistente.",
      },
    ],
  },
  {
    id: "m4",
    title: "Grok y la información en tiempo real",
    tool: "Grok (xAI)",
    desc: "Tendencias, noticias del momento e imágenes con estilo directo.",
    lessons: [
      {
        id: "m4l1", title: "Para qué sirve Grok: el pulso de X en vivo", mins: 10,
        body: [
          "Grok está conectado al ambiente de X (antes Twitter), así que es útil para saber de qué se está hablando ahora: tendencias, reacciones, memes y noticias en desarrollo.",
          "Úsalo para monitorear tu marca, tu competencia o un tema de tu giro: qué dice la gente, qué se queja, qué celebra.",
          "Como todo lo que viene de redes, verifica antes de compartir: en tiempo real también viajan rumores.",
        ],
        prompt: "Resume de qué se está hablando hoy sobre [tema o marca]: opiniones a favor, en contra y los datos concretos que se mencionan. Separa hechos confirmados de rumores.",
        practice: "Pregunta por un tema de tu giro y revisa si hay una oportunidad de contenido o de venta.",
      },
      {
        id: "m4l2", title: "Imágenes y contenido rápido con Grok", mins: 12,
        body: [
          "Grok genera imágenes desde texto, útil para ideas rápidas de contenido, portadas y conceptos visuales para redes.",
          "Describe la imagen como a un fotógrafo: sujeto, lugar, luz, estilo, colores y qué no debe aparecer. Pide variaciones y elige.",
          "No uses imágenes de personas reales ni logos de marcas para vender: te puede meter en problemas. Crea conceptos propios.",
        ],
        prompt: "Crea una imagen: [sujeto] en [lugar], luz [tipo de luz], estilo [fotográfico / ilustración], colores [paleta], sin texto y sin logos. Formato vertical para redes sociales.",
        practice: "Genera 3 conceptos de imagen para tu negocio o proyecto y guarda el mejor.",
      },
      {
        id: "m4l3", title: "Verificar noticias y detectar exageraciones", mins: 10,
        body: [
          "Cuando veas una noticia fuerte, pide a la IA: qué se sabe, qué no se sabe, quién lo afirma y qué fuentes lo confirman. Eso baja el ruido en minutos.",
          "Cruza siempre dos fuentes distintas antes de reenviar algo a clientes o familia. La velocidad no vale una vergüenza.",
          "Para temas de dinero, salud o leyes, la IA orienta, pero la decisión se confirma con un profesional o la fuente oficial.",
        ],
        prompt: "Sobre esta noticia: [pega el texto o enlace]. Dime qué está confirmado, qué es rumor, quiénes son las fuentes y qué debería verificar antes de compartirla.",
        practice: "Verifica una noticia que te haya llegado esta semana por WhatsApp.",
      },
      {
        id: "m4l4", title: "Cuándo usar Grok y cuándo otra IA", mins: 8,
        body: [
          "Grok: tendencias, reacción social, contenido rápido y tono directo. Claude: documentos largos y escritura fina. ChatGPT: versatilidad, voz, datos y estudio.",
          "No necesitas pagar todas. Empieza con una principal y usa las versiones gratuitas de las demás para tareas puntuales.",
          "En el módulo siguiente comparas Gemini, Copilot y Perplexity para cerrar el mapa completo.",
        ],
        prompt: "Tengo estas tareas: [lista]. Para cada una dime qué IA me conviene más (Claude, ChatGPT, Grok, Gemini, Copilot o Perplexity) y por qué, en una tabla breve.",
        practice: "Haz tu lista de tareas semanales y asigna una IA a cada una.",
      },
    ],
  },
  {
    id: "m5",
    title: "Gemini, Copilot, Perplexity y el resto del mapa",
    tool: "Gemini · Copilot · Perplexity",
    desc: "Google, Office e investigación con fuentes, para elegir sin gastar de más.",
    lessons: [
      {
        id: "m5l1", title: "Gemini: la IA de Google en tu correo y documentos", mins: 12,
        body: [
          "Gemini vive dentro del mundo Google: Gmail, Docs, Sheets, Drive y Android. Brilla resumiendo correos largos, redactando en Docs y buscando en tus archivos.",
          "Si tu trabajo ya está en Google, Gemini te ahorra copiar y pegar entre aplicaciones.",
          "Pruébalo con tu bandeja: resume el hilo más largo de la semana y redacta la respuesta en tu tono.",
        ],
        prompt: "Resume este hilo de correos en 5 puntos: qué se decidió, qué falta y qué me toca a mí. Luego redacta una respuesta breve y profesional confirmando los acuerdos.",
        practice: "Resume un hilo real de tu correo y envía la respuesta redactada (revísala antes).",
      },
      {
        id: "m5l2", title: "Copilot: IA dentro de Word, Excel y PowerPoint", mins: 12,
        body: [
          "Copilot trabaja dentro de Microsoft 365: redacta en Word, analiza en Excel, arma presentaciones en PowerPoint y resume reuniones en Teams.",
          "En Excel pide en palabras lo que quieres ver: «muestra las ventas por mes en una gráfica» o «encuentra los clientes que bajaron sus compras».",
          "Si tu empresa usa Office, Copilot puede ser la IA que más tiempo te ahorre sin cambiar de herramientas.",
        ],
        prompt: "Con estos datos de Excel, crea un resumen para mi jefe: resultados del mes, comparación con el mes anterior, 3 hallazgos y 3 recomendaciones. Formato de una página.",
        practice: "Abre una hoja tuya y pide un resumen ejecutivo con este prompt.",
      },
      {
        id: "m5l3", title: "Perplexity: investigar con fuentes citadas", mins: 10,
        body: [
          "Perplexity responde buscando en la web y citando fuentes, ideal para investigar precios, proveedores, trámites y temas donde necesitas respaldo.",
          "Pide comparaciones con tabla y fuentes: «compara estas 3 opciones con precio, ventajas y enlaces». Verifica abriendo las fuentes.",
          "Es tu investigador; Claude y ChatGPT son tus redactores. Combinarlos es el flujo profesional.",
        ],
        prompt: "Investiga [tema] en México. Dame una comparación en tabla con opciones, precios aproximados, ventajas y desventajas, citando la fuente de cada dato.",
        practice: "Investiga algo que vayas a comprar y compara 3 opciones con fuentes.",
      },
      {
        id: "m5l4", title: "Cómo elegir (y no pagar de más)", mins: 10,
        body: [
          "Primero define tu tarea principal: escribir documentos (Claude), todo en uno y voz (ChatGPT), tendencias (Grok), Google (Gemini), Office (Copilot), investigar (Perplexity).",
          "Usa las versiones gratuitas dos semanas con tareas reales. Paga solo la que te ahorre tiempo medible cada semana.",
          "Los planes y precios cambian seguido: verifica siempre en la página oficial antes de pagar.",
        ],
        prompt: "Mi trabajo es [describe tu trabajo] y mis tareas repetidas son [lista]. Recomiéndame una IA principal y una gratuita de apoyo, explicando qué haría con cada una y cuánto tiempo ahorraría.",
        practice: "Escribe tu combinación elegida y úsala una semana completa.",
      },
    ],
  },
  {
    id: "m6",
    title: "IA para trabajar, vender y hacer crecer tu negocio",
    tool: "Aplicación práctica",
    desc: "Donde el curso se paga solo: oficina, marketing, ventas y atención a clientes.",
    lessons: [
      {
        id: "m6l1", title: "Correos, propuestas y documentos en minutos", mins: 14,
        body: [
          "Plantilla de correo difícil: contexto, qué quieres lograr, tono y extensión. La IA redacta; tú ajustas dos líneas y envías.",
          "Para propuestas comerciales: problema del cliente, tu solución, beneficios, precio y siguiente paso. Pide que lo escriba desde el punto de vista del cliente.",
          "Guarda tus mejores prompts como plantillas con huecos [así]. En un mes tendrás tu propia caja de herramientas.",
        ],
        prompt: "Redacta un correo para [destinatario]. Contexto: [situación]. Objetivo: [qué quiero lograr]. Tono: profesional y cercano. Máximo 120 palabras, con asunto claro y un solo llamado a la acción.",
        practice: "Redacta con IA el correo que has estado posponiendo.",
      },
      {
        id: "m6l2", title: "Marketing y redes sociales sin quedarte en blanco", mins: 14,
        body: [
          "Pide un calendario de contenido de 2 semanas para tu giro: temas, formato (reel, foto, historia), gancho inicial y llamado a la acción.",
          "El gancho manda: pide 10 primeras líneas distintas para el mismo tema y elige la más fuerte. Luego desarrolla el guion.",
          "Reutiliza: un buen texto se convierte en guion de video, historia, correo y mensaje de WhatsApp. Pide las 4 versiones en un solo prompt.",
        ],
        prompt: "Actúa como estratega de contenido para [mi negocio] en [ciudad]. Dame un calendario de 14 días: tema, formato, gancho de la primera línea y llamado a la acción. Público: [describe a tu cliente].",
        practice: "Genera tu calendario de 14 días y publica la primera pieza hoy.",
      },
      {
        id: "m6l3", title: "Ventas y atención a clientes por WhatsApp", mins: 14,
        body: [
          "Crea respuestas modelo para las 10 preguntas que más te hacen: precio, envío, horarios, garantía, formas de pago. La IA las redacta en tu tono; tú las guardas como respuestas rápidas.",
          "Para objeciones («está caro», «lo pienso»), pide respuestas que no presionen: reconocer, aportar valor y dejar puerta abierta.",
          "Nunca prometas con IA lo que no cumples: precios, tiempos y garantías los defines tú.",
        ],
        prompt: "Para mi negocio [describe], redacta respuestas breves y amables de WhatsApp para: precio, envío, formas de pago, horario, garantía y la objeción «está caro». Tono cercano, sin presionar, cada una con una pregunta para seguir la conversación.",
        practice: "Guarda tus 6 respuestas modelo en WhatsApp Business como respuestas rápidas.",
      },
      {
        id: "m6l4", title: "Reportes, juntas y organización personal", mins: 12,
        body: [
          "Pega tus notas desordenadas y pide: acuerdos, responsables y fechas en tabla. De la junta al seguimiento en un minuto.",
          "Para tu semana: vacía todo lo que traes en la cabeza y pide un plan por días con prioridades y tiempos estimados.",
          "Cierra el día pidiendo un resumen de lo avanzado y las 3 prioridades de mañana. Constancia pequeña, resultado grande.",
        ],
        prompt: "Estas son mis notas de la junta: [pega tus notas]. Entrégame: 1) acuerdos en tabla con responsable y fecha, 2) temas pendientes, 3) un mensaje breve para enviar el resumen al equipo.",
        practice: "Procesa tus notas más recientes con este prompt.",
      },
    ],
  },
  {
    id: "m7",
    title: "Imágenes, video, voz y diseño con IA",
    tool: "Creación de contenido",
    desc: "Piezas visuales y audiovisuales para tu marca sin contratar un estudio.",
    lessons: [
      {
        id: "m7l1", title: "Imágenes que venden: describir como fotógrafo", mins: 14,
        body: [
          "La calidad de una imagen de IA depende de tu descripción: sujeto, acción, lugar, luz, estilo, colores, formato y qué evitar.",
          "Para productos, describe la escena de uso, no solo el producto: la gente compra el momento, no el objeto.",
          "Pide variaciones del mismo concepto y elige. Revisa manos, textos y detalles antes de publicar.",
        ],
        prompt: "Imagen publicitaria: [producto] en [escena de uso], luz natural de mañana, estilo fotográfico realista, colores cálidos, espacio libre arriba para texto, sin letras ni logos, formato vertical.",
        practice: "Crea la imagen de tu producto o servicio estrella en 3 variaciones.",
      },
      {
        id: "m7l2", title: "Video corto con IA: guion, voz y edición", mins: 14,
        body: [
          "El video que vende sigue una estructura: gancho en 3 segundos, problema, solución, prueba y llamado a la acción. La IA escribe el guion; tú grabas o generas las escenas.",
          "Pide el guion por segundos con texto en pantalla y qué se ve en cada parte. Así grabas sin improvisar.",
          "Herramientas de video con IA generan clips desde texto o foto; úsalos para fondos y escenas de apoyo, y pon tu cara o tu producto real como protagonista.",
        ],
        prompt: "Escribe un guion de video de 30 segundos para vender [producto] a [público]. Formato tabla: segundo, qué se ve, qué se dice, texto en pantalla. Gancho fuerte en los primeros 3 segundos y cierre con llamado a pedir por WhatsApp.",
        practice: "Graba o arma tu primer video de 30 segundos con el guion generado.",
      },
      {
        id: "m7l3", title: "Voz, música y presentaciones", mins: 12,
        body: [
          "Las voces de IA sirven para narrar videos, crear audioguías y practicar pronunciación. Escribe el texto como se habla: frases cortas y pausas marcadas.",
          "Para presentaciones: pide primero el esquema (título y idea por lámina), luego el contenido. Una idea por lámina, texto mínimo.",
          "Declara cuando un contenido sea generado o asistido por IA si la plataforma o tu cliente lo pide: transparencia que genera confianza.",
        ],
        prompt: "Convierte este texto en guion para voz en off: frases cortas, lenguaje hablado, pausas con puntos suspensivos y énfasis en las palabras clave entre asteriscos. Texto: [pega tu texto]",
        practice: "Narra un video tuyo con voz de IA y compáralo con tu voz real.",
      },
      {
        id: "m7l4", title: "Tu kit visual de marca en una tarde", mins: 12,
        body: [
          "Define tu paleta (2-3 colores), tu tipografía y tu estilo de imagen. Pide a la IA que aplique ese estilo en cada pieza para que tu marca se reconozca.",
          "Crea plantillas reutilizables: portada, oferta, testimonio, consejo. Cambias el texto, no el diseño.",
          "Guarda todo en una carpeta de marca: logos, colores, plantillas y prompts que funcionaron.",
        ],
        prompt: "Ayúdame a definir el estilo visual de mi marca [nombre y giro]: paleta de 3 colores con códigos, tipografía recomendada, estilo de imágenes y 4 plantillas de publicación. Público: [describe]. Tono: [serio / cercano / juvenil].",
        practice: "Arma tu carpeta de marca con paleta, plantillas y tus mejores prompts.",
      },
    ],
  },
  {
    id: "m8",
    title: "Automatiza, ofrece servicios y proyecto final",
    tool: "Nivel pro",
    desc: "Convertir lo aprendido en tiempo libre o en ingresos.",
    lessons: [
      {
        id: "m8l1", title: "Automatiza tus tareas repetidas", mins: 14,
        body: [
          "Haz tu lista de tareas repetidas de la semana y marca cuáles son de texto, datos o contenido: esas se automatizan o se aceleran con IA.",
          "Empieza simple: plantillas de prompts + respuestas rápidas + un asistente personalizado. Después explora conectores y automatizaciones entre aplicaciones.",
          "Mide: anota cuánto tardabas antes y cuánto ahora. Ese número justifica tu suscripción y tu precio si vendes el servicio.",
        ],
        prompt: "Estas son mis tareas repetidas: [lista]. Para cada una dime cómo acelerarla con IA, qué herramienta usar y el prompt o plantilla exacta que debería guardar.",
        practice: "Automatiza hoy tu tarea más repetida con una plantilla guardada.",
      },
      {
        id: "m8l2", title: "Servicios que puedes vender con IA", mins: 14,
        body: [
          "Negocios locales pagan por: contenido para redes, respuestas de WhatsApp, descripciones de productos, menús y catálogos, correos y cotizaciones, imágenes publicitarias.",
          "Vende el resultado, no la herramienta: «30 publicaciones al mes listas» vale más que «uso IA». Empieza con un cliente y un paquete claro.",
          "Entrega con revisión humana siempre: tu criterio y tu trato son lo que el cliente compra.",
        ],
        prompt: "Actúa como asesor de negocios. Quiero ofrecer servicios con IA a negocios locales de [giro]. Dame 3 paquetes con nombre, qué incluye, precio sugerido en pesos y un mensaje de WhatsApp para ofrecerlo sin sonar vendedor agresivo.",
        practice: "Elige un paquete y ofrécelo a un negocio que conozcas esta semana.",
      },
      {
        id: "m8l3", title: "Ética y reglas del juego", mins: 10,
        body: [
          "No uses IA para engañar: reseñas falsas, suplantar personas, copiar obras ajenas o prometer resultados imposibles destruyen tu reputación y pueden ser delito.",
          "Cuida datos de clientes, pide permiso para usar fotos y testimonios, y declara el uso de IA cuando corresponda.",
          "La IA amplifica lo que ya eres: si eres serio y cumples, te hace más rápido y más profesional.",
        ],
        prompt: "Revisa esta publicación que quiero hacer y dime si hay algo engañoso, exagerado o que deba declarar sobre el uso de IA. Sugiere la versión honesta y atractiva: [pega tu texto]",
        practice: "Pasa tu última publicación por esta revisión.",
      },
      {
        id: "m8l4", title: "Proyecto final y diploma", mins: 20,
        body: [
          "Tu proyecto final: elige un caso real (tu trabajo o tu negocio) y resuélvelo usando al menos 3 herramientas del curso. Documenta qué pediste, qué obtuviste y qué corregiste.",
          "Ejemplos: calendario de contenido de un mes, kit de respuestas de WhatsApp, análisis de tus ventas, presentación de tu proyecto o tu primer paquete de servicios.",
          "Al completar todas las lecciones podrás descargar tu diploma del curso. Guárdalo y compártelo: es prueba de que dominas las herramientas del momento.",
        ],
        prompt: "Ayúdame a planear mi proyecto final del curso de IA. Mi caso es [describe]. Dame un plan paso a paso usando Claude, ChatGPT y una tercera herramienta, con entregables concretos por día.",
        practice: "Termina tu proyecto final y marca esta lección como completada para descargar tu diploma.",
      },
    ],
  },
];

export const ALL_LESSONS = MODULES.flatMap((m) => m.lessons);

export type PromptItem = { cat: string; title: string; text: string; free?: boolean };

export const PROMPT_LIBRARY: PromptItem[] = [
  { cat: "Oficina", title: "Correo difícil", free: true, text: "Redacta un correo para [destinatario]. Contexto: [situación]. Objetivo: [qué quiero lograr]. Tono profesional y cercano, máximo 120 palabras, asunto claro y un solo llamado a la acción." },
  { cat: "Oficina", title: "Resumen de junta", free: true, text: "Estas son mis notas: [pega]. Entrégame acuerdos en tabla con responsable y fecha, temas pendientes y un mensaje breve de resumen para el equipo." },
  { cat: "Ventas", title: "Respuesta a «está caro»", free: true, text: "Un cliente me dijo que [producto] está caro. Dame 3 respuestas breves de WhatsApp que reconozcan, expliquen el valor sin presionar y dejen la puerta abierta." },
  { cat: "Ventas", title: "Descripción de producto", text: "Escribe la descripción de venta de [producto] para [público]: beneficio principal en la primera línea, 4 ventajas en lista, prueba o garantía y llamado a pedir por WhatsApp." },
  { cat: "Redes sociales", title: "Calendario de contenido", text: "Calendario de 14 días para [negocio] en [ciudad]: tema, formato, gancho de primera línea y llamado a la acción. Público: [describe]." },
  { cat: "Redes sociales", title: "10 ganchos", free: true, text: "Dame 10 primeras líneas (ganchos) distintas para un video sobre [tema] dirigido a [público]. Cortas, curiosas y sin exagerar." },
  { cat: "Redes sociales", title: "Guion de reel 30s", text: "Guion de 30 segundos para vender [producto]: tabla con segundo, qué se ve, qué se dice y texto en pantalla. Gancho en 3 segundos y cierre con WhatsApp." },
  { cat: "Estudio", title: "Tutor personal", free: true, text: "Actúa como mi tutor de [tema]. Nivel [principiante], [30 min] al día. Plan de 14 días y hoy la lección 1 con ejemplo y 3 preguntas para mí." },
  { cat: "Estudio", title: "Examen de práctica", text: "Con este temario [pega], hazme un examen de 10 preguntas de opción múltiple. No des las respuestas hasta que yo conteste; luego corrige explicando." },
  { cat: "Negocios", title: "Análisis de ventas", text: "Te subí mi tabla de ventas. Dime total, promedio, 5 productos top, mes más flojo con posibles razones y 3 acciones para vender más. Muestra los cálculos." },
  { cat: "Negocios", title: "Cotización profesional", text: "Redacta una cotización para [cliente]: servicio [describe], precio [$], incluye [lista], vigencia [días], forma de pago [describe] y siguiente paso. Tono profesional." },
  { cat: "Negocios", title: "Ideas para vender más", free: true, text: "Mi negocio es [describe] en [ciudad] y vendo [producto] a [público]. Dame 10 ideas concretas y baratas para vender más este mes, ordenadas por impacto." },
  { cat: "Personal", title: "Plan de semana", text: "Esto traigo en la cabeza: [vacía todo]. Ordénalo en un plan por días con prioridades, tiempos estimados y qué puedo delegar o posponer." },
  { cat: "Personal", title: "Explicar como a un niño", text: "Explícame [tema] como si tuviera 12 años, con un ejemplo de la vida diaria. Luego dime la versión técnica en 3 líneas." },
  { cat: "Imágenes", title: "Foto publicitaria", text: "Imagen publicitaria: [producto] en [escena], luz natural, estilo fotográfico realista, colores cálidos, espacio arriba para texto, sin letras ni logos, vertical." },
  { cat: "Imágenes", title: "Portada de curso", text: "Ilustración editorial para portada sobre [tema]: composición limpia, colores [paleta], sin texto ni logos, espacio libre en la parte superior." },
  { cat: "Datos", title: "Fórmula de Excel", text: "En Excel quiero [describe el cálculo] con datos en [columnas]. Dame la fórmula exacta y explícame cada parte en lenguaje sencillo." },
  { cat: "Datos", title: "Comparar opciones", text: "Compara [opción A] contra [opción B] para [uso] en una tabla: precio, ventajas, desventajas y para quién conviene cada una. Recomienda una al final." },
];

export const COMPARATOR = [
  { tool: "Claude", best: "Documentos largos, escritura fina, análisis", use: "Contratos, propuestas, correos delicados, proyectos", note: "Tono natural y cuidadoso" },
  { tool: "ChatGPT", best: "Versatilidad: voz, imágenes, datos, estudio", use: "Día a día, Excel, aprender, asistentes", note: "El más completo para empezar" },
  { tool: "Grok", best: "Tendencias y reacción en tiempo real", use: "Monitorear temas, contenido rápido, imágenes", note: "Conectado al ambiente de X" },
  { tool: "Gemini", best: "Mundo Google: Gmail, Docs, Drive", use: "Correos, documentos y archivos de Google", note: "Ideal si ya vives en Google" },
  { tool: "Copilot", best: "Microsoft 365: Word, Excel, PowerPoint", use: "Oficina corporativa y presentaciones", note: "Ideal si tu empresa usa Office" },
  { tool: "Perplexity", best: "Investigar con fuentes citadas", use: "Precios, proveedores, trámites, comparaciones", note: "Tu investigador con respaldo" },
];
