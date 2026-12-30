---
spec: 010-gastos-ganancias
status: approved   # delegado por el usuario 2026-12-30 («tu implemente bb, sigue»); falta que vea las pantallas antes de integrar
exploration: loop
threshold: 80
floor: 3
budget: 5
accepted: c3
score: 85
system_version: 2.3.0
created: 2026-12-30
updated: 2026-12-30
---

# Diseño · 010 Gastos y ganancias

Hecho con `/design-spec 010` sobre `docs/design/system.md` 2.3.0. Criterios en la spec y en `design/criterios*.json`.
El aceptado son 7 páginas `candidatos/c3-<pantalla>.html` con los estilos reales de la app y datos de ejemplo.
Para recorrerlas: [ver.html](design/ver.html).

**Idea:** la libreta del dueño ya sumada. A la izquierda, lo que se anota; a la derecha, la misma nota del mostrador,
que baja renglón por renglón hasta lo que quedó.

## Candidatos

| Candidato | Puertas | KPIs | Rúbrica | Resultado | Informe |
|---|---|---|---|---|---|
| `c1` | no medido | no medido | — | descartado a la vista: a 1024 px la lista se encimaba con la cuenta; renglones apretados | — |
| `c2` | 9/10 | todos | — | descartado: a 1266 px el nombre del programa quedaba bajo «Mostrador» | `.ai/inspect/010-c2-<pantalla>/report.md` |
| `c3` | 10/10 en las 7 páginas | todos | Cuentas 85 · Anotar 82 | aceptado | `.ai/inspect/010-c3-<pantalla>/report.md` |

## Resultado

| Puerta o KPI | Objetivo | Medido a 1266, 1366 y 1920 px | |
|---|---|---|---|
| Puertas de `criterios.md` §2 | contraste, foco, colores del sistema, un `h1`, nada tapado, sin red | sin fallos | ✅ |
| G-sin-js | — | desactivada: el renderer siempre se dibuja con JavaScript (decisión de la 002) | ➖ |
| K1 · Lo que quedó y el periodo | a la vista | a la vista | ✅ |
| K2 · De dónde sale | seis renglones, a la vista y en orden | 6/6 | ✅ |
| K3 · Pérdida y piezas sin costo | con palabras | «Se perdió» y «Falta el costo de 2 piezas» | ✅ |
| K4 · Anotar un gasto | campos y «Guardar gasto» a la vista | 6/6 | ✅ |
| K5 · Total y tipos | a la vista con 5 gastos | a la vista | ✅ |
| K6 · Barra completa | desde 1024 px | completa, también a 1024 px (dos líneas) | ✅ |
| K7 a K10 | titulares, estabilidad, fuentes, muestras y teclas | dentro del objetivo; ninguna tecla escrita | ✅ |

| Rúbrica | Peso | Cuentas | Anotar | Evidencia |
|---|---|---|---|---|
| Jerarquía | 25 | 4 | 4 | `c3-cuentas` 1366 · manda lo que quedó; `c3-anotar` 1266 · manda «Guardar gasto» |
| Primera pantalla | 25 | 5 | 5 | cuánto quedó y qué se llevó más dinero, sin desplazarse |
| Coherencia con el sistema y la marca | 20 | 4 | 4 | la nota, el renglón elegible y las opciones ya existían |
| Lectura y ritmo | 15 | 4 | 4 | importes alineados; el desglose de piezas perdidas va más chico |
| Diferencia frente a una plantilla | 15 | 4 | 3 | la nota dentada; anotar es un formulario |

**La nota la puso quien hizo el diseño**, no un evaluador aparte: vale menos que las puertas y los KPIs, que sí mide un
programa. Decide la revisión del usuario, que aún no las ha visto.

## Imágenes de muestra

Ninguna.

## Pantallas

| Pantalla y estado | Página | Criterios |
|---|---|---|
| Cuentas con ganancia y un gasto quitado | `cuentas` | CA2, CA3, CA4, CA6, CA13 |
| Cuentas entre dos fechas, con pérdida y piezas sin costo | `perdida`, `sin-costo` | CA2, CA4, CA7 |
| Cuentas sin nada anotado | `vacia` | CA2 |
| Anotar un gasto · con errores | `anotar`, `anotar-error` | CA1, CA9 |
| Quitar | `quitar` | CA3 |

Sin página propia, porque son la misma pieza con otro texto: corregir y anotar un ingreso (misma captura), un gasto
quitado abierto, un fallo al guardar, salir con datos escritos, la bitácora y el aviso al restaurar.

## Componentes

- **Periodo:** cuatro opciones a la vista; «Otras fechas» muestra «Desde» y «Hasta». Abre en «Este mes».
- **La cuenta:** la nota del mostrador. Seis renglones con lo que resta en negativo, el desglose de piezas perdidas en
  chico si hubo, y «Quedó» a `--text-total` tras regla doble. En pérdida dice «Se perdió» y va en `--color-danger`. Un
  importe de nueve caracteres o más baja a `--text-h1` cuando no cabe.
- **Total por tipo:** una línea por tipo, de mayor a menor; solo los que tienen gasto.
- **Renglón de cuentas:** renglón elegible con fecha, concepto con su tipo debajo, forma e importe. El gasto lleva signo
  menos y el ingreso dice «ingreso». El quitado va tachado y con la etiqueta «Quitado»; abierto enseña quién y por qué.
- **Anotar:** importe y fecha juntos, tipo y concepto, y cómo se pagó en tres opciones. Sin tipo ni forma elegidos de
  antemano: hay que elegirlos. En un gasto aclara que las piezas para vender no van aquí.
- **Quitar:** diálogo con lo que se quita, «No se puede recuperar» y el motivo; el foco empieza en el motivo.
- **Barra:** siete secciones. Con menos de 1200 px, las secciones pasan a su propia línea.

## Cambios a incorporar al sistema

`docs/design/system.md` pasa a la versión 2.4.0. Sin colores ni medidas nuevas.

| Token, componente o regla | Modo | Valor (menor) | Valor (mayor) | Motivo |
|---|---|---|---|---|
| Barra de la app | corte 1200 px | secciones en su propia línea | una línea | siete secciones desde 1024 px |
| Componentes «La cuenta», «Renglón de cuentas» y «Periodo» | — | — | — | los de arriba |

## Movimiento

Ninguno nuevo.

## Accesibilidad

- Anotar, corregir y quitar con Tab, flechas en las opciones, Enter y Espacio, y también solo con ratón. Objetivos de 44 px.
- Al cambiar de periodo se anuncia lo que quedó. Los errores llevan ícono y texto; el foco va al primero.
- Cada renglón se nombra completo («Gasto: Renta de diciembre, $6,500.00»); «Quitado» también se lee.

## Decisiones

| Fecha | Tipo | Pregunta / conflicto | Decisión | Fuente |
|---|---|---|---|---|
| 2026-12-30 | diseño | ¿Cuentas y gastos en dos pantallas? | Una sola: se anota y se ve el efecto en la cuenta | /design-spec |
| 2026-12-30 | diseño | ¿Con qué periodo abre? | «Este mes»: la renta y los servicios se pagan por mes | /design-spec |
| 2026-12-30 | diseño | ¿Qué va primero en una ventana angosta? | La cuenta y después los gastos | /design-spec |
| 2026-12-30 | supuesto | ¿Cuántas piezas «Sin costo» se cuentan? | Piezas distintas; el detalle dice cuánto de cada una | /design-spec, por CA7 |
| 2026-12-30 | supuesto | Evaluador independiente | No se usó otro agente; se declara y decide el usuario | /design-spec |
