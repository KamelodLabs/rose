# PRD original de Duspine

> Fuente SRC-001. Copia del PRD recibido el 2026-12-01, sin cambios de contenido; solo se le dio
> formato Markdown. Donde choca con [01-decisiones.md](./01-decisiones.md), mandan las decisiones.

## PRD: Documento de Requisitos de Producto - Duspine

### 1. Introducción y Visión General

El objetivo de este documento es definir los requerimientos funcionales y no funcionales para
Duspine, una plataforma integral especializada para el sector construcción diseñada para resolver los
puntos de dolor operativos, de comunicación, de gestión de riesgos legales y de control de tiempo y
costo en proyectos de edificación e infraestructura.

### 2. Visión del Producto

Duspine centraliza la administración operativa de la obra y la comunicación directa entre el personal
de campo y la gerencia/oficina central, eliminando la dependencia de aplicaciones de mensajería
informal y proporcionando visibilidad en tiempo real sobre el avance físico y financiero de cada
proyecto.

### 3. Stakeholders y User Personas

- **Dueño / Gerencia Central:** Enfocado en la rentabilidad global, el flujo de caja, la visibilidad
  remota en tiempo real y la mitigación de riesgos legales y financieros.
- **Superintendente de Construcción:** Gestor técnico-contractual de múltiples obras, encargado de
  autorizar cambios extraordinarios, evaluar impactos presupuestales y garantizar la seguridad
  probatoria de la bitácora.
- **Residente de Obra / Supervisor:** Administrador e inspector de campo responsable del registro
  diario en bitácora, verificación visual del cumplimiento de cuadrillas, control de
  insumos/materiales y generación de reportes con notas de voz e imágenes.
- **Cabo de Oficio / Capataz / Cuadrillas Operativas:** Personal operativo a quienes se les asignan
  tareas diarias. La cadena de mando (supervisores) registra y valida su progreso en la plataforma
  sin requerir que el personal operativo gestione directamente la aplicación.

### 4. Módulos Funcionales

#### 4.1 Programa de Obra y Ruta Crítica

- **Visualización y Carga de Programa Maestro:** Soporte para la Ruta Crítica y Curva S de avance
  físico vs. financiero.
- **Análisis de Costos y Precios Unitarios:** Seguimiento detallado de precios unitarios, incluyendo
  márgenes de ganancia, porcentajes de desperdicio de materiales y cálculo directo de impactos
  presupuestales (ej. consumo de varillas, concreto, etc.).
- **Tiempos Críticos de Ejecución:** Monitoreo de tiempos clave por etapa constructiva, incluyendo
  tiempos de fraguado y curado de concreto para evitar retrasos en la ruta crítica.
- **Explosión de Insumos:** Desglose automatizado de materiales proyectados vs. consumidos para
  mitigar desperdicios y robos en campo.

#### 4.2 Reportes y Tareas de Campo

- **Gestión de Tareas Operativas:** Panel interactivo estilo Kanban/Trello para la asignación de
  actividades, definición de responsables, fechas límite e instrucciones claras.
- **Registro de Avance e Incidencias:** Captura de avances en campo mediante fotografías
  geolocalizadas y marcadas con fecha/hora.
- **Notas de Voz con Transcripción por IA:** Integración de grabación de audio en la app móvil con
  transcripción automática por IA (Whisper) para justificar incidencias o incumplimientos, enviando
  el reporte consolidado directamente a la oficina web sin requerir WhatsApp.

#### 4.3 Drive de Obra (DMS para Archivos y Datos)

- **Repositorio Centralizado:** Almacenamiento seguro para planos arquitectónicos, imágenes de
  avance, audios de campo y documentos contractuales.
- **Seguridad Probatoria y Bitácora:** Resguardo de evidencia digital inalterable para sustentar la
  Bitácora de Obra y auditorías legales.
- **Permisos de Uso Compartido:** Gestión de permisos flexibles por archivo o carpeta mediante enlace
  o correo electrónico (modos lectura o edición).

#### 4.4 Alertas del Administrador (Notificaciones Dirigidas)

- **Sistema de Anuncios Emergentes en Tiempo Real:** Emisión de avisos inmediatos en la interfaz de
  los dispositivos móviles (estilo alerta sísmica o emergente).
- **Segmentación de Destinatarios:** Posibilidad de emitir alertas globales a toda la obra o
  dirigidas a grupos, cuadrillas o usuarios específicos.

#### 4.5 Módulo de Inteligencia Artificial (AI Assistant)

- **Resumen Automático de Bitácora:** Análisis sintético de incidencias registradas en campo y notas
  de voz.
- **Detección de Patrones de Retraso:** Identificación preventiva de desviaciones en la ruta crítica
  y asistencia en la elaboración de reportes ejecutivos para gerencia.

### 5. Requerimientos No Funcionales

- **Seguridad y Permisos:** Control de acceso basado en roles (RBAC) con aislamiento multitenant
  estricto para proteger la información financiera y operacional de cada constructora.
- **Auditabilidad e Inmutabilidad:** Registro incorruptible de todas las entradas en la Bitácora de
  Obra y resguardo inalterable de evidencias fotográficas (con geolocalización) y de audio. Exclusión
  de firmas digitales externas pesadas en la fase inicial para mantener la plataforma ligera.
- **Disponibilidad y Accesibilidad:** Aplicación móvil optimizada para trabajo en campo con soporte
  de sincronización cuando la conectividad a internet sea limitada.
- **Monetización y Retención Externa:** Estructura que permite a profesionales externos conservar su
  cuenta e historial de datos mediante suscripción individual al concluir su participación en una
  obra específica.
