# Finis · Gestión de gastos (PWA)

Cartera digital personal hecha con **Next.js 16**. Tras la primera visita queda disponible **sin conexión**, guarda todo
en `localStorage` y avisa con una **notificación nativa del sistema** cuando los gastos llegan al **80 %** del presupuesto.

## Interfaz

| Dispositivo | Navegación y distribución |
| --- | --- |
| Escritorio (≥ 1024 px) | Barra lateral con acción principal, mini medidor de presupuesto y estado de conexión. Paneles en rejilla de 12 columnas, tabla densa de movimientos con acciones por fila. Atajos: **N** = nuevo movimiento, **/** = buscar. |
| Tablet (768–1023 px) | Riel de iconos a la izquierda y paneles en dos columnas. Movimientos en lista agrupada por día. |
| Móvil (< 768 px) | Barra superior compacta y navegación inferior con botón central **+**. El formulario se abre como hoja inferior. Filtros plegables. |

Vistas (navegación por `#/…`, todas disponibles sin conexión): **Resumen**, **Movimientos**, **Estadísticas** y **Ajustes**.

Sistema de diseño: tokens de color en `app/globals.css` (tema claro y oscuro), componentes base en `components/ui/` (Button, Dialog, Field/Input/Select, Segmented, Panel, BudgetStatus, EmptyState).

## Requerimientos cubiertos

| Requerimiento | Dónde |
| --- | --- |
| Presupuesto límite configurable (por defecto $2,000.00 MXN) | **Editar límite** en Resumen o **Ajustes → Presupuesto** |
| Movimientos con concepto, monto, tipo, categoría y fecha; editar, duplicar y eliminar (con «Deshacer») | `components/movement-dialog.tsx`, `components/app-actions.tsx` |
| Saldo disponible, ingresos, egresos y barra de % consumido | `lib/store.ts` → `totals()`, `components/budget-meter.tsx` |
| Persistencia en `localStorage` | `lib/persisted.ts`, `lib/store.ts`, `lib/prefs.ts` |
| Toasts no bloqueantes de 3 s: verde = positivo, ámbar = gasto/aviso, rojo = eliminación/límite superado | `components/toaster.tsx` |
| Botón explícito para activar alertas (permiso asíncrono; si se niega la app sigue usable) | `components/alerts-toggle.tsx` |
| Notificación nativa al llegar al umbral (80 % por defecto) y al 100 %, disparada por el Service Worker | `lib/pwa.ts` y `public/sw.js` |
| Manifiesto, Service Worker con caché offline, indicador En línea / Modo offline, botón de instalación | `app/manifest.ts`, `public/sw.js`, `components/connection-status.tsx`, `components/install-button.tsx` |

**Saldo disponible** = presupuesto + ingresos − egresos. La barra mide egresos ÷ presupuesto.

### Funciones adicionales

- **Búsqueda inteligente**: sin importar acentos (`camion` encuentra «camión») y por monto (`>100`, `<50`, `=15`).
- **Filtros**: tipo, categoría, periodo (hoy, 7 días, 30 días, este mes, todo) y orden.
- **Registro rápido**: categorías frecuentes y repetir con un toque los gastos que más se repiten.
- **Estadísticas**: gasto total, promedio diario, mayor gasto, categoría principal, gasto por día/semana, flujo ingresos vs. egresos y desglose por categoría.
- **Ritmo de gasto**: cuántos días te alcanza el presupuesto al ritmo de los últimos 7 días.
- **Personalización**: tema (sistema, claro, oscuro) y umbral de alerta (70, 80 o 90 %).
- **Datos**: exportar CSV (compatible con Excel y protegido contra fórmulas), descargar y restaurar respaldo JSON, borrar todo (con confirmación).
- **Respaldo validado**: se rechazan archivos demasiado grandes o con movimientos inválidos, y se avisa si se omitieron registros dañados o duplicados.

## Ejecutar en local

```bash
npm install
npm run build
npm start          # http://localhost:3000
```

> El Service Worker se registra en producción y también en `localhost` (los navegadores tratan `localhost` como contexto seguro).
> La primera visita necesita conexión; después la app queda precacheada para abrirse en modo avión.

## Calidad

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript sin emitir
npm run check      # lint + typecheck
npm run build      # compilación de producción
```

No hay una suite de pruebas automatizadas todavía. La validación actual se apoya en ESLint, TypeScript y el build de Next.js.

## Seguridad y datos

- Todo el contenido se guarda en `localStorage`; la app no envía movimientos a ningún servidor.
- La exportación CSV neutraliza valores que Excel podría interpretar como fórmulas.
- La restauración de respaldos valida tamaño, formato, duplicados y límites de cantidad antes de reemplazar los datos.
- Next.js añade cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`.

## Desplegar con HTTPS (Vercel)

1. Sube el proyecto a GitHub (`git push`).
2. En <https://vercel.com/new> importa el repositorio y pulsa **Deploy** (no requiere configuración extra).
3. Vercel te da un dominio `https://<proyecto>.vercel.app` con HTTPS activo.

Alternativa por terminal: `npx vercel --prod` (te pedirá iniciar sesión).

## Guion de la evaluación (en el celular o emulador)

1. Abre la URL `https://…vercel.app` en Chrome (Android) y pulsa **Instalar** (o menú → *Instalar app*).
2. Abre la app instalada y pulsa **Activar** en el aviso de alertas (o **Ajustes → Notificaciones**) → *Permitir*.
3. Activa el **modo avión**. Cierra y vuelve a abrir la app: carga igual y el indicador dice **Modo offline**.
4. Toca **+**, registra un gasto (ej. *Pasaje del camión*, $500) → aparece el **Toast ámbar** y desaparece a los 3 s.
5. Registra otro gasto que supere el 80 % (ej. *Libros y copias*, $1,200 → 85 %) → llega la **notificación nativa**
   «Tu presupuesto está por agotarse». (En **Ajustes → Notificaciones** hay un botón **Enviar prueba**.)
6. Cierra la app, quita el modo avión, vuelve a abrirla: los datos siguen ahí.

En iPhone (iOS 16.4+), las notificaciones solo funcionan con la app **agregada a la pantalla de inicio** desde Safari.

## Probar offline en el escritorio (Chrome DevTools)

DevTools → **Application** → *Service workers* (verifica que esté activo) → pestaña **Network** → *Offline*. Recarga la página.
