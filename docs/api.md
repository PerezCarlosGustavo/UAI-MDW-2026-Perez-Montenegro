# API del Sistema de Gestión Comercial
Versión: 1.0  
Autenticación: OAuth (Auth.js)  
Roles: `ADMIN`, `VENDEDOR`  
Formato: JSON  

---

# 1. Autenticación

## GET /api/auth/session
Devuelve el usuario autenticado.

### Respuesta 200
```json
{
  "id": 12,
  "email": "juan@gmail.com",
  "nombre": "Juan Pérez",
  "rol": "VENDEDOR"
}
```

### Errores
401 → No autenticado

# 2. Productos
## GET /api/productos
Lista productos activos.

### Roles
- ADMIN ✓
- VENDEDOR ✓
- Sin sesión ✗ → 401

### Respuesta 200
```json
[
  {
    "id": 1,
    "categoriaid": 2,
    "nombre": "Coca Cola 2.25L",
    "codigobarra": "7790895000251",
    "preciolista": 2500,
    "permitestock": true,
    "stockactual": 12,
    "activo": true
  }
]
```
## POST /api/productos
Crea un producto.

### Roles
- ADMIN ✓
 - VENDEDOR ✗ → 403
- Sin sesión ✗ → 401

### Body
```json
{
  "categoriaid": 2,
  "nombre": "Pepsi 2.25L",
  "codigobarra": "7790895000252",
  "preciolista": 2400,
  "permitestock": true,
  "stockactual": 20,
  "activo": true
}
```
### Respuesta 201

```json
{ "id": 15 }
```
### Errores
- 400 → Validación Zod
- 409 → Reglas de negocio (stock, categoría inexistente, etc.)
- 409 → Código de barras duplicado

## PUT /api/productos/:id
Actualiza un producto.

### Roles
- ADMIN ✓
- VENDEDOR ✗ → 403

### Body
```json
{
  "preciolista": 2600,
  "activo": true
}
```
### Respuesta 200
El producto actualizado.

### Errores
- 404 → Producto inexistente
- 400 → Validación de forma
- 409 → Reglas de negocio

## GET /api/productos/:id
Un producto (activo o no).

### Roles
- ADMIN ✓
- VENDEDOR ✓

### Errores
- 400 → id no numérico
- 404 → Producto inexistente

## DELETE /api/productos/:id
Baja lógica: pone `activo = false`. El producto deja de aparecer en el catálogo y no se puede vender, pero la fila queda porque hay ventas que lo referencian.

### Roles
- ADMIN ✓
- VENDEDOR ✗ → 403

### Respuesta 200
El producto con `activo: false`.

### Errores
- 404 → Producto inexistente

# 3. Categorías

## POST /api/categorias

Crea una categoría. La pantalla web usa una Server Action; tanto esta como el endpoint validan con el mismo schema y guardan mediante `lib/db/categorias.ts`.

### Roles

- ADMIN: permitido.
- VENDEDOR y PENDIENTE: 403.
- Sin sesión: 401.

### Body

```json
{ "nombre": "Bebidas", "activa": true }
```

`nombre` es obligatorio, se recortan sus espacios y admite hasta 100 caracteres. `activa` es opcional y por defecto vale `true`. El nombre debe ser único según la restricción de la base de datos.

### Respuesta 201

```json
{ "id": 1, "nombre": "Bebidas", "activa": true }
```

### Errores

- 400: JSON inválido o datos que no cumplen la validación.
- 401: sin sesión.
- 403: rol sin permiso.
- 409: nombre duplicado.
- 500: error inesperado.

# 4. Clientes
## GET /api/clientes
Clientes activos, ordenados por nombre (máximo 200).

Roles: ADMIN ✓ / VENDEDOR ✓

## GET /api/clientes/:id
Un cliente (activo o no).

Roles: ADMIN ✓ / VENDEDOR ✓

### Errores
- 400 → id no numérico
- 404 → Cliente inexistente

## POST /api/clientes
Roles: ADMIN ✓ / VENDEDOR ✓

###Body
```json
{
  "nombre": "Carlos López",
  "documento": "30123456",
  "telefono": "3415551234"
  "activo": true
}
```
### Errores
- 400 → Validación de forma
- 409 → Documento duplicado
- 409 → Reglas de negocio (cliente inactivo con movimientos, etc.)

## PUT/api/clientes/:id
Roles: ADMIN ✓

### Errores
- 404 → Cliente inexistente
- 409 → Documento duplicado
- 409 → No se puede desactivar cliente con movimientos

## DELETE /api/clientes/:id
Baja lógica: pone `activo = false`. El cliente no puede comprar, pero la fila queda por sus ventas y su cuenta corriente.

Roles: ADMIN ✓ / VENDEDOR ✗ → 403

### Errores
- 404 → Cliente inexistente
- 409 → El cliente tiene movimientos en cuenta corriente

# 5. Ventas
## GET /api/ventas
Lista las ventas que el usuario puede ver, de a 50, las más nuevas primero. Paginación con `?pagina=N` (empieza en 1).

### Roles y pertenencia
- ADMIN ✓ → ve todas
- VENDEDOR ✓ → ve **solo las que registró él** (el id de la sesión va en el WHERE)
- Sin sesión ✗ → 401

### Errores
- 400 → `pagina` inválida

## GET /api/ventas/:id
Una venta con su detalle.

- ADMIN: cualquier venta.
- VENDEDOR: solo las suyas. Una venta de otro vendedor responde **404**, igual que si no existiera (403 confirmaría que existe).

## GET /api/ventas/:id/comprobante
El ticket de la venta en PDF (58 mm), descargable para imprimir. Se genera al pedirlo, así que no depende de Supabase Storage. La respuesta incluye `Content-Disposition: attachment`.

- ADMIN: cualquier venta.
- VENDEDOR: solo las suyas. Una venta de otro vendedor responde **404**.
- PENDIENTE ✗ → 403
- Sin sesión ✗ → 401

### Errores
- 400 → el id no es un número
- 404 → la venta no existe o no es visible para este usuario

## GET /api/ventas/mias
Las ventas del vendedor autenticado. Para un VENDEDOR es lo mismo que `GET /api/ventas`.

Roles
- VENDEDOR ✓
- ADMIN ✗ → 403

## POST /api/ventas
Registra una venta. El usuario de la venta sale de la sesión.

### Roles
- ADMIN ✓
- VENDEDOR ✓

### Body
Solo producto y cantidad. **El precio, el subtotal y el total los calcula el servidor** con el precio de lista del catálogo; si el body trae esos campos, se ignoran.
```json
{
  "clienteid": 12,
  "tipopago": 0,
  "detalles": [
    { "productoid": 1, "cantidad": 2 }
  ]
}
```
`tipopago`: 0 = contado, 1 = cuenta corriente.

### Reglas de negocio
- Cliente debe existir y estar activo (si se envía)
- Producto debe existir y estar activo
- Precio unitario = `preciolista` del producto
- Solo se descuenta stock de productos con `permitestock = true`
- **Stock insuficiente no bloquea la venta** (ADR 0004): el stock queda negativo y la respuesta trae una advertencia
- La venta y el descuento de stock se guardan en una sola transacción

### Respuesta 201
La venta creada, con `advertencias` (vacío si no hubo problemas de stock):
```json
{
  "id": 88,
  "total": 5000,
  "detalleventa": [{ "productoid": 1, "cantidad": 2, "preciounitario": 2500, "subtotal": 5000 }],
  "advertencias": ["Stock insuficiente para GASEOSA: había 1 y se vendieron 2. El stock queda en negativo, hay que ajustarlo."]
}
```
### Errores
- 400 → Validación de forma (sin productos, cantidad ≤ 0, tipopago distinto de 0/1)
- 409 → Cliente o producto inexistente o inactivo

# 6. Cuenta Corriente
## GET/api/cuentacorriente/:clienteid
Devuelve hasta 50 movimientos pendientes en orden FIFO, valorizados al precio actual, el total de deuda y el saldo a favor. Acepta `?pagina=N`.

### Roles
- ADMIN ✓
- VENDEDOR ✓

### Respuesta 200
```json
{
  "clienteid": 12,
  "pendientes": [
    {
      "movimientoid": 101,
      "ventaid": 88,
      "productoid": 1,
      "nombre": "GASEOSA",
      "cantidad": 2,
      "fecha": "2024-09-01T00:00:00.000Z",
      "precioUnitario": 2500,
      "subtotalActual": 5000
    }
  ],
  "totalPendientes": 1,
  "totalDeuda": 5000,
  "saldoAFavor": 500,
  "pagina": 1,
  "porPagina": 50,
  "totalPaginas": 1
}
```
# 7. Movimientos (Fiado)
No hay un endpoint aparte: los movimientos de deuda se registran solos dentro de `POST /api/ventas` cuando `tipopago = 1` (cuenta corriente), en la misma transacción que la venta. Una venta fiada sin cliente, o con Consumidor Final, responde 409.

# 8. Cobranza FIFO
## POST /api/cobranza
Liquida deuda por monto entregado.

### Roles
- ADMIN ✓
- VENDEDOR ✓

### Body
```json
{
  "clienteid": 12,
  "monto": 5000
}
```

### Reglas de negocio
- FIFO estricto
- Primero se consume el saldo a favor anterior
- No se fracciona ni se saltea el pendiente más antiguo
- Si el monto no completa el próximo producto, ese producto sigue pendiente y el remanente queda como saldo a favor
- Si sobra luego de liquidar productos, el excedente queda como saldo a favor
- La cobranza y sus movimientos se guardan en una transacción

### Respuesta 200
```json
{
  "cobranzaid": 501,
  "clienteid": 12,
  "montoRecibido": 5000,
  "pagados": [
    { "ventaid": 88, "productoid": 1, "nombre": "GASEOSA", "cantidad": 2, "precioPagado": 2500, "importe": 5000 }
  ],
  "deudaAntes": 5000,
  "deudaRestante": 0,
  "saldoAFavorUsado": 0,
  "saldoAFavorGenerado": 0,
  "saldoAFavor": 0
}
```

`cobranzaid` es el número del cobro: el id de su movimiento de pago. Con ese número se pide el comprobante.

## GET /api/cobranza/:id/comprobante
El comprobante de liquidación en PDF (58 mm): cliente, monto recibido, productos liquidados y saldo a favor en ese momento. Se descarga mediante `Content-Disposition: attachment`. Se puede volver a pedir: no cambia aunque después haya otros cobros.

### Roles
- ADMIN ✓
- VENDEDOR ✓
- PENDIENTE ✗ → 403
- Sin sesión ✗ → 401

### Errores
- 400 → el id no es un número
- 404 → no existe un cobro con ese número

# 8b. Usuarios (ABM, solo ADMIN)
Quien entra por primera vez con Google queda con rol `PENDIENTE` y no puede usar ningún endpoint (403) hasta que un ADMIN le asigne un rol desde acá.

## GET /api/usuarios
Lista usuarios (máximo 50, los más nuevos primero).

Query opcional: `?rol=PENDIENTE` (o `ADMIN`, `VENDEDOR`).

### Roles
- ADMIN ✓
- VENDEDOR / PENDIENTE ✗ → 403
- Sin sesión ✗ → 401

### Respuesta 200
```json
[
  { "id": 4, "nombre": "Juana", "email": "juana@gmail.com", "rol": "PENDIENTE", "activo": true }
]
```
### Errores
- 400 → rol inválido en la query

## PATCH /api/usuarios/:id
Cambia el nombre, el rol o el estado de un usuario. Solo se pueden mandar `nombre`, `rol` y `activo`, y alcanza con mandar lo que cambia. El `nombre` es el que se ve en el sistema: no cambia el de la cuenta de Google.

### Body
```json
{ "nombre": "Juana Pérez", "rol": "VENDEDOR", "activo": true }
```
### Respuesta 200
El usuario actualizado (mismo formato que en la lista).

### Errores
- 400 → body vacío, nombre vacío o de más de 150 caracteres, rol inexistente o campos que no se pueden cambiar (ej. `email`)
- 403 → quien llama no es ADMIN
- 404 → el usuario no existe
- 409 → un ADMIN intenta quitarse el rol o desactivarse a sí mismo

# 9. Errores globales
### 400 — Error de validación
```json
{
  "error": "Validación fallida",
  "detalles": { "campo": "El nombre es obligatorio" }
}
```
### 401 — No autenticado
```json
{ "error": "No autenticado" }
```
### 403 — No autorizado
```json
{ "error": "No autorizado" }
```
### 404 — No encontrado
```json
{ "error": "Recurso inexistente" }
```
### 409 — Regla de negocio
```json
{
  "error": "Regla de negocio",
  "detalles": "stock insuficiente"
}
```
# 10. Matriz de permisos
| Endpoint	| ADMIN | VENDEDOR |	Sin sesión |
|-----------|-------|----------|-------------|
|GET /api/productos|✓|✓|✗|
|POST /api/productos|✓|✗|✗|
|POST /api/categorias|✓|✗|✗|
|PUT /api/productos/:id|✓|✗|✗|
|GET /api/productos/:id|✓|✓|✗|
|DELETE /api/productos/:id|✓|✗|✗|
|GET /api/clientes|✓|✓|✗|
|POST /api/clientes|✓|✓|✗|
|PUT /api/clientes/:id|✓|✗|✗|
|GET /api/clientes/:id|✓|✓|✗|
|DELETE /api/clientes/:id|✓|✗|✗|
|GET /api/ventas|✓|✓|✗|
|GET /api/ventas/:id/comprobante|✓|✓|✗|
|GET /api/ventas/mias|✓|✓|✗|
|POST /api/ventas|✓|✓|✗|
|GET /api/cuentacorriente/:clienteid|✓|✓|✗|
|POST /api/cobranza|✓|✓|✗|
|GET /api/cobranza/:id/comprobante|✓|✓|✗|
|GET /api/usuarios|✓|✗|✗|
|PATCH /api/usuarios/:id|✓|✗|✗|

El rol `PENDIENTE` no tiene acceso a ningún endpoint (403 en todos).
