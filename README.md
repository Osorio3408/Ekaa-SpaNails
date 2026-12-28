# EKAA Spa Nails · Página web y agenda de citas

Página de publicidad y sistema de reservas para el estudio de uñas EKAA Spa Nails (Angie Aguirre).
Las clientas reservan sin crear cuenta y la administradora maneja todo desde un panel. Pensada
primero para celular, también se ve bien en computador.

**Tecnología:** Next.js 14 (JavaScript, App Router) · Prisma · PostgreSQL en Supabase · Supabase
Storage para fotos · Tailwind CSS · componentes shadcn/ui · sharp (fotos a WebP). Se publica gratis
en Vercel.

---

## Funciones

### Para las clientas
- **Página principal (`/`):** portada con el logo, servicios con foto y precio, galería, opiniones,
  "Sobre nosotras", horario, dirección, mapa y redes. Botón de WhatsApp.
- **Reservar (`/reservar`):** en 3 pasos (servicio, día y hora, datos). Solo muestra horarios
  realmente libres según duración del servicio, horario, descansos, bloqueos y festivos.
- **Su cita (`/cita/<código>`):** ver los datos del anticipo, escribir por WhatsApp, cambiar de
  fecha o cancelar (con la anticipación mínima configurada).

### Para la administradora (`/admin`)
Se entra con el ícono de usuario de la página o en `/admin`, con la clave `ADMIN_PASSWORD`.

| Sección | Qué hace |
|---|---|
| **Agenda** | Vista por día o calendario del mes. Citas pendientes con botón para verlas y confirmarlas. Confirmar, marcar realizada o no asistió, cancelar. Crear citas manuales. |
| **Recordar** | Citas de hoy y los próximos 2 días. Un toque abre WhatsApp con el recordatorio listo. |
| **Servicios** | Nombre, foto, descripción, duración, precio, orden y visibilidad. |
| **Página** | Portada (fondo, logo, color del texto, frases, promoción), "Sobre nosotras", redes, mapa, galería y opiniones. |
| **Horario** | Horario por día, descansos, bloqueos y vacaciones, y festivos de Colombia (se pueden abrir). |
| **Ajustes** | Nombre, dirección, WhatsApp, datos del anticipo, colores, reglas de reserva e historial de clientas. |

Las fotos que se suben se convierten a **WebP** (calidad 90, máx. 2000 px). Los SVG se guardan tal cual.

---

## Estructura

```
src/app/            Páginas y rutas (clientas, /admin, /api)
src/components/     Componentes (ui/ = shadcn/ui, campo de imagen, botón con carga)
src/lib/            Lógica: disponibilidad, festivos, reservas, sesión, fechas
prisma/             schema.prisma (tablas) y seed.js (datos iniciales)
public/brand/       Logo EKAA en todas sus versiones, portadas y foto de la dueña
public/gallery/     Fotos de uñas en WebP
scripts/            Herramientas para logo y fotos (no se usan en el build)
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
Si cambias `prisma/schema.prisma`, vuelve a ejecutar `npm run db:push`.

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
| `NEXT_PUBLIC_SITE_URL` | Dirección pública, ej. `https://ekaa.vercel.app` (en local: `http://localhost:3000`) |

No uses la cadena "Direct connection" (`db.xxxx.supabase.co`): solo funciona por IPv6 y falla en
la mayoría de redes.

---

## Publicar en Vercel (gratis)

### 1. Subir el código a GitHub
Se sube todo el proyecto **excepto** `node_modules`, `.next` y `.env` (ya están en `.gitignore`).

```
git init
git add .
git status          # revisa que .env NO aparezca en la lista
git commit -m "EKAA Spa Nails"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/ekaa.git
git push -u origin main
```

### 2. Crear el proyecto en Vercel
1. En [vercel.com](https://vercel.com): **Add New → Project** → importa el repositorio.
2. En **Environment Variables** pega las 7 variables de la tabla. En `NEXT_PUBLIC_SITE_URL` pon la
   dirección que te asigne Vercel.
3. **Deploy**.

Cada `git push` a `main` vuelve a publicar la página automáticamente.

### 3. Después de publicar
- Entra al panel y cambia los datos de prueba: WhatsApp, dirección y datos del anticipo
  (**Ajustes**), promoción (**Página → Contenido**), opiniones (**Página → Opiniones**) y citas de
  prueba (**Agenda**).
- Cambia `ADMIN_PASSWORD` por una clave larga. El panel no limita los intentos fallidos.

---

## Herramientas (no se usan en el build)

| Comando | Qué hace |
|---|---|
| `node scripts/marca-ekaa.js <logo.jpg>` | Vectoriza el logo y regenera todas sus versiones en `public/brand/` |
| `node scripts/mejorar-fotos.js <entrada> <salida>` | Mejora fotos de uñas (nitidez y color) y las guarda en WebP |
| `node scripts/mejorar-retrato.js <foto> <salida.webp> [ancho]` | Amplía un retrato sin alterar rasgos |

## Notas
- Zona horaria fija de Colombia (UTC-5). Los festivos de Colombia se calculan solos.
- Las citas nuevas quedan "Pendientes" y bloquean el horario hasta que se confirmen o cancelen.
- Los recordatorios por WhatsApp se envían con un toque desde el panel (la API automática de
  WhatsApp es de pago).
