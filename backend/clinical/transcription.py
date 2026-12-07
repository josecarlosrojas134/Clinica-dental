"""Transcripción local de voz con faster-whisper.

El modelo se carga una sola vez por proceso. No se envía audio a ningún
servicio externo: todo el procesamiento ocurre en el servidor de la clínica.
"""

import threading

from django.conf import settings

DENTAL_PROMPT = (
    "Consulta odontológica en Cochabamba, Bolivia. "
    "Términos frecuentes: endodoncia, periapical, periodoncia, ortodoncia, "
    "pieza dental, oclusión, caries, resina compuesta, corona, implante, "
    "CBCT, radiografía panorámica, Caja Petrolera de Salud."
)

_model = None
_model_lock = threading.Lock()


class TranscriptionError(Exception):
    """Error controlado que puede mostrarse al usuario."""


def _get_model():
    global _model
    if _model is not None:
        return _model

    with _model_lock:
        if _model is not None:
            return _model

        try:
            from faster_whisper import WhisperModel
        except ImportError as exc:  # pragma: no cover - depende del entorno
            raise TranscriptionError(
                "El motor de voz no está instalado en el servidor."
            ) from exc

        model_name = getattr(settings, "WHISPER_MODEL", "small")
        device = getattr(settings, "WHISPER_DEVICE", "cpu")
        compute_type = getattr(settings, "WHISPER_COMPUTE_TYPE", "int8")

        try:
            _model = WhisperModel(model_name, device=device, compute_type=compute_type)
        except Exception as exc:  # pragma: no cover - depende del entorno
            raise TranscriptionError(
                "No se pudo cargar el modelo de voz. Verifica la instalación de faster-whisper."
            ) from exc

    return _model


def transcribe_audio(path):
    """Devuelve ``(texto, idioma, duración_segundos)`` para un archivo de audio."""
    model = _get_model()

    try:
        segments, info = model.transcribe(
            path,
            language=getattr(settings, "WHISPER_LANGUAGE", "es"),
            beam_size=5,
            vad_filter=True,
            vad_parameters={"min_silence_duration_ms": 500},
            initial_prompt=DENTAL_PROMPT,
            condition_on_previous_text=False,
        )
        text = " ".join(segment.text.strip() for segment in segments).strip()
    except Exception as exc:  # pragma: no cover - depende del entorno
        raise TranscriptionError(
            "No se pudo transcribir el audio. Intenta nuevamente."
        ) from exc

    language = getattr(info, "language", None) or "es"
    duration = float(getattr(info, "duration", 0) or 0)
    return text, language, duration
