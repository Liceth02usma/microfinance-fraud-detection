# Reporte de auditoría ética — CrediConfianza

Generado: 2026-11-30T20:31:49+00:00 · Modelo: `1.0.0-gradient-boosting-calibrated` · Fusión: `1.2.0`

Fuente: backend/scripts/export_metrics.py sobre data/test.csv (datos sintéticos). Split de prueba: 2250 solicitudes (75 fraudes; 1127 rurales).

## Comparación de configuraciones (ablación)

| Configuración | AUC | Precisión | Recall | F1 | FPR rural | FPR urbana |
|---|---|---|---|---|---|---|
| Lista de chequeo manual (simulada) | — | 0.039 | 0.973 | 0.076 | 100.00 % | 63.62 % |
| Solo reglas expertas | 0.969 | 0.583 | 0.840 | 0.689 | 2.56 % | 1.57 % |
| Solo red bayesiana | 0.955 | 0.857 | 0.640 | 0.733 | 0.46 % | 0.28 % |
| Regresión logística (línea base ML) | 0.981 | 0.452 | 0.947 | 0.612 | 4.49 % | 3.42 % |
| Solo XGBoost calibrado | 0.986 | 0.818 | 0.720 | 0.766 | 0.92 % | 0.18 % |
| Sistema híbrido (reglas + bayes + ML) | 0.983 | 0.857 | 0.720 | 0.783 | 0.46 % | 0.37 % |

## Solicitantes legítimos enviados a revisión

- Lista de chequeo simulada: rural 100.0 %, urbana 63.6 %.
- Sistema híbrido (amarillo o rojo): rural 3.5 %, urbana 3.4 %.

## Tasa de falsos positivos por grupo (alerta roja, IC 95 % de Wilson)

| Variable | Grupo | n | FP | FPR | IC 95 % |
|---|---|---|---|---|---|
| tipo_zona | rural | 1127 | 5 | 0.46 % | 0.20 % – 1.07 % |
| tipo_zona | urbana | 1123 | 4 | 0.37 % | 0.14 % – 0.95 % |
| genero | femenino | 1119 | 6 | 0.55 % | 0.25 % – 1.20 % |
| genero | masculino | 1090 | 2 | 0.19 % | 0.05 % – 0.69 % |
| genero | otro | 41 | 1 | 2.44 % | 0.43 % – 12.60 % |
| pertenencia_etnica | afrodescendiente | 247 | 1 | 0.41 % | 0.07 % – 2.31 % |
| pertenencia_etnica | campesino | 582 | 1 | 0.18 % | 0.03 % – 1.00 % |
| pertenencia_etnica | indigena | 136 | 1 | 0.78 % | 0.14 % – 4.26 % |
| pertenencia_etnica | ninguno | 1285 | 6 | 0.48 % | 0.22 % – 1.05 % |

## Paridad entre grupos (fairlearn)

| Variable | Diferencia de paridad demográfica | Diferencia de Equalized Odds |
|---|---|---|
| tipo_zona | 0.0008 | 0.0964 |
| genero | 0.0068 | 0.7273 |
| pertenencia_etnica | 0.0312 | 0.1905 |

## Sugerencia de umbral

Se escanearon umbrales 30–90 (paso 5) minimizando la brecha |FPR_rural − FPR_urbana| sobre el split de prueba. El umbral sugerido (75) reduce la brecha de 0.0009 a 0.0000. NO se aplica automáticamente: registrar en la bitácora de cambios (fecha, persona, motivo) y recomputar esta auditoría.

## Limitaciones

- Los datos son sintéticos: las cifras validan el diseño, no el desempeño en producción.
- El fraude del generador depende sobre todo de los indicios fuertes, por eso el AUC es casi perfecto; con datos reales se espera un desempeño menor.
- Con pocos falsos positivos por grupo, los intervalos de confianza son amplios.
