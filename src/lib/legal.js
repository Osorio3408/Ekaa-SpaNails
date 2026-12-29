// Términos y Condiciones y Política de Tratamiento de Datos Personales.
// Los valores (nombre, plazos, minutos, abono…) salen de Ajustes para que el texto
// siempre coincida con lo que la app aplica.
//
// IMPORTANTE: si cambias el contenido de fondo de estos documentos, sube TERMS_VERSION
// y LEGAL_UPDATED. Cada cita guarda la versión que la clienta aceptó.

export const TERMS_VERSION = "1.1";
export const LEGAL_UPDATED = "29 de diciembre de 2026";

const cop = (n) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n || 0);
const hrs = (n) => (n === 1 ? "1 hora" : `${n} horas`);

// Datos del prestador con respaldo si aún no se han llenado en Ajustes
function who(s) {
  return {
    brand: s.salonName || "el estudio",
    holder: s.legalName || s.salonName || "el titular del estudio",
    id: s.legalId ? ` identificado(a) con ${s.legalId}` : "",
    address: s.address || "la dirección informada en este sitio web",
    phone: s.whatsapp ? `+${s.whatsapp}` : "el WhatsApp informado en este sitio web",
    email: s.legalEmail || "",
    contact: [s.whatsapp ? `WhatsApp +${s.whatsapp}` : null, s.legalEmail ? `correo ${s.legalEmail}` : null].filter(Boolean).join(" o ") ||
      "los canales de contacto publicados en este sitio web",
  };
}

// ---------------------------------------------------------------------------
// TÉRMINOS Y CONDICIONES
// ---------------------------------------------------------------------------
// Quita líneas vacías (condiciones apagadas en Ajustes) y numera las secciones en orden.
function tidy(sections) {
  const clean = (x) => (Array.isArray(x) ? x.filter(Boolean).map(clean) : x);
  return sections.map((sec, i) => ({
    title: sec.title.replace(/^\d+[A-Z]?\.\s*/, `${i + 1}. `),
    body: clean(sec.body).filter((x) => !(Array.isArray(x) && x.length === 0)),
  }));
}

export function termsSections(s) {
  return tidy(rawTerms(s));
}

function rawTerms(s) {
  const w = who(s);
  const cancel = s.cancelLimitHrs ?? 12;
  const tol = s.lateToleranceMin ?? 10;
  const noShow = s.noShowMin ?? 20;
  const warranty = s.warrantyDays ?? 5;
  const proof = s.proofHours ?? 6;
  const deposit = s.depositAmount > 0 ? `de ${cop(s.depositAmount)}` : "informado al momento de reservar";
  const maxPending = s.maxPendingPerPhone ?? 2;
  const maxResched = s.maxReschedules ?? 1;
  const noShowBlock = s.noShowBlockCount ?? 2;
  const times = (n) => (n === 1 ? "una (1) vez" : `${n} veces`);

  return [
    {
      title: "1. Identificación del prestador",
      body: [
        `Estos Términos y Condiciones regulan la reserva y prestación de los servicios de ${w.brand}, establecimiento de propiedad de ${w.holder}${w.id}, ubicado en ${w.address}. Canales de atención: ${w.contact}.`,
        `En este documento, "${w.brand}", "el estudio", "nosotros" o "nuestro" se refieren al prestador del servicio. "La clienta", "usted" o "tú" se refieren a la persona que reserva o recibe el servicio.`,
      ],
    },
    {
      title: "2. Aceptación",
      body: [
        "Al marcar la casilla de aceptación y confirmar una reserva, declaras que leíste, entendiste y aceptas estos Términos y la Política de Tratamiento de Datos Personales. Esta aceptación electrónica tiene plena validez de acuerdo con la Ley 527 de 1999.",
        "La versión aceptada y la fecha y hora de aceptación quedan registradas con tu cita. La versión vigente siempre está publicada en este sitio web.",
        "Si no estás de acuerdo con alguna condición, no realices la reserva y escríbenos para resolver tus dudas antes de agendar.",
      ],
    },
    {
      title: "3. Capacidad y menores de edad",
      body: [
        "Para reservar debes ser mayor de 18 años. Las personas menores de edad pueden recibir servicios únicamente si la reserva la hace su madre, padre o representante legal, quien acepta estos Términos en su nombre y debe acompañarla durante el servicio, o autorizarlo expresamente por escrito.",
      ],
    },
    {
      title: "4. Servicios, precios e información",
      body: [
        "La descripción, duración aproximada y precio de cada servicio se publican en este sitio. Los precios están en pesos colombianos e incluyen los impuestos aplicables.",
        "El precio publicado corresponde al servicio base. Pueden tener un costo adicional, que siempre se informará y acordará contigo antes de empezar:",
        [
          "Diseños, decoraciones, piedras, efectos o técnicas que no estén incluidos en el servicio reservado.",
          "Largos o formas especiales.",
          "Retiro de material aplicado en otro establecimiento.",
          "Reparación de uñas quebradas o levantadas que no estén cubiertas por nuestra garantía.",
        ],
        "El precio que respetamos es el vigente al momento de tu reserva, aunque cambie después.",
        "Las duraciones son aproximadas. Pueden variar según el estado de tus uñas y la complejidad del diseño, sin que esto genere un costo adicional por tiempo.",
      ],
    },
    {
      title: "5. Reserva de citas",
      body: [
        "Las citas se reservan en este sitio web o por los canales de atención. El sistema solo muestra los horarios disponibles según la duración del servicio elegido.",
        "Una reserva hecha en línea queda en estado \"pendiente\" hasta que el estudio la confirme. Es posible que la confirmación esté sujeta al pago del abono, según el numeral 6.",
        [
          "Cada reserva corresponde a una sola persona y a los servicios elegidos. Si quieres agregar servicios o personas, avísanos antes para verificar el tiempo disponible.",
          "Debes registrar datos verdaderos, en especial tu nombre y un celular con WhatsApp, porque por ese medio te enviaremos la confirmación y los recordatorios.",
          "Recibirás un enlace personal para consultar, reprogramar o cancelar tu cita, guardarla en tu calendario y enviarnos el comprobante del abono o una foto de referencia del diseño. No lo compartas: quien tenga el enlace puede modificar la reserva.",
          maxPending > 0
            ? `Cada número de celular puede tener hasta ${maxPending} ${maxPending === 1 ? "cita pendiente" : "citas pendientes"} de confirmar a la vez. Para reservar más, escríbenos por WhatsApp.`
            : null,
          "Entre una cita y otra el estudio puede reservar unos minutos para limpieza y desinfección. Por eso algunos horarios pueden no aparecer disponibles aunque parezcan libres.",
          "Si no encuentras el horario que quieres, puedes anotarte en la lista de espera. Anotarte no garantiza un cupo: si se libera un espacio, te escribiremos por WhatsApp.",
          "El estudio podrá cancelar reservas con datos falsos, duplicadas, hechas para bloquear horarios o que no cumplan estos Términos, avisando a la clienta cuando sea posible.",
        ],
      ],
    },
    {
      title: "6. Abono o anticipo",
      body: [
        `Para confirmar la cita, el estudio puede solicitar un abono ${deposit}, que se paga por transferencia a las cuentas o llaves informadas en este sitio y en el enlace de tu cita. El estudio nunca te pedirá claves, códigos de verificación ni datos de tus tarjetas.`,
        s.autoExpirePending === false
          ? `Debes enviar el comprobante, desde el enlace de tu cita o por WhatsApp, dentro de las ${hrs(proof)} siguientes a la reserva. Si no se recibe en ese plazo, el estudio podrá liberar el horario para otra clienta, avisándote previamente.`
          : `Debes enviar el comprobante, desde el enlace de tu cita o por WhatsApp, dentro de las ${hrs(proof)} siguientes a la reserva. Si en ese plazo la cita no ha sido confirmada, el sistema la cancela automáticamente y libera el horario para otra clienta. Si ya pagaste y la cita se canceló por este motivo, escríbenos y lo solucionamos.`,
        "El abono se descuenta del valor total del servicio el día de la cita. No genera intereses.",
        "El abono es una garantía de que asistirás a la cita reservada para ti. Tiene la naturaleza de arras de retractación según el artículo 866 del Código de Comercio: si no asistes o cancelas fuera del plazo previsto en el numeral 7, lo pierdes en los casos y condiciones previstos en estos Términos. Esto compensa el horario que se bloqueó para ti y que no pudo ofrecerse a otra clienta.",
      ],
    },
    {
      title: "7. Cancelación y reprogramación por parte de la clienta",
      body: [
        `Puedes cancelar o reprogramar desde el enlace de tu cita o por WhatsApp. La anticipación se cuenta desde la hora de inicio de la cita.`,
        `Con al menos ${hrs(cancel)} de anticipación:`,
        [
          "Puedes reprogramar sin costo, sujeto a disponibilidad. El abono se traslada completo a la nueva cita.",
          `${maxResched > 0 ? `Desde el enlace de tu cita puedes reprogramar ${times(maxResched)}.` : "Las reprogramaciones se solicitan por WhatsApp."} El traslado del abono aplica para una nueva fecha dentro de los 30 días calendario siguientes. Si necesitas otro cambio, escríbenos por WhatsApp: se tratará como una cancelación tardía, salvo que el estudio acepte un nuevo traslado.`,
          "Si prefieres no reprogramar, puedes pedir la devolución del abono, que se hará en un plazo máximo de 15 días hábiles a la cuenta que nos indiques.",
        ],
        `Con menos de ${hrs(cancel)} de anticipación:`,
        [
          "La cancelación se considera tardía. El abono no se devuelve ni se traslada a otra cita.",
          "Si en lugar de cancelar quieres reprogramar, se tratará como una cita nueva y podrá requerir un nuevo abono.",
        ],
        "Fuerza mayor o caso fortuito: si no puedes asistir por una situación grave e imprevisible, como una emergencia médica tuya o de un familiar cercano, avísanos lo antes posible y, si es posible, con soporte. El estudio evaluará cada caso de buena fe y podrá trasladar el abono como excepción.",
      ],
    },
    {
      title: "8. Inasistencia",
      body: [
        "Si no asistes a la cita sin haber cancelado según el numeral 7, la cita se registrará como inasistencia y:",
        [
          "Se pierde el abono pagado. No se devuelve ni sirve para otra cita.",
          "Si no pagaste abono, el estudio podrá exigirlo en tus próximas reservas.",
          noShowBlock > 0
            ? `Con ${noShowBlock} o más inasistencias, el sistema no aceptará nuevas reservas en línea a tu nombre y deberás agendar por WhatsApp. El estudio podrá exigir el pago anticipado del valor total del servicio para futuras citas.`
            : "Con varias inasistencias, el estudio podrá exigir el pago anticipado del valor total del servicio para futuras citas o no aceptar nuevas reservas en línea a tu nombre.",
        ],
      ],
    },
    {
      title: "9. Llegadas tarde",
      body: [
        "Cada servicio se agenda con el tiempo exacto que necesita, y la cita siguiente está reservada para otra clienta. Por respeto a ellas, aplicamos las siguientes reglas:",
        [
          `Tienes una tolerancia de ${tol} minutos desde la hora de inicio.`,
          `Si llegas después de la tolerancia, el servicio se realizará en el tiempo que quede de tu cita, para no retrasar a las demás clientas. Esto puede significar un diseño más sencillo, menos decoración o un servicio más corto. Antes de empezar te contaremos qué se puede hacer y cuál será el valor del servicio realizado. El abono se descuenta de ese valor.`,
          "Si el tiempo restante no permite hacer un servicio con la calidad que exigimos, te ofreceremos reprogramar. En ese caso aplica lo previsto para la cancelación tardía.",
          `Si llegas ${noShow} minutos o más tarde sin haber avisado, la cita podrá considerarse inasistencia (numeral 8) y el horario podrá asignarse a otra clienta.`,
        ],
        "Si te vas a retrasar, avísanos por WhatsApp apenas lo sepas. Si el horario siguiente está libre, haremos lo posible por darte el servicio completo.",
      ],
    },
    {
      title: "10. Cancelación, retrasos o cambios por parte del estudio",
      body: [
        "Si el estudio tiene que cancelar o mover tu cita, por enfermedad, emergencia, corte de servicios públicos u otra causa, te avisaremos lo antes posible por WhatsApp y podrás elegir entre:",
        [
          "Reprogramar con prioridad en el horario disponible que prefieras, con el abono trasladado completo.",
          "La devolución del 100% del abono en un plazo máximo de 5 días hábiles.",
        ],
        "Si por una causa del estudio tu cita empieza con más de 15 minutos de retraso, podrás elegir entre esperar con el servicio completo, reprogramar o recibir la devolución del abono.",
      ],
    },
    {
      title: "11. Salud, alergias y estado de las uñas",
      body: [
        "Antes del servicio debes informarnos de cualquier condición que pueda afectarlo, por ejemplo:",
        [
          "Alergias o reacciones previas a esmaltes, geles, acrílicos, adhesivos o removedores.",
          "Diabetes, problemas de circulación, embarazo, tratamientos médicos o medicamentos que afecten la piel o las uñas.",
          "Hongos, infecciones, heridas, uñas encarnadas o cualquier lesión en manos o pies.",
        ],
        "Esta información es voluntaria, pero la necesitamos para atenderte de forma segura. Se trata como dato sensible según nuestra Política de Tratamiento de Datos Personales.",
        "Si encontramos signos de hongos, infección o una lesión que haga riesgoso el servicio, por tu salud y la de las demás clientas no podremos realizarlo y te recomendaremos consultar a un profesional de la salud. En ese caso la cita se reprograma y el abono se traslada.",
        "Utilizamos productos con registro o notificación sanitaria vigente ante el INVIMA, cuando la norma lo exige. Si tienes antecedentes de alergias, podemos hacer una prueba previa a tu solicitud. El estudio no responde por reacciones derivadas de condiciones que la clienta conocía y no informó, sin perjuicio de su responsabilidad cuando haya actuado con culpa.",
      ],
    },
    {
      title: "12. Bioseguridad e higiene",
      body: [
        "El estudio cumple con las normas de bioseguridad para establecimientos de estética de Colombia (Resolución 2827 de 2006 del Ministerio de la Protección Social y demás normas aplicables): limpieza y desinfección de superficies, esterilización de instrumentos metálicos y uso de material desechable o de uso individual cuando corresponde.",
        "Por bioseguridad, puede ser necesario lavarse las manos al llegar. Si tienes síntomas de enfermedad contagiosa, te pedimos reprogramar con aviso.",
      ],
    },
    {
      title: "13. Garantía",
      body: [
        "Todos nuestros servicios tienen la garantía legal de calidad e idoneidad prevista en la Ley 1480 de 2011 (Estatuto del Consumidor), que no se renuncia ni se limita con estos Términos.",
        `Para servicios de esmaltado semipermanente, gel, acrílico, polygel o similares, si dentro de los ${warranty} días calendario siguientes se presenta desprendimiento, levantamiento o quiebre por causas atribuibles a la aplicación, hacemos el arreglo sin costo:`,
        [
          "Escríbenos por WhatsApp dentro de ese plazo con una foto, para agendar el arreglo.",
          "La garantía consiste en reparar la uña o uñas afectadas. Si la reparación no es posible, se repetirá el servicio de esas uñas o se devolverá el valor proporcional.",
        ],
        "La garantía no cubre daños causados por:",
        [
          "Golpes, accidentes, morderse o manipular las uñas, o usarlas como herramienta.",
          "Contacto con químicos, solventes, detergentes o agua caliente prolongada sin guantes.",
          "Retiro, limado o arreglo hecho por la clienta o por otro establecimiento.",
          "Crecimiento natural de la uña, o cambios de color por sol, tintes o productos.",
          "No seguir las recomendaciones de cuidado que te damos al terminar.",
          "Condiciones de salud de las uñas o de la piel que no se informaron.",
        ],
        "Si algo no te gusta del resultado, dínoslo antes de irte: es el mejor momento para ajustarlo.",
      ],
    },
    {
      title: "14. Conducta y permanencia en el estudio",
      body: [
        [
          "Esperamos un trato respetuoso hacia el personal y las demás clientas.",
          "Por espacio y seguridad, los acompañantes, niños y mascotas deben consultarse antes. Un acompañante no puede interferir en el servicio.",
          "El estudio puede negarse a prestar o continuar el servicio ante conductas agresivas, irrespetuosas, acoso o personas bajo los efectos del alcohol u otras sustancias. En esos casos aplica lo previsto para la cancelación tardía.",
          "En ningún caso negamos el servicio por motivos de raza, origen, sexo, orientación sexual, identidad de género, religión, opinión, discapacidad o cualquier otra forma de discriminación prohibida por la ley.",
        ],
      ],
    },
    {
      title: "15. Códigos de descuento, referidos y fidelidad",
      body: [
        [
          "Los códigos de descuento tienen las condiciones que se informen con cada uno (valor, vigencia, servicios y número de usos). Se aplican al reservar, no son acumulables entre sí salvo que se indique y no se cambian por dinero.",
          "El descuento se calcula sobre el valor de los servicios reservados. Si el servicio cambia el día de la cita, el descuento se ajusta al servicio realmente prestado.",
          "Los beneficios por referir a otra clienta o por número de visitas se entregan cuando la cita correspondiente se realiza, no al reservarla. Las citas canceladas o con inasistencia no cuentan.",
          "El estudio puede terminar o cambiar estas promociones en cualquier momento, respetando los beneficios ya ganados y los códigos usados en reservas existentes.",
        ],
      ],
    },
    {
      title: "15. Objetos personales",
      body: [
        "Te recomendamos no traer objetos de valor y estar pendiente de tus pertenencias durante el servicio. El estudio responde por los daños o pérdidas en los términos que establece la ley.",
      ],
    },
    {
      title: "16. Fotografías y uso de imagen",
      body: [
        "Nos encanta mostrar nuestro trabajo, pero solo publicamos fotos o videos de tus manos o uñas si lo autorizas expresamente, con la casilla opcional que aparece al reservar o por escrito.",
        [
          "Esta autorización es voluntaria y separada de la aceptación de estos Términos. No autorizarla no afecta tu reserva ni el servicio.",
          "Las fotos se limitan a manos, pies y uñas. Tu rostro, nombre o datos solo se publicarán con una autorización adicional y específica.",
          "Puedes revocar tu autorización en cualquier momento por los canales de atención. Retiraremos el contenido de nuestras redes y sitio en un plazo razonable, sin que sea posible retirar copias que terceros hayan hecho.",
          "La autorización es gratuita y no genera pago ni compensación.",
        ],
      ],
    },
    {
      title: "17. Comunicaciones por WhatsApp",
      body: [
        "Al reservar autorizas que te contactemos por WhatsApp para confirmar tu cita, enviarte recordatorios, informarte cambios y atender tus solicitudes y garantías.",
        "Solo te enviaremos promociones o publicidad si nos das tu autorización. Puedes pedir que dejemos de enviarlas en cualquier momento.",
      ],
    },
    {
      title: "18. Datos personales",
      body: [
        "El tratamiento de tus datos se rige por nuestra Política de Tratamiento de Datos Personales, publicada en este sitio, que hace parte de estos Términos. Al reservar, autorizas ese tratamiento.",
      ],
    },
    {
      title: "19. Uso del sitio web",
      body: [
        [
          "El sitio es para consultar servicios y reservar citas personales. No está permitido usarlo para hacer reservas falsas, automatizadas o masivas, ni para intentar acceder a secciones o datos que no te corresponden.",
          "Hacemos lo posible para que el sitio funcione de forma continua, pero puede haber interrupciones por mantenimiento o fallas técnicas. Si un error del sistema genera una reserva incorrecta o duplicada, te contactaremos para corregirla. Nunca se te cobrará por un error del sistema.",
          "Los textos, logotipos, fotos y diseños del sitio son de propiedad del estudio o se usan con autorización. No pueden copiarse ni usarse sin permiso.",
        ],
      ],
    },
    {
      title: "20. Derecho de retracto",
      body: [
        "Cuando sea legalmente aplicable, puedes ejercer el derecho de retracto previsto en el artículo 47 de la Ley 1480 de 2011 dentro de los cinco (5) días hábiles siguientes a la reserva, siempre que el servicio no haya comenzado a prestarse. Para ejercerlo, escríbenos por los canales de atención. El abono se devolverá completo dentro de los 30 días calendario siguientes.",
      ],
    },
    {
      title: "21. Peticiones, quejas, reclamos y garantías",
      body: [
        `Puedes presentar cualquier petición, queja, reclamo o solicitud de garantía por ${w.contact}. Daremos respuesta en un plazo máximo de quince (15) días hábiles.`,
        "Si no quedas satisfecha con la respuesta, puedes acudir a la Superintendencia de Industria y Comercio (www.sic.gov.co), autoridad de protección al consumidor en Colombia.",
      ],
    },
    {
      title: "22. Cambios a estos Términos",
      body: [
        "El estudio puede actualizar estos Términos. La versión vigente siempre se publica en este sitio con su fecha. Los cambios aplican a las reservas hechas después de su publicación: cada cita se rige por la versión que aceptaste al reservarla.",
      ],
    },
    {
      title: "23. Ley aplicable e interpretación",
      body: [
        "Estos Términos se rigen por las leyes de la República de Colombia, en especial la Ley 1480 de 2011, la Ley 527 de 1999 y la Ley 1581 de 2012.",
        "Si alguna cláusula es declarada nula o ineficaz por una autoridad competente, las demás seguirán vigentes. En caso de duda, las cláusulas se interpretarán de la forma más favorable para la clienta, como lo establece el artículo 34 de la Ley 1480 de 2011.",
        "Cualquier diferencia se intentará resolver primero de forma directa y amistosa por los canales de atención.",
      ],
    },
  ];
}

// ---------------------------------------------------------------------------
// POLÍTICA DE TRATAMIENTO DE DATOS PERSONALES (Ley 1581 de 2012 y Decreto 1074 de 2015)
// ---------------------------------------------------------------------------
export function privacySections(s) {
  const w = who(s);
  return [
    {
      title: "1. Responsable del tratamiento",
      body: [
        `${w.holder}${w.id}, propietario(a) de ${w.brand}, con domicilio en ${w.address}. Contacto: ${w.contact}.`,
      ],
    },
    {
      title: "2. Marco legal",
      body: [
        "Esta política se adopta en cumplimiento del artículo 15 de la Constitución Política, la Ley 1581 de 2012, el Decreto 1074 de 2015 (Capítulo 25, Título 2, Parte 2, Libro 2) y demás normas sobre protección de datos personales en Colombia.",
      ],
    },
    {
      title: "3. Datos que recolectamos",
      body: [
        [
          "Datos de identificación y contacto: nombre y número de celular (WhatsApp).",
          "Datos de la cita: servicio, fecha, hora, estado, valor, historial de citas e inasistencias.",
          "Notas que escribas al reservar, como el diseño o color que deseas.",
          "Datos sensibles de salud, solo si los informas voluntariamente (alergias, condiciones de la piel o de las uñas), con el único fin de atenderte de forma segura.",
          "Imágenes de tus manos o uñas, solo si lo autorizas de forma expresa y separada.",
          "Reseñas que decidas dejarnos (calificación, comentario y, si quieres, tu nombre).",
          "Registro de tu aceptación de los Términos: fecha, hora y versión.",
          "Tu fecha de cumpleaños (solo día y mes), si decides darla, para enviarte un saludo o beneficio.",
          "Comprobantes de pago y fotos de referencia del diseño que subas desde el enlace de tu cita.",
          "Datos de la lista de espera (nombre, celular, servicio y fecha deseada), si te anotas.",
          "Códigos de descuento o de referido usados en tu reserva.",
        ],
        "No recolectamos datos de tarjetas ni claves bancarias. Los comprobantes de pago, que nos envíes por WhatsApp o subas en el enlace de tu cita, se usan solo para verificar el abono. Los archivos que subes se guardan en un almacenamiento privado: solo la administradora puede verlos, mediante enlaces temporales.",
      ],
    },
    {
      title: "4. Finalidades",
      body: [
        "Tus datos se usarán para:",
        [
          "Gestionar tus reservas: crear, confirmar, reprogramar y cancelar citas.",
          "Enviarte confirmaciones, recordatorios y avisos sobre tu cita por WhatsApp.",
          "Verificar abonos y llevar la contabilidad del estudio.",
          "Atender peticiones, quejas, reclamos y garantías.",
          "Llevar tu historial de servicios para atenderte mejor y aplicar las reglas de cancelación e inasistencia.",
          "Prestar el servicio de forma segura, cuando nos informes datos de salud.",
          "Cumplir obligaciones legales, contables y tributarias.",
          "Enviarte promociones y novedades, solo si lo autorizas. Puedes retirar esta autorización en cualquier momento.",
          "Publicar fotos de manos o uñas en redes sociales y en este sitio, solo con tu autorización expresa.",
          "Publicar en este sitio las reseñas que nos envíes, con el nombre que elijas o sin nombre. Puedes pedir que la retiremos en cualquier momento.",
          "Avisarte si se libera un horario, cuando te anotas en la lista de espera.",
          "Aplicar descuentos, beneficios por referidos y por número de visitas, y enviarte un saludo de cumpleaños si nos diste la fecha.",
          "Medir de forma agregada y anónima cuántas personas visitan el sitio, para mejorarlo.",
        ],
      ],
    },
    {
      title: "5. Datos sensibles y de menores",
      body: [
        "Los datos de salud son sensibles. No estás obligada a suministrarlos. Si lo haces, autorizas expresamente su tratamiento solo para la finalidad de prestar el servicio de forma segura. No se usan para ninguna otra finalidad ni se comparten con terceros.",
        "Los datos de menores de edad solo se tratan con autorización de su representante legal y respetando el interés superior del menor.",
      ],
    },
    {
      title: "6. Proveedores y transferencia internacional",
      body: [
        "Para operar el sitio usamos proveedores tecnológicos que actúan como encargados del tratamiento y almacenan la información con medidas de seguridad:",
        [
          "Supabase (base de datos y almacenamiento de imágenes), con servidores en Estados Unidos.",
          "Vercel (alojamiento del sitio web y estadísticas anónimas de visitas, sin cookies), con servidores en Estados Unidos y otros países.",
          "Resend (envío de correos de aviso a la administradora), cuando está activado, con servidores en Estados Unidos.",
          "WhatsApp (Meta Platforms), para la comunicación contigo.",
        ],
        "Al aceptar esta política, autorizas la transmisión de tus datos a estos proveedores, que pueden estar fuera de Colombia, únicamente para las finalidades descritas. No vendemos ni alquilamos tus datos personales.",
      ],
    },
    {
      title: "7. Tus derechos",
      body: [
        "Como titular de tus datos tienes derecho a:",
        [
          "Conocer, actualizar y rectificar tus datos.",
          "Pedir prueba de la autorización que nos diste.",
          "Ser informada sobre el uso que les damos.",
          "Revocar la autorización o pedir la supresión de tus datos, cuando no exista un deber legal o contractual de conservarlos.",
          "Acceder gratis a tus datos.",
          "Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber acudido a nosotros.",
        ],
      ],
    },
    {
      title: "8. Cómo ejercer tus derechos",
      body: [
        `Escríbenos por ${w.contact}, indicando tu nombre, tu número de celular y lo que solicitas.`,
        [
          "Consultas: respondemos en máximo diez (10) días hábiles. Si no es posible, te informaremos el motivo y responderemos en máximo cinco (5) días hábiles más.",
          "Reclamos (corrección, actualización, supresión o revocatoria): respondemos en máximo quince (15) días hábiles. Si no es posible, te informaremos el motivo y responderemos en máximo ocho (8) días hábiles más.",
        ],
      ],
    },
    {
      title: "9. Conservación y seguridad",
      body: [
        "Conservamos tus datos mientras tengas citas con nosotros y hasta dos (2) años después de tu última cita. Pasado ese plazo, el sistema los anonimiza automáticamente: se borran tu nombre, celular, notas, cumpleaños y archivos, y solo se conservan los valores de las citas para la contabilidad que exige la ley.",
        "Si pides la supresión antes, la hacemos de la misma forma dentro de los plazos del numeral 8.",
        "Aplicamos medidas de seguridad razonables: acceso al panel solo con clave cifrada y bloqueo tras varios intentos fallidos, conexión cifrada (HTTPS), archivos privados con enlaces temporales y enlaces de cita con códigos únicos difíciles de adivinar.",
      ],
    },
    {
      title: "10. Cookies y almacenamiento en el navegador",
      body: [
        "Este sitio no usa cookies de publicidad ni de seguimiento. Solo usa una cookie técnica para mantener la sesión de la administradora y el almacenamiento local del navegador para recordar tus preferencias de visualización, como la vista de días o calendario.",
        "Para contar visitas usamos Vercel Web Analytics, que no usa cookies ni guarda datos que te identifiquen: solo cifras agregadas como páginas vistas y país.",
      ],
    },
    {
      title: "11. Vigencia y cambios",
      body: [
        `Esta política rige desde el ${LEGAL_UPDATED}. Cualquier cambio de fondo se publicará en este sitio y, cuando afecte las finalidades, se te pedirá una nueva autorización.`,
      ],
    },
  ];
}
