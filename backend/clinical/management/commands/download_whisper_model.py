from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from clinical.transcription import TranscriptionError, _get_model


class Command(BaseCommand):
    help = "Descarga y carga en memoria el modelo local de Whisper para dictado clínico."

    def handle(self, *args, **options):
        model_name = getattr(settings, "WHISPER_MODEL", "small")
        self.stdout.write(f"Cargando modelo Whisper '{model_name}' (la primera vez descarga ~500 MB)…")
        try:
            _get_model()
        except TranscriptionError as exc:
            raise CommandError(str(exc)) from exc
        self.stdout.write(self.style.SUCCESS("Modelo de voz listo para transcribir."))
