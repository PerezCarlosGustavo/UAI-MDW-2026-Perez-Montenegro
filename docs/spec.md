# Especificación del sistema

> Este documento **es** el relevamiento de requerimientos del proyecto (eje metodológico, clase 2).
> Se completa en la clase 2 y se mantiene actualizado todo el cuatrimestre.
> Regla práctica: si una funcionalidad no está acá, no se implementa.

## 1. El problema

**Para quién:** Dueño y vendedores de un local comercial de barrio (almacén, kiosco y venta de bebidas).
**Qué hace hoy sin el sistema:** Registra ventas en un sistema de escritorio legacy desactualizado, gestionando las cuentas corrientes (fiados) congelando precios en pesos, lo que genera pérdidas de capital frente a la inflación.
**Qué mejora:** Centraliza el catálogo en la nube, agiliza el cobro en mostrador con escáner e indexa las cuentas corrientes por unidades de producto para preservar el valor del capital de trabajo del comercio.
**Product Owner:** Carlos Roberto Perez. Las reglas de negocio de la sección 6 se relevaron consultándolo a él: el fiado indexado por unidades, la cancelación FIFO sin fraccionar, el saldo a favor y que la falta de stock no frene la caja.

## 2. Roles

| Rol | Quién es | Qué puede hacer que el otro no |
|---|---|---|
| Administrador | Propietario o encargado del comercio. | Gestionar el CRUD de productos y categorías, actualizar precios de lista, ajustar stock, administrar usuarios y consultar reportes/métricas globales. |
| Vendedor | Cajero u operador del punto de venta en mostrador. | Registrar ventas al contado o fiadas, procesar cobranzas/entregas de deuda de clientes y emitir/enviar comprobantes digitales. No puede modificar precios de lista ni ver métricas administrativas. |

## 3. Entidades

Los sustantivos que aparecen en las historias de usuario. De acá sale el modelo de datos.

| Entidad | Qué representa | Se relaciona con |
|---|---|---|
| **Categoria** | Clasificación de rubros del comercio (Bebidas, Kiosco, Limpieza, etc.). | **1-N** con `Producto`. |
| **Producto** | Artículos comercializados en el almacén con su precio de lista, código de barras, indicador de si controla stock (`permiteStock: boolean`) y stock actual. | **N-1** con `Categoria`, **N-M** con `Venta` (vía `DetalleVenta`), **1-N** con `CuentaCorrienteItem`. |
| **Cliente** | Clientes registrados para la gestión de Cuenta Corriente y saldos a favor. | **1-N** con `Venta`, **1-1** con `CuentaCorriente`. |
| **Venta** | Cabecera de la transacción realizada en caja (al contado o fiada). | **N-1** con `Cliente` (opcional), **N-1** con `Usuario`, **1-N** con `DetalleVenta`. |
| **DetalleVenta** | Línea del ticket que resuelve la relación N-M entre Venta y Producto para ventas liquidadas. | **N-1** con `Venta`, **N-1** con `Producto`. |
| **CuentaCorriente** | La cuenta de un cliente. Se crea con su primera venta fiada. | **1-1** con `Cliente`, **1-N** con `CuentaCorrienteMovimiento`. |
| **CuentaCorrienteMovimiento** | Historial de la cuenta: deuda en unidades, producto liquidado, pago recibido, saldo a favor generado y usado. La deuda y el saldo se calculan desde acá (ADR 0008). | **N-1** con `CuentaCorriente`, **N-1** con `Venta` y `Producto` (opcionales). |

## 4. Historias de usuario

Formato: **Como** <rol>, **quiero** <acción>, **para** <beneficio>.
Cada historia lleva su criterio de aceptación: cómo se verifica que está terminada.

### H1 — Autenticación y control de acceso
**Como** *usuario*, **quiero** iniciar sesión con mi cuenta de Google, **para** acceder a las funcionalidades de mi rol. (Decisión en ADR 0007.)

Criterios de aceptación:
- [x] Dado un usuario que entra por primera vez con Google, el sistema lo registra con rol PENDIENTE y le muestra que su cuenta espera aprobación; con ese rol toda la API responde 403. Solo un ADMIN puede asignarle otro rol.
- [x] Dado un usuario registrado y activo, cuando inicia sesión con Google, el sistema lo redirige al POS con los permisos de su rol.
- [x] Dado un usuario registrado, cuando un ADMIN le cambia el nombre desde Usuarios, el sistema lo muestra con el nombre nuevo, y volver a entrar con Google no lo pisa. Un nombre vacío se rechaza. Ningún otro rol puede cambiar nombres.
- [x] Caso de error: cuando se intenta usar la API sin sesión, responde 401; con un rol sin permiso, 403. Un usuario desactivado deja de estar autenticado.

#### H2 — CRUD de Productos y Alerta de Stock
**Como** *administrador*, **quiero** registrar, editar y actualizar productos indicando si gestionan stock o no, **para** mantener el catálogo ordenado y controlar el inventario de los artículos empaquetados.

Criterios de aceptación:
- [x] Dado que el administrador completa los datos de un producto, cuando activa o desactiva la casilla "Gestiona Stock", el sistema habilita o deshabilita los campos de `stockActual` y `stockMinimo`.
- [x] Caso de error / Alerta: cuando el stock de un producto que gestiona stock (`permiteStock = true`) llega a su `stockMinimo` o queda por debajo, el sistema lo resalta en el catálogo con un indicador visual de alerta.
- [x] Dado que hay productos activos con stock bajo, cuando un administrador o un vendedor entra al Inicio, el sistema muestra cuántos hay para reponer y un enlace al catálogo filtrado solo por esos productos. Si no hay ninguno, no muestra el aviso.

#### H3 — Venta al Contado en POS (Atajos + Lector + Stock Negativo)
**Como** *vendedor*, **quiero** escanear o buscar productos ágilmente y cobrar al contado en el POS, **para** atender rápido en el mostrador independientemente de si el producto descuenta stock o no.

Criterios de aceptación:
- [x] Dado que el vendedor cobra una venta, el sistema descuenta unidades únicamente para aquellos productos que tengan `permiteStock = true`. Para los productos pesables o sin control (`permiteStock = false`), omite el descuento de inventario.
- [x] Manejo de stock insuficiente: si un producto con `permiteStock = true` se vende con stock insuficiente o en cero, el sistema muestra una advertencia visual pero **permite completar la venta**, dejando el saldo en negativo para no frenar la atención en caja.

### H4 — Imputación de Fiado a Cuenta Corriente
**Como** *vendedor*, **quiero** imputar una compra fiada a la Cuenta Corriente de un cliente guardando las unidades de producto, **para** no congelar el precio en pesos frente a la inflación.

Criterios de aceptación:
- [x] Dado que se selecciona la forma de pago "Cuenta Corriente" y un cliente válido, cuando se confirma la venta, el sistema crea la cuenta corriente si no existe y registra un movimiento asociado a la venta por cada producto y cantidad, dentro de la misma transacción.
- [x] Caso de error: cuando se intenta procesar una venta en cuenta corriente sin seleccionar un cliente registrado, o seleccionando Consumidor Final, el sistema bloquea la acción y exige seleccionar o crear un cliente.

### H5 — Cobranza de Deuda por Monto (FIFO sin Fraccionar)
**Como** *vendedor*, **quiero** ingresar un monto entregado por el cliente para saldar deuda, **para** que el sistema cancele los productos fiados en orden cronológico a precio de hoy y acredite el sobrante.

Criterios de aceptación:
- [x] Dado que el cliente entrega dinero en efectivo, cuando el vendedor registra el cobro, el sistema cotiza los ítems pendientes al precio del día, salda al 100% los productos que alcance a cubrir el dinero (FIFO), guarda su precioPagado y acredita cualquier sobrante como saldo a favor en la cuenta corriente del cliente.
- [x] Caso de error: cuando el dinero entregado no alcanza para cubrir la totalidad del producto más antiguo de la lista, el sistema no fracciona el producto, no lo marca como pagado y acumula todo el dinero como saldoAFavor.

### H6 — Generación de Comprobante para Imprimir
**Como** *vendedor*, **quiero** imprimir el ticket PDF de la venta o del cobro, **para** entregar constancia de la operación realizada.

Criterios de aceptación:
- [x] Dado que se finaliza una venta o un cobro, cuando el vendedor elige descargar el comprobante, el sistema descarga el PDF en formato térmico de 58mm para poder imprimirlo.
- [x] Caso de error: cuando falla el servicio de almacenamiento externo (Supabase Storage), la venta no se revierte y el comprobante se puede imprimir igual, porque el PDF se genera al pedirlo.

### H7 — Reporte de Fiado
**Como** *administrador*, **quiero** ver qué clientes deben, cuánto y desde cuándo, **para** decidir a quién reclamarle primero.

Criterios de aceptación:
- [x] Dado que hay clientes con productos fiados sin pagar, cuando el administrador abre el reporte, el sistema los lista de mayor a menor deuda, con la deuda al precio de hoy, el saldo a favor y la fecha del producto impago más viejo, y muestra el total.
- [x] Cuando un cliente salda todos sus productos, deja de aparecer en el reporte.
- [x] Caso de error: cuando un vendedor intenta abrir el reporte, el sistema responde que la página no existe (404).

## 5. Flujo principal

El recorrido completo, paso a paso, del flujo que da valor al sistema (no un ABM).

1. El Vendedor inicia sesión en la aplicación y accede directamente a la interfaz del Punto de Venta (POS).
2. Agrega artículos al carrito escaneando los códigos de barras con la pistola USB o buscando por nombre/código con el teclado.
3. Presiona el atajo de teclado para seleccionar el tipo de venta (Al Contado o Cuenta Corriente).
4. Si es en Cuenta Corriente, selecciona el Cliente y confirma la transacción; si no tiene cuenta corriente, se crea, se registran las unidades físicas de cada producto como deuda y se descuenta el stock.
5. Días después, el cliente regresa al comercio a entregar dinero para saldar su cuenta.
6. El Vendedor abre la ficha del cliente en el módulo de Cuentas Corrientes e ingresa el monto entregado en efectivo.
7. El sistema ejecuta el algoritmo en el servidor: revaloriza los productos fiados al precio del día de hoy, cancela de forma cronológica (FIFO) los ítems cubiertos al 100% y guarda cualquier resto como saldoAFavor.
8. El sistema genera el comprobante de liquidación en PDF (formato térmico 58mm) y el Vendedor lo imprime para entregárselo al cliente.

### Mapa de pantallas

| Pantalla | Dirección | Roles | Paso del flujo | Escribe | Estado |
|---|---|---|---|---|---|
| Ingreso | `/ingresar` | Público | 1 | No | Hecha |
| Inicio | `/` | Todos | 1 | No | Hecha: avisa cuántos productos hay para reponer (no a un PENDIENTE) |
| Listado de ventas | `/ventas` | ADMIN, VENDEDOR (solo las suyas) | Consulta posterior al 4 | No | Listado de 10 ventas por página |
| Punto de venta | `/ventas/nueva` | ADMIN, VENDEDOR | 2 a 4 | Registra la venta | Muestra las 3 ventas recientes; falta el atajo de teclado del paso 3 |
| Detalle de venta | `/ventas/[id]` | ADMIN, VENDEDOR (solo las suyas) | Después del 4 | No | Hecha |
| Clientes | `/clientes` | ADMIN, VENDEDOR | 5 | No | Hecha: listado en servidor y buscador interactivo. Agregar navega al alta; Mostrar deuda navega al detalle |
| Alta de cliente | `/clientes/nuevo` | ADMIN, VENDEDOR | Previo al 4 (H4) | Crea un cliente mediante Server Action | Hecha: formulario en pantalla propia |
| Cuenta corriente del cliente | `/clientes/[id]` | ADMIN, VENDEDOR | 5 a 7 | Registra el cobro por Server Action y refresca la página | Hecha: lectura en servidor y `notFound()` si no existe |
| Productos | `/productos` | ADMIN, VENDEDOR (solo lectura) | Previo al flujo (H2) | No | Hecha: `?stock=bajo` muestra solo lo que hay que reponer |
| Categorías | `/categorias` | ADMIN | Previo al flujo | No | Listado paginado |
| Alta de categoría | `/categorias/nueva` | ADMIN | Previo al flujo | Crea una categoría mediante Server Action | Hecha |
| Alta y edición de producto | `/productos/nuevo`, `/productos/[id]/editar` | ADMIN | Previo al flujo (H2) | Crea y edita | Hecha |
| Usuarios | `/usuarios` | ADMIN | Previo al flujo (H1) | Cambia nombre, rol y estado | Hecha |
| Reporte de fiado | `/reportes/fiado` | ADMIN | Consulta posterior al 4 (H7) | No | Hecha: 20 deudores por página |
| Comprobante | `/api/ventas/[id]/comprobante`, `/api/cobranza/[id]/comprobante` | ADMIN, VENDEDOR | 8 | No | Hecha: PDF de 58mm descargable desde la venta y al registrar el cobro. El cobro todavía no se puede reimprimir desde la pantalla |

**Navegación de clientes.** El alta y la cuenta corriente se muestran en pantallas propias, sin modales. Agregar abre `/clientes/nuevo`; al guardar correctamente o cancelar se vuelve a `/clientes`. Mostrar deuda abre `/clientes/[id]`. Editar y Eliminar permanecen visibles y deshabilitados hasta su implementación.

**Categorías.** El administrador consulta el listado paginado en `/categorias` y elige Agregar para abrir `/categorias/nueva`. El nombre es obligatorio y único; al guardar o cancelar se vuelve al listado. El formulario crea categorías activas. La creación también está disponible mediante `POST /api/categorias`, cuyo contrato se detalla en `docs/api.md`.

**A dónde lleva cada formulario.** Después de registrar una venta se queda en `/ventas/nueva`, con un enlace a la venta creada: en el mostrador lo siguiente es atender a otro cliente. Después de guardar un producto vuelve a `/productos`, porque un producto no tiene una ficha propia.

**Cliente en el punto de venta.** El vendedor busca clientes activos por nombre o documento y selecciona uno de los resultados. Para cuenta corriente es obligatorio seleccionar un cliente distinto de Consumidor Final. Las ventas recientes se cargan independientemente del formulario.

## 6. Reglas de negocio

Las restricciones que **no** son obvias y que la IA no puede adivinar. Estas son las que hay que revisar a mano.

- **Indexación por unidades físicas:** Al fiar una compra, el valor adeudado no se congela en pesos; se guardan las unidades de los productos y la deuda total en pesos se calcula dinámicamente multiplicando las unidades pendientes por el precio actualizado en el catálogo.
- **Cancelación FIFO sin fraccionar:** El cobro por monto entregado salda los ítems pendientes desde el más antiguo al más reciente. Un producto solo se marca como PAGADO si el pozo disponible cubre el 100% de su valor al precio de hoy. No se saldan fracciones de producto.
- **Acreditación de saldo a favor:** Cualquier sobrante en pesos resultante de un pago que no alcance para cubrir un producto entero, se registra como movimiento de saldo a favor en la cuenta corriente y se utiliza automáticamente como crédito en la siguiente liquidación.
- **Reporte de fiado:** Un cliente figura como deudor mientras tenga productos sin saldar, aunque esté dado de baja. Se ordena de mayor a menor deuda al precio de hoy y, si deben lo mismo, va primero el que debe hace más tiempo. El saldo a favor se muestra aparte y no se resta de la deuda, porque recién se usa en el próximo cobro.
- **Inmutabilidad de ventas al contado o saldadas:** El precio unitario de las ventas al contado o de los productos fiados ya saldados (precioPagado) se congela permanentemente al momento exacto de la transacción de cobro.
- **Control selectivo de stock (`permiteStock`):** El inventario solo se descuenta para productos que tengan habilitado el indicador `permiteStock = true` (artículos envasados o empaquetados). Los productos fraccionados o pesables (panadería, fiambre) no descuentan stock ni generan alertas de inventario.
- **Alerta de stock mínimo:** Un producto tiene stock bajo cuando está activo, tiene `permiteStock = true`, tiene un `stockMinimo` cargado y su stock actual es menor o igual a ese mínimo. Sin mínimo cargado no hay alerta.
- **Permisividad de stock (Stock Negativo):** La falta de stock registrado en productos con `permiteStock = true` no bloquea la caja. La venta se procesa normalmente dejando el stock en saldo negativo para no paralizar la atención al cliente, requiriendo un ajuste posterior por el administrador.


## 7. Requisitos no funcionales --MEELS

### Mantenibilidad
- El backend debe tener funciones puras para reglas de negocio y validaciones.
- El acceso a datos debe centralizarse en un único cliente Prisma.
- Las rutas deben seguir la estructura del App Router sin lógica duplicada.

### Escalabilidad
- El sistema debe soportar 10 vendedores operando en simultáneo sin degradación perceptible.
- Las consultas de ventas deben paginarse para evitar cargas masivas.

### Eficiencia
- La carga del POS debe ser menor a 1 segundo en condiciones normales.
- Las búsquedas de productos deben resolverse en menos de 150 ms.

### Logging
- Todas las ventas y cobranzas deben registrar timestamp y usuario.
- Los errores deben registrarse en consola del servidor y en Vercel Logs.

### Seguridad
- Las rutas deben requerir sesión y rol válido.
- Los datos sensibles (tokens, secrets) deben estar en variables de entorno.
- No se debe exponer información de otros usuarios (pertenencia).

### Usabilidad

Los cinco criterios del material de la clase 2, convertidos en algo **medible**. Reemplacen los
ejemplos por los de su dominio: lo que importa es que se pueda verificar, no que suene bien.

- **Eficiencia:** La carga y cobro de una venta al contado de 3 productos se realiza en 4 interacciones o menos (3 escaneos + 1 tecla de cobro F2).
- **Errores:** Si falta un campo obligatorio al dar de alta un producto o cliente, el sistema resalta el campo con error mediante la validación de Zod y no borra los datos ya completados en el formulario.
- **Aprendizaje:** Un vendedor nuevo puede buscar un producto, agregarlo al carrito y realizar una venta al contado en menos de 2 minutos sin requerir explicación.
- **Recuerdo:** La pantalla del Punto de Venta (POS) está a un solo clic desde el acceso «Registrar una venta» del inicio.
- **Satisfacción:** Se prueba la interfaz con el dueño de un comercio de barrio antes del Demo Day obteniendo la validación operativa.

### Accesibilidad

Esta lista es **igual para todos los proyectos**: no hay que adaptarla, hay que cumplirla.

- Navegación completa por teclado con foco visible.
- Labels asociados a todos los inputs.
- Texto alternativo en imágenes informativas.
- Contraste mínimo 4.5:1.
- Errores comunicados con texto, no solo color.

## 8. Integración externa

**Cuál:** Supabase Storage para almacenar tickets PDF y @react-pdf/renderer para generarlos.
**Para qué:** Guardar el comprobante de la venta en el bucket `Facturas` y generar el PDF que se imprime para el cliente.
**Qué pasa si se cae:** La subida a Supabase Storage tiene un timeout de 10 segundos. Si falta la configuración, falla la subida o vence el timeout, se registra el error y la operación devuelve `null`; la venta no se revierte y el PDF generado se devuelve y puede guardarse localmente.

## 9. Fuera de alcance

Lo que decidimos **no** hacer, para no volver a discutirlo en la clase 12.

- Facturación electrónica directa con AFIP / ARCA (WSFE).
- Envío del comprobante por correo electrónico: el almacén lo entrega impreso en la térmica de 58mm.
- Control de depósitos remotos o gestión multi-sucursal.
- Integración por hardware/puerto serie con balanzas electrónicas (los productos pesables/fraccionados no descuentan stock y se cargan definiendo la unidad o monto en el POS).
- Módulo de compras automatizadas o pedidos automáticos a proveedores.
- Programas de puntos, cupones o fidelización de clientes.

## 10. Supuestos del sistema
- Los precios de lista se actualizan manualmente por el administrador.
- Los productos pesables o fraccionados no descuentan stock.
- El cliente puede tener saldo a favor ilimitado.
- El vendedor no puede editar ventas ya registradas.
- Las ventas no se anulan; se corrigen con movimientos posteriores.
- El sistema no maneja múltiples sucursales ni depósitos.
- El POS siempre funciona con conexión a internet (no hay modo offline).
- El precioPagado de ventas al contado es inmutable.
- El monto entregado en cobranza siempre es en pesos argentinos.

## 11. Glosario
- POS: Punto de Venta.
- CuentaCorrienteMovimiento: Registro del historial de una cuenta corriente; la deuda en unidades es uno de sus tipos.
- SaldoAFavor: Crédito en pesos disponible para el cliente.
- FIFO: First In, First Out (orden cronológico).
- PrecioPagado: Precio final congelado al momento de liquidar un ítem fiado.
- PermiteStock: Indicador booleano que determina si un producto descuenta stock.
- StockNegativo: Situación permitida donde el inventario queda por debajo de cero.
- Venta Fiada: Venta cuyo pago se difiere y se registra en cuenta corriente.
