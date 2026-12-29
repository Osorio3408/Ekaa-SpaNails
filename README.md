# EKAA Spa Nails · Página web y agenda de citas

Página de publicidad y sistema de reservas para el estudio de uñas EKAA Spa Nails (Angie Aguirre).
Las clientas reservan sin crear cuenta y la administradora maneja todo desde un panel. Pensada
primero para celular, también se ve bien en computador.

📖 **Manual de uso**: el texto está en [docs/MANUAL.md](docs/MANUAL.md). El PDF con capturas
(`docs/Manual-EKAA-Spa-Nails.pdf`) y las capturas (`docs/manual/`) se generan en el computador y
**no se suben a git** (ver "Herramientas"). Explica cómo reserva la clienta, cómo se gestiona la
agenda y cómo se piden y publican las reseñas.

**Tecnología:** Next.js 14 (JavaScript, App Router) · Prisma · PostgreSQL en Supabase · Supabase
Storage para fotos · Tailwind CSS · componentes shadcn/ui · sharp (fotos a WebP). Se publica gratis
en Vercel.

---

## Funciones

### Para las clientas
- **Página principal (`/`):** portada con el logo, servicios con foto y precio, "Reserva en 3 pasos",
  galería, opiniones, "Sobre nosotras", horario, dirección, mapa y redes. Botón de WhatsApp.
- **Reservar (`/reservar`):** en 3 pasos (servicios, día y hora, datos). La clienta puede elegir
  **uno o varios servicios** (hasta 5) en la misma cita: se hacen uno tras otro y la cita dura la
  **suma de las duraciones** configuradas en Servicios. Solo se muestran horas donde caben todos
  seguidos, según horario, descansos, bloqueos, festivos y demás citas. El día se elige en una fila
  de días o en un calendario del mes. `/reservar?servicio=<id>` abre con ese servicio marcado.
  Los **adicionales** (servicios marcados como "extra") se muestran aparte y no se reservan solos.
  Los precios pueden mostrarse como "desde". Hay **código de descuento**, **cumpleaños** opcional
  y **lista de espera** cuando no hay la hora que quiere. `/reservar?ref=<código>` registra quién la refirió.
- **Aceptación de términos:** casilla obligatoria de Términos y Política de datos, y casilla
  opcional y separada para autorizar fotos. Cada cita guarda fecha, hora y versión aceptada.
- **Su cita (`/cita/<código>`):** datos de la cita, guardar en Google Calendar o en cualquier
  calendario (archivo `.ics` con 2 alarmas), datos del abono con botón de copiar por línea y QR,
  **subir el comprobante** y una **foto de referencia** del diseño (almacenamiento privado),
  progreso del plan de fidelidad, detalle de los cobros adicionales y el total, reprogramar (hasta el límite configurado) o cancelar, y
  "Reservar otra vez".
- **Reseña (`/resena/<código>`):** estrellas, comentario y nombre opcional. Con 5 estrellas
  invita a publicarla también en Google.
- **Página principal:** preguntas frecuentes, calificación promedio, galería con visor a pantalla
  completa, enlace "¿Perdiste el enlace de tu cita?", datos para Google (JSON-LD), `sitemap.xml`
  y `robots.txt`.
- **Documentos legales:** `/terminos` y `/privacidad` (versión 1.1), con los datos y plazos tomados de Ajustes.

### Para la administradora (`/admin`)
Se entra con el ícono de usuario de la página o en `/admin`. La primera clave es `ADMIN_PASSWORD`;
después se cambia en **Ajustes → Seguridad** (se guarda cifrada en la base de datos). Tras 5
intentos fallidos el acceso se bloquea 15 minutos. "Cerrar sesión en todos los dispositivos"
invalida cualquier sesión abierta.

En el celular, la barra inferior tiene **Agenda, Recordar, Clientas, Análisis y Más**; en
computador, el menú lateral muestra todas las secciones.

| Sección | Qué hace |
|---|---|
| **Agenda** | Vistas lista, horas (cuadrícula del día), semana y mes. Pendientes con botón "Confirmar" que abre WhatsApp. Registrar abono, **cobros adicionales** dentro de la cita (pegar uñas, decoración extra… o rebajas con valor negativo) que se suman al total, ver comprobante y foto de referencia, enviar términos, editar o reenviar el enlace, bloqueo rápido de horas. Crear citas manuales (pueden saltarse horario, descansos y bloqueos, nunca otra cita). |
| **Clientas** | Búsqueda, ficha con historial, notas, cumpleaños, código de referido y **borrado de datos** (anonimiza y conserva solo valores contables). |
| **Recordar** | Recordatorios de hoy y los próximos días, "Invitar a volver" según las semanas de cada servicio, cumpleaños y lista de espera. |
| **Análisis** | Ingresos (citas con sus cobros adicionales, abonos, otros ingresos, descuentos), citas, ticket promedio, ocupación, inasistencias, clientas nuevas, gráficas, servicios y clientas top, recomendaciones. Exporta a CSV (Excel). |
| **Servicios** | Nombre, foto, descripción, duración, precio ("desde"), adicional, semanas para volver y opciones avanzadas: hora mínima/máxima de inicio, máximo por día y si se reserva en línea. |
| **Promociones** | Códigos de descuento (valor o %, vigencia, usos), plan de fidelidad, premio por referido, mensaje de cumpleaños y enlace de reseñas de Google. |
| **Página** | Portada, "Sobre nosotras", redes, mapa, galería, opiniones y preguntas frecuentes. |
| **Horario** | Horario por día, descansos, bloqueos y vacaciones, y festivos de Colombia (se pueden abrir). |
| **Ajustes** | Lista "Antes de publicar", avisos al celular, seguridad, copia de seguridad, errores recientes, datos del salón, abono (con QR), tiempo de limpieza entre citas, protección de la agenda (pendientes por celular, vencimiento, reprogramaciones, inasistencias) y datos legales. |

### Automático
- **Tarea diaria** (Vercel Cron, 6:00 a. m. de Colombia, `/api/cron/diario`): cancela pendientes sin
  abono vencidas, anonimiza datos de más de 2 años, guarda una copia de seguridad semanal y avisa
  de las citas del día. Las pendientes también vencen al consultar la agenda.
- **Avisos push** al celular de la administradora cuando llega una reserva, una cancelación, un
  comprobante o una reseña (y por correo con Resend, opcional).
- **Errores:** los errores del sitio se guardan en **Ajustes → Errores recientes**.
- **Visitas:** Vercel Web Analytics (sin cookies).
- **Choques de horario:** cada reserva bloquea el día en la base de datos mientras se guarda, así
  dos clientas no pueden tomar la misma hora al mismo tiempo. Reactivar una cita cancelada también
  revisa que el horario siga libre.
- **Límites contra abuso** (tabla `RateLimit`, por conexión): 6 reservas por hora, 15 intentos de
  código de descuento, 10 cancelaciones, 10 fotos, 5 reseñas y 5 solicitudes de lista de espera.
- **Cupones:** cada clienta usa un código una vez; si la cita se cancela o vence, el uso se libera.
  Al reprogramar, la cita conserva el descuento y los cobros adicionales.
- **Datos personales:** al borrar a una clienta también se borran sus archivos; solo se guardan
  las 4 copias de seguridad más recientes; los errores se guardan sin celulares ni correos y se
  borran a los 30 días.

Las fotos que se suben se convierten a **WebP** (calidad 90, máx. 2000 px). Los SVG se guardan tal cual.

---

## Estructura

```
src/app/            Páginas y rutas (clientas, /admin, /api, /terminos, /privacidad, /resena)
src/components/     Componentes (ui/ = shadcn/ui, campo de imagen, botón con carga, documento legal)
src/lib/            Lógica: disponibilidad, festivos, reservas, reseñas, textos legales, sesión, fechas
prisma/             schema.prisma (tablas) y seed.js (datos iniciales)
public/brand/       Logo EKAA en todas sus versiones, portadas y foto de la dueña
public/gallery/     Fotos de uñas en WebP
docs/               Texto del manual (MANUAL.md). El PDF y las capturas se generan y no se suben
scripts/            Herramientas para logo, fotos y capturas del manual (no se usan en el build)
```

---

## Instalar y probar en el computador

Requisitos: Node.js 18 o superior.

1. Copia `.env.example` como `.env` y completa los valores (ver tabla de variables abajo).
2. Instala y arranca:
   ```
   npm install
   npm run dev
   ```
3. Abre http://localhost:3000. El panel está en http://localhost:3000/admin.

En PowerShell, si `npm` da error de "ejecución de scripts deshabilitada", usa `npm.cmd`.

### Base de datos
La base de datos de EKAA **ya está creada** en Supabase. Solo en un proyecto nuevo de Supabase:
```
npm run db:push     # crea las tablas
npm run db:seed     # horario base, almuerzo y servicios de ejemplo
```
Si cambias `prisma/schema.prisma`, vuelve a ejecutar `npm run db:push`. Si Prisma avisa de
posible pérdida de datos por una columna única nueva, revisa el cambio y usa
`npx prisma db push --accept-data-loss` solo si estás seguro de que no se borra nada.

### Pruebas
```
npm test
```
Prueba la lógica de la agenda (horario, descansos, bloqueos, varias citas, limpieza, festivos,
reglas por servicio) sin tocar la base de datos.

### Antes de publicar
```
npm run build
```
Debe terminar sin errores. Genera la carpeta `.next`, que **no se sube**: Vercel hace su propio build.

---

## Variables de entorno

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Supabase → Connect → **Transaction pooler** (puerto 6543, termina en `?pgbouncer=true`) |
| `DIRECT_URL` | Supabase → Connect → **Session pooler** (puerto 5432) |
| `ADMIN_PASSWORD` | Clave para entrar al panel |
| `SESSION_SECRET` | Texto aleatorio de 32 caracteres o más |
| `SUPABASE_URL` | `https://<proyecto>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys → clave **secret** (`sb_secret_...`) |
| `NEXT_PUBLIC_SITE_URL` | Dirección pública, ej. `https://ekaa-spa-nails.vercel.app` (en local: `http://localhost:3000`) |
| `CRON_SECRET` | Texto aleatorio. Vercel lo usa para llamar la tarea diaria; sin él la tarea responde 401 |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Clave pública de avisos push (`npx web-push generate-vapid-keys`) |
| `VAPID_PRIVATE_KEY` | Clave privada de avisos push (secreta) |
| `VAPID_SUBJECT` | `mailto:` con un correo de contacto |
| `RESEND_API_KEY` | Opcional. Avisos por correo ([resend.com](https://resend.com), gratis 3.000/mes) |
| `ADMIN_NOTIFY_EMAIL` | Opcional. Correo que recibe los avisos |
| `RESEND_FROM` | Opcional. Remitente; sin dominio propio usa `onboarding@resend.dev` |

`SESSION_SECRET` es **obligatorio** en producción y debe tener 32 caracteres o más: sin él el
panel no deja entrar.

No uses la cadena "Direct connection" (`db.xxxx.supabase.co`): solo funciona por IPv6 y falla en
la mayoría de redes.

---

## Publicar en Vercel (gratis)

### 1. Subir el código a GitHub
Se sube todo el proyecto **excepto** `node_modules`, `.next` y `.env` (ya están en `.gitignore`).

```
git add .
git status          # revisa que .env NO aparezca en la lista
git commit -m "feat: descripción del cambio"
git push
```

Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/es/):
`feat:` (función nueva), `fix:` (corrección), `style:` (diseño), `docs:` (documentación),
`chore:` (mantenimiento).

### 2. Proyecto en Vercel
1. En [vercel.com](https://vercel.com): **Add New → Project** → importa el repositorio.
2. En **Settings → Environment Variables** pega las variables de la tabla (las de Resend son opcionales).
3. **Deploy**. Cada `git push` a `main` vuelve a publicar la página automáticamente.
4. En **Analytics** pulsa **Enable** (Web Analytics, plan gratis).
5. La tarea diaria se configura sola desde `vercel.json` (pestaña **Settings → Cron Jobs**).

Si agregas o cambias variables después de publicar, usa **Deployments → ⋯ → Redeploy**.

### 3. Avisos en el celular
1. Abre `https://<tu-página>/admin` en el celular.
2. **iPhone:** en Safari, Compartir → **Agregar a inicio**, y abre el panel desde ese ícono
   (iOS solo permite avisos así, desde iOS 16.4). **Android:** sirve Chrome directamente.
3. **Ajustes → Avisos en este celular → Activar** y acepta el permiso.

### 4. Antes de abrir al público
Sigue la lista **Ajustes → Antes de publicar**: datos legales, WhatsApp, dirección, abono, borrar
datos de prueba, cambiar la clave y activar los avisos. Haz revisar los Términos y la Política de
datos por un abogado (ver notas en `src/lib/legal.js`).

---

## Herramientas (no se usan en el build)

| Comando | Qué hace |
|---|---|
| `node scripts/marca-ekaa.js <logo.jpg>` | Vectoriza el logo y regenera todas sus versiones en `public/brand/` |
| `node scripts/mejorar-fotos.js <entrada> <salida>` | Mejora fotos de uñas (nitidez y color) y las guarda en WebP |
| `node scripts/mejorar-retrato.js <foto> <salida.webp> [ancho]` | Amplía un retrato sin alterar rasgos |
| `node scripts/capturas-manual.mjs` | Genera las capturas de `docs/manual/` recorriendo la app (requiere `npm run dev` y Edge o Chrome). Crea datos de prueba y los borra al terminar. Conviene apagar los avisos push mientras corre (deja vacías `VAPID_PRIVATE_KEY` y `RESEND_API_KEY` al arrancar el servidor). |
| `node scripts/manual-pdf.mjs` | Genera `docs/Manual-EKAA-Spa-Nails.pdf` a partir de `docs/MANUAL.md` y sus capturas (requiere Edge o Chrome). |

Para tener el manual completo: primero las capturas, luego el PDF. Ninguno de los dos se sube a git.

## Notas
- Zona horaria fija de Colombia (UTC-5). Los festivos de Colombia se calculan solos.
- Las citas nuevas quedan "Pendientes" y bloquean el horario hasta que se confirmen, se cancelen o
  venzan (si se pide abono y no se confirma en las horas configuradas).
- El valor de cada cita (`price`) es el total: servicios − descuento + cobros adicionales. Los cobros
  se guardan en `Appointment.charges` y se conservan al editar los servicios.
- Los comprobantes, fotos de referencia y copias de seguridad van al bucket privado `privado` de
  Supabase (se crea solo) y se ven con enlaces temporales. Las fotos públicas van en `media`.
- Los recordatorios y los enlaces de reseña se envían con un toque desde el panel (la API
  automática de WhatsApp es de pago).
- Si cambias el fondo de los Términos, sube `TERMS_VERSION` y `LEGAL_UPDATED` en `src/lib/legal.js`.
