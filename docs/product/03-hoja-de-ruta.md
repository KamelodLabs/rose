# Hoja de ruta

Propuesta del equipo de front, pendiente del visto bueno del encargado (Q-05).

## El MVP: del catálogo al campo

Los reportes de campo por sí solos no distinguen a Duspine: Buildpeer ya los ofrece (Etapa 01 §6.2).
Lo que sí la distingue es ligar el presupuesto con lo que pasa en campo y prevenir faltantes de
material (Etapa 01 §7.1). Por eso el MVP sigue este camino:

1. Se importa el catálogo de conceptos del presupuesto existente.
2. Se asignan tareas ligadas a conceptos y frentes.
3. El cabo reporta la cantidad ejecutada con fotos y audio, aunque no haya señal.
4. El residente aprueba o corrige, con motivo.
5. El avance físico aprobado se compara contra lo programado.

La bitácora y las evidencias son parte de ese camino, no un módulo aparte.

La Etapa 01 también marca como P0 el programa de obra, los planos y los materiales. Ella misma aclara
que P0 no significa construir todas las soluciones de inmediato (§3.1). Las fases 1 y 2 juntas cubren
el P0; la fase 1 es el primer piloto que se puede usar en una obra.

## Fases

| Fase                     | Contenido                                                                                                                                                                                                                                                           | Problemas que ataca (Etapa 01 §3.1)             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 0. Plataforma            | Constructoras, identidad única, membresías con fecha de fin, roles por obra (varios residentes por especialidad), cuadrillas, obreros sin cuenta, registro de auditoría, login en web y móvil                                                                       | H-005, H-013, H-014                             |
| 1. Del catálogo al campo | Importar el presupuesto (plantilla Duspine y selección de columnas), tareas por concepto y frente, reporte del cabo sin señal, aprobación, bitácora operativa con notas tipo, notificaciones push (incluye anuncios con "enterado"), transcripción, resumen de Dosp | H-001, H-003, H-004, H-006, H-009, H-010, H-017 |
| 2. Materiales y programa | Solicitud, autorización, compra y recepción con diferencias; almacén y devoluciones; actividades con dependencias y ruta crítica; importación del programa; planos con versiones, disponibles sin señal                                                             | H-002, H-007, H-008, H-015, H-019               |
| 3. Control económico     | Estimaciones con tope de lo contratado, anticipo y amortización, curva S (programado, físico, costo ejercido y cobrado), inspecciones de seguridad (NOM-031), tablero de varias obras                                                                               | H-011, H-012, H-022                             |
| Después                  | Precios unitarios propios, órdenes de cambio, BIM, reconocimiento avanzado de Excel, bitácora contractual, suscripción individual de externos, maquinaria                                                                                                           | H-016, H-018, H-021                             |

Por DEC-017 la importación del programa (barras pintadas) se adelantó a la fase 2 y la lectura de
ese formato al reconocimiento avanzado de Excel. Las dependencias y la ruta crítica calculada siguen
en la fase 2.

H-020 (complejidad del software especializado) es transversal: se atiende con el diseño en todas las
fases.

## El front mientras tanto

Las pantallas ya existen con datos de demostración (`fromFixture`). Cada una se conecta a la API en su
fase; hasta entonces sigue como está.

| Pantalla            | Ruta web     | Se conecta en                                                                                                                                                      |
| ------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Selector de obra    | (shell)      | Fase 0                                                                                                                                                             |
| Dosp (inicio)       | `/`          | Fase 1: resumen de lo reportado (ver Q-04)                                                                                                                         |
| Resumen, desde Dosp | `/resumen`   | Fase 1 para el avance; fase 3 para el dinero                                                                                                                       |
| Campo               | `/campo`     | Fase 1                                                                                                                                                             |
| Alertas             | `/alertas`   | Fase 1, como anuncios                                                                                                                                              |
| Evidencia           | `/evidencia` | Ya: incidencias en SQLite local, con fotos, ubicación, dispositivo e historia (DEC-031 a DEC-033); fase 1 con la API; fase 2 para planos y actas                   |
| Programa            | `/programa`  | Ya: Excel → Gantt en SQLite local, varios por obra, alta en 3 pasos, ciclo de vida y fin movible (DEC-017, DEC-018, DEC-020, DEC-027 a DEC-029); fase 2 con la API |

Hoy el modelo de alertas del front (`webRose/src/features/alerts/model/alert.ts`) trata cada alerta
como incidencia con estado. Al conectarlo se separa en dos: anuncio (de gerencia a campo, con
"enterado") y alerta de riesgo (la genera el sistema o Dosp). Las incidencias viven en Evidencia
(DEC-031).

## Ejemplo: por qué los materiales van en el programa

La Etapa 01 incluye una red de actividades ilustrativa (no es el contenido del DWG):

```mermaid
flowchart LR
  P[Preliminares · 5 días] --> C[Cimentación · 15 días]
  C --> E[Estructura · 20 días]
  C --> K[Compras de acabados · 10 días]
  E --> A[Acabados · 12 días]
  K --> A
```

La ruta crítica es Preliminares, Cimentación, Estructura y Acabados: 52 días. Las compras de acabados
corren en paralelo con la estructura y tienen 10 días de holgura. Si la compra se atrasa más de 10
días, mueve la fecha de terminación de toda la obra. Duspine debe avisarlo antes de que ocurra: es el
"control preventivo de materiales" de la fase 2.
