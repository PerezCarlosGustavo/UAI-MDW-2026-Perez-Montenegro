# Almacén POS

[![CI](https://github.com/PerezCarlosGustavo/UAI-MDW-2026-Perez-Montenegro/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PerezCarlosGustavo/UAI-MDW-2026-Perez-Montenegro/actions/workflows/ci.yml)

Punto de venta para almacenes de barrio: ventas al contado y fiadas, stock, cuentas corrientes y cobranzas.

**Producción:** https://almacenpos-mdw.vercel.app

**Equipo:** Carlos Gustavo Perez (responsable del repositorio y de Vercel) y Leandro Jonatan Montenegro.

## El problema

En un almacén de barrio se vende mucho fiado. Si la deuda se anota en pesos, cuando el cliente vuelve a pagar ese monto ya no alcanza para reponer la mercadería.

Almacén POS guarda la deuda en **unidades de producto** y la cobra **al precio del día**.

## Flujo principal

1. El vendedor ingresa con Google y arma la venta, buscando por nombre o con el lector de código de barras.
2. Si es fiada, elige un cliente. Consumidor Final no puede comprar fiado.
3. En una sola transacción se guarda la venta, se descuenta el stock y se registra la deuda en unidades. Los precios y el total los pone el servidor.
4. Cuando el cliente entrega dinero, se valoriza lo pendiente al precio de hoy y se cancela del producto más viejo al más nuevo (FIFO), sin fraccionar.
5. Lo que no alcanza para un producto entero queda como saldo a favor y se usa en el próximo cobro.
6. Se descarga el comprobante en PDF de 58 mm.

**Ejemplo.** Un cliente debe dos productos que hoy valen $1.000 y $1.500:

| Entrega | Qué se cancela | Cómo queda la cuenta |
|---|---|---|
| $1.800 | El primero. Los $800 que sobran no cubren el segundo | Debe el segundo y tiene $800 a favor |
| $700, con el mismo precio | El segundo, con $800 de saldo y $700 de pago | No debe nada |

## Qué más hace

- Catálogo con productos, categorías y baja lógica.
- Alerta de stock mínimo en Inicio y filtro de lo que hay que reponer.
- Reporte de fiado: quién debe, cuánto al precio de hoy y desde cuándo.
- Administración de usuarios: aprobar, cambiar rol, nombre y estado.

## Roles

| Rol | Qué puede hacer |
|---|---|
| ADMIN | Administra productos, categorías y usuarios. Ve todas las ventas y el reporte de fiado |
| VENDEDOR | Vende, cobra y da de alta clientes. Ve solo sus ventas |
| PENDIENTE | Es quien ingresa por primera vez. No puede operar hasta que un ADMIN lo apruebe |

Los permisos se verifican en el servidor, en cada endpoint y cada Server Action. Las ventas no las modifica nadie, tampoco un ADMIN ([ADR 0006](docs/adr/0006-ventas-inmutables.md)). La matriz completa está en [docs/permisos.md](docs/permisos.md).

## Cómo está construido

Next.js 15 (App Router), TypeScript, PostgreSQL en Supabase, Prisma, Zod, NextAuth con Google, Tailwind y shadcn/ui. Deploy en Vercel.

Cada operación pasa por las mismas capas:

| Capa | Dónde | Si falla |
|---|---|---|
| Permiso | `lib/auth/` | 401 o 403 |
| Forma de los datos | `lib/schemas/` (Zod) | 400 |
| Reglas de negocio | `lib/reglas/`, `lib/venta/`, `lib/cliente/`, `lib/usuario/` | 409 |
| Acceso a datos | `lib/db/` (Prisma) | 404 si no existe |

Decisiones que conviene conocer antes de tocar el código:

- **La deuda no se guarda como un total:** se calcula a partir de los movimientos de la cuenta ([ADR 0002](docs/adr/0002-indexacion-unidades.md) y [ADR 0008](docs/adr/0008-base-de-datos-y-modelado.md)).
- **La falta de stock no frena la caja:** avisa y deja el stock en negativo ([ADR 0004](docs/adr/0004-stock-negativo.md)).
- **Los cobros bloquean la cuenta** con `SELECT ... FOR UPDATE`, para que dos cobros simultáneos no cancelen el mismo producto dos veces.
- **El rol se lee de la base en cada pedido**, así un cambio se aplica sin cerrar sesión ([ADR 0007](docs/adr/0007-identidad-google-y-sesion-jwt.md)).
- **Si falla Supabase Storage, la venta no se pierde:** el PDF se vuelve a generar al pedirlo.

```
app/
  (public)/     ingreso
  (app)/        pantallas con sesión y sus Server Actions
  api/          endpoints REST
components/     interfaz
lib/
  auth/         sesión, roles y permisos
  schemas/      validación con Zod
  reglas/       reglas de negocio
  casos/        operaciones que usan la pantalla y la API
  db/           consultas
  tickets/      comprobantes en PDF
prisma/         modelo, migraciones y datos de ejemplo
e2e/            pruebas de punta a punta
docs/           especificación, API, permisos y ADR
```

## Puesta en marcha

Hace falta Node 20 o superior, npm, una base PostgreSQL y un cliente OAuth de Google.

1. Instalar las dependencias y crear el archivo de variables:

   ```bash
   npm install
   cp .env.example .env.local
   ```

2. Completar `.env.local`. Cada variable está explicada en el archivo. `AUTH_SECRET` se genera con `npx auth secret`, y `ADMIN_EMAIL` es la cuenta de Google que va a ser el primer ADMIN.

3. Aplicar las migraciones, cargar los datos de ejemplo y levantar:

   ```bash
   npx prisma migrate deploy
   npm run db:seed
   npm run dev
   ```

> `npx prisma migrate dev` se usa solo para crear una migración nueva, y siempre contra una base de desarrollo.

## Pruebas

| Comando | Qué corre |
|---|---|
| `npm run typecheck` | Tipos |
| `npm run lint` | Lint |
| `npm test` | Pruebas unitarias (Vitest) |
| `npm run test:e2e` | Flujo principal, permisos por rol, concurrencia y reportes (Playwright) |

Las e2e usan una base local en Docker y no arrancan si la base no es local. La primera vez:

```bash
docker run -d --name almacen-e2e -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=almacen -p 54329:5432 postgres:16-alpine
npx playwright install chromium
```

GitHub Actions corre todo esto en cada Pull Request.

## Limitaciones y próximos pasos

- Guardar qué usuario registró cada cobro. Hoy solo queda en las ventas.
- Evitar duplicados si se corta la conexión y se reintenta una venta o un cobro.
- Anular ventas y registrar devoluciones con un movimiento inverso.
- Editar clientes y reimprimir un cobro anterior desde la pantalla.
- Sumar el atajo de teclado para elegir el tipo de venta.

## Documentación

- [Especificación](docs/spec.md): historias, flujo principal y reglas de negocio
- [API](docs/api.md): endpoints, permisos y errores
- [Reglas de negocio](docs/reglas-negocio.md)
- [Permisos](docs/permisos.md)
- [Decisiones de arquitectura](docs/adr/)
- [Medición de rendimiento](docs/rendimiento.md)

## Cuándo una tarea está terminada

- [ ] Funciona en el preview de Vercel
- [ ] Valida en el servidor, no solo en el cliente
- [ ] Resuelve los estados de carga y error
- [ ] Pasan el build, los tipos, el lint y las pruebas
- [ ] La revisó el otro integrante del equipo
