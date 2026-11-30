"""Punto de entrada de la aplicación FastAPI.

Arranque en desarrollo:
    uv run uvicorn app.main:app --reload
"""

from __future__ import annotations

import logging
import math
from typing import Any

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings

settings = get_settings()

# Los motores registran sus fallos (p. ej. el modelo ML que no carga) en vez de
# ocultarlos: así aparecen en la consola de uvicorn con su causa.
logging.basicConfig(level=logging.INFO, format="%(levelname)s:     %(name)s - %(message)s")

app = FastAPI(
    title="CrediConfianza - Detección de Fraude",
    description="Motor híbrido de riesgo de fraude para microfinanzas.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _json_safe(value: Any) -> Any:
    """Reemplaza floats no finitos (inf, nan) por su texto para poder serializarlos."""
    if isinstance(value, float) and not math.isfinite(value):
        return str(value)
    if isinstance(value, dict):
        return {k: _json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe(v) for v in value]
    return value


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    """422 con el mismo formato de FastAPI, aunque la entrada traiga `inf` o `nan`.

    El manejador por defecto devuelve el valor recibido en `input`; si era
    `1e400` (infinito), la serialización JSON fallaba y la API respondía 500.
    """
    return JSONResponse(
        status_code=422,
        content={"detail": _json_safe(jsonable_encoder(exc.errors()))},
    )


app.include_router(api_router)
