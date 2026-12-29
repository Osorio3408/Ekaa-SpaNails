# EKAA Spa Nails · Página web y agenda de citas

Página de publicidad y sistema de reservas para el estudio de uñas EKAA Spa Nails (Angie Aguirre).
Las clientas reservan sin crear cuenta y la administradora maneja todo desde un panel. Pensada
primero para celular, también se ve bien en computador.

📖 **Manual de uso con capturas**: [PDF para imprimir o enviar](docs/Manual-EKAA-Spa-Nails.pdf) ·
[versión web](docs/MANUAL.md). Explica cómo reserva la clienta, cómo se gestiona la agenda y cómo
se piden y publican las reseñas.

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
- **Aceptación de términos:** casilla obligatoria de Términos y Política de datos, y casilla
  opcional y separada para autorizar fotos. Cada cita guarda fecha, hora y versión aceptada.
- **Su cita (`/cita/<código>`):** datos de la cita, guardar en Google Calendar, copiar datos del
  abono, escribir por WhatsApp, reprogramar o cancelar (con la anticipación mínima configurada).
- **Reseña (`/resena/<código>`):** estrellas, comentario y nombre opcional, después de la cita.
- **Documentos legales:** `/terminos` y `/privacidad`, con los datos y plazos tomados de Ajustes.

### Para la administradora (`/admin`)
Se entra con el ícono de usuario de la página o en `/admin`, con la clave `ADMIN_PASSWORD`.

| Sección | Qué hace |
|---|---|
| **Agenda** | Vista por día o calendario del mes. Citas pendientes con botón para verlas y confirmarlas. Confirmar, marcar realizada o no asistió, cancelar. Crear citas manuales. En citas pasadas: copiar o enviar por WhatsApp el enlace de reseña. |
| **Análisis** | Panel por periodo (este mes, mes pasado, 30/90 días, año): ingresos, citas, ticket promedio con comparación contra el periodo anterior, ocupación de la agenda, inasistencias, cancelaciones, clientas nuevas, reseñas, próximos 7 días, gráficas por día/semana/mes, días y horas pico, servicios y clientas top, y recomendaciones automáticas. |
| **Recordar** | Citas de hoy y los próximos 2 días, por día. Un toque abre WhatsApp con el recordatorio listo. |
| **Servicios** | Nombre, foto, descripción, duración (horas y minutos), precio, orden y visibilidad. La duración es el tiempo que se aparta en la agenda y se suma cuando se eligen varios servicios. |
| **Página** | Portada (fondo, logo, color del texto, frases, promoción), "Sobre nosotras", redes, mapa, galería y opiniones. Las reseñas de clientas llegan ocultas hasta publicarlas. |
| **Horario** | Horario por día, descansos, bloqueos y vacaciones, y festivos de Colombia (se pueden abrir). |
| **Ajustes** | Nombre, dirección, WhatsApp, abono, colores, reglas de reserva, datos legales e historial de clientas. |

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
docs/               Manual de uso y sus capturas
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
2. En **Settings → Environment Variables** pega las 7 variables de la tabla.
3. **Deploy**. Cada `git push` a `main` vuelve a publicar la página automáticamente.

Si agregas o cambias variables después de publicar, usa **Deployments → ⋯ → Redeploy**.

### 3. Antes de abrir al público
- Llena en **Ajustes → Datos legales** el titular, el documento (C.C. o NIT) y el correo.
- Cambia los datos de prueba: WhatsApp, dirección y datos del abono (**Ajustes**), promoción
  (**Página → Contenido**), opiniones (**Página → Opiniones**) y citas de prueba (**Agenda**).
- Cambia `ADMIN_PASSWORD` por una clave larga. El panel no limita los intentos fallidos.
- Haz revisar los Términos y la Política de datos por un abogado (ver notas en `src/lib/legal.js`).

---

## Herramientas (no se usan en el build)

| Comando | Qué hace |
|---|---|
| `node scripts/marca-ekaa.js <logo.jpg>` | Vectoriza el logo y regenera todas sus versiones en `public/brand/` |
| `node scripts/mejorar-fotos.js <entrada> <salida>` | Mejora fotos de uñas (nitidez y color) y las guarda en WebP |
| `node scripts/mejorar-retrato.js <foto> <salida.webp> [ancho]` | Amplía un retrato sin alterar rasgos |
| `node scripts/capturas-manual.mjs` | Regenera las capturas de `docs/manual/` recorriendo la app (requiere `npm run dev` y Edge o Chrome). Crea datos de prueba y los borra al terminar. |
| `node scripts/manual-pdf.mjs` | Genera `docs/Manual-EKAA-Spa-Nails.pdf` a partir de `docs/MANUAL.md` y sus capturas (requiere Edge o Chrome). |

## Notas
- Zona horaria fija de Colombia (UTC-5). Los festivos de Colombia se calculan solos.
- Las citas nuevas quedan "Pendientes" y bloquean el horario hasta que se confirmen o cancelen.
- Los recordatorios y los enlaces de reseña se envían con un toque desde el panel (la API
  automática de WhatsApp es de pago).
- Si cambias el fondo de los Términos, sube `TERMS_VERSION` y `LEGAL_UPDATED` en `src/lib/legal.js`.
