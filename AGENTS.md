# AGENTS.md — reglas de este proyecto

Este archivo lo lee tu asistente de IA (Cursor, Copilot, Claude Code, etc.) antes de escribir código. Manténlo actualizado: si el equipo cambia una convención y esto no lo refleja, la IA va a seguir escribiendo con la convención vieja.

> **Cómo se escribe una regla acá:** verificable, no aspiracional. "Escribir código limpio" no es una regla. "Un componente por archivo, en PascalCase" sí lo es.

## Qué es este proyecto

Almacén POS es un punto de venta para almacenes de barrio: ventas al contado o fiadas, stock y cuentas corrientes. La deuda se guarda en unidades de producto y se cobra al precio del día.

- **Roles:** ADMIN administra catálogo y usuarios y ve todas las ventas. VENDEDOR vende, cobra y ve solo sus ventas. PENDIENTE es quien entra por primera vez y no puede hacer nada hasta que un ADMIN lo apruebe.
- **Flujo principal:** el vendedor registra una venta fiada a un cliente, y cuando el cliente vuelve a pagar, la cobranza cancela los productos por FIFO y sin fraccionar, y acredita el sobrante como saldo a favor.

## La especificación

Lo que el sistema tiene que hacer está en [`docs/spec.md`](./docs/spec.md): entidades, historias de usuario con sus criterios de aceptación, el flujo principal y las reglas de negocio.

- **Antes de escribir lógica de dominio, leelo.** Las reglas de la sección 6 no se deducen del código.
- **Si algo no está ahí, no lo inventes: preguntá.** Una regla de negocio adivinada es un error que compila y que nadie detecta hasta producción.
- Las reglas no se copian a este archivo: viven en un solo lugar y se leen desde ahí.

## Stack

- Next.js (App Router) + TypeScript
- Postgres + Prisma (o MongoDB Atlas + Prisma, si el equipo lo eligió y lo documentó en un ADR)
- Zod para validación
- Auth.js para sesión y roles
- Tailwind + shadcn/ui
- Deploy en Vercel

## Comandos

```bash
npm run dev          # desarrollo
npm run build        # build de producción
npm run typecheck    # chequeo de tipos
npm test         # reglas y acciones (vitest)
npm run test:e2e # flujo principal y permisos (Playwright, con base local en Docker)
npx prisma migrate dev --name <nombre>
```

Después de tocar `prisma/schema.prisma`, siempre generar una migración. Nunca editar SQL de migraciones ya aplicadas.

## Estructura y dónde va cada cosa

| Si vas a escribir… | Va en… |
|---|---|
| Una página | `app/(public)/` si es sin sesión, `app/(app)/` si requiere sesión |
| Un endpoint | `app/api/<recurso>/route.ts` |
| Un componente reutilizable | `components/` |
| Una consulta a la base | `lib/db/<entidad>.ts` |
| Un schema de validación | `lib/schemas/<entidad>.ts` |
| Un helper sin dependencias | `lib/utils.ts` |

## Reglas

### Datos
- **Todo acceso a la base pasa por `lib/db/`.** Está prohibido importar el cliente de Prisma en componentes o en `app/`.
- El cliente de Prisma se importa solo desde `lib/db/client.ts`.
- Toda consulta que devuelva listas tiene paginación o límite explícito.

### Validación
- **Toda entrada externa se valida con un schema de Zod** definido en `lib/schemas/`. Entrada externa = body de un request, params, query string, formulario, respuesta de una API de terceros.
- El mismo schema se usa en el cliente y en el servidor. No duplicar reglas de validación.
- El tipo se **deriva** del schema con `z.infer`. No se escribe un `type` aparte que después se desincroniza.
- Todo campo con un conjunto conocido de valores —estados, roles, categorías— va como **unión literal** (`z.enum`), nunca `string`.
- Las fechas relativas a "ahora" se validan con `.refine()`, no con `.max(new Date())`: ese `new Date()` se evalúa al construir el schema y queda congelado al arrancar el servidor.
- Prohibido `any`. Si no se conoce el tipo, usar `unknown` y validar.

### Seguridad
- **La autorización se verifica siempre en el servidor**, en cada Route Handler y cada Server Action. Que la UI esconda un botón no es una medida de seguridad.
- Nunca confiar en un `userId` o un `role` que venga del cliente: se leen de la sesión.
- Los secretos van en variables de entorno. Ninguna variable con secretos lleva el prefijo `NEXT_PUBLIC_`.

### React / Next
- Los componentes son Server Components por defecto. `"use client"` solo si hay estado, efectos o eventos del navegador.
- Un componente por archivo, en PascalCase. Los archivos de utilidades, en camelCase.
- Los estados de carga y de error se resuelven siempre; no dejar la pantalla en blanco.
- Los enlaces dentro de `app/(app)` usan `components/Enlace.tsx`, que avisa que la pantalla está cargando. No se agrega `loading.tsx` ahí: hace que algunos clics no naveguen (`e2e/navegacion.spec.ts`).

### Pruebas
- Las pruebas cambian cuando cambia la spec o el contrato, no cuando cambia el código. Nunca se arregla una prueba roja cambiando el valor esperado.
- Las reglas de la sección 6 de la spec se prueban como funciones, con vitest, en un `*.test.ts` al lado del archivo.
- El flujo principal (sección 5 de la spec) se prueba en `e2e/flujo-principal.spec.ts`, un `test.step` por paso. Si cambia el flujo, cambia la prueba en el mismo PR.
- Cada rol de `docs/api.md` tiene su caso en `e2e/permisos.spec.ts`. Un endpoint nuevo entra con su fila, escrita mirando el contrato y no el código.
- Las pruebas e2e buscan como una persona: `getByLabel`, `getByRole`, `getByText`. Nunca por clase de CSS ni por un id generado.
- Las pruebas e2e nunca corren contra la base de producción: usan `.env.e2e` y `playwright.config.ts` no arranca si la base no es local.
- No se agrega un "modo prueba" a la app (usuarios mágicos, `if (process.env.E2E)`): la sesión se fabrica afuera, con el secreto de prueba.

### Estilos
- Solo Tailwind. Nada de CSS suelto ni estilos inline salvo valores calculados en runtime.
- Los componentes de UI base salen de shadcn/ui y se editan en `components/ui/`.

### Git
- Ramas: `feat/<descripcion-corta>`, `fix/<descripcion-corta>`.
- Commits en imperativo y en español: "agrega validación de turnos superpuestos".
- Nunca commitear `.env.local` ni credenciales.

## Cómo quiero que trabajes

- Si la consigna es ambigua, **preguntá antes de escribir código**. No inventes reglas de negocio.
- Cambios chicos y enfocados. No refactorices archivos que no tienen que ver con la tarea.
- Antes de crear un helper nuevo, buscá si ya existe uno en `lib/`.
- Cuando toques algo de seguridad o del modelo de datos, explicá el porqué del cambio: son las dos áreas que se revisan línea por línea.
