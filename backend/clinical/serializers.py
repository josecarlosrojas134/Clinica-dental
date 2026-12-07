from pathlib import Path

from django.conf import settings
from rest_framework import serializers

from billing.models import Budget
from patients.models import Patient

from .models import ClinicalNote

AUDIO_EXTENSIONS = {
    ".webm",
    ".ogg",
    ".oga",
    ".wav",
    ".mp3",
    ".m4a",
    ".mp4",
    ".aac",
    ".flac",
    ".opus",
}


def validate_audio_file(audio):
    suffix = Path(audio.name).suffix.lower()
    if suffix not in AUDIO_EXTENSIONS:
        raise serializers.ValidationError(
            "Formato de audio no permitido. Usa WEBM, OGG, WAV, MP3, M4A, AAC o FLAC."
        )

    max_mb = getattr(settings, "CLINICAL_AUDIO_MAX_MB", 25)
    if audio.size > max_mb * 1024 * 1024:
        raise serializers.ValidationError(f"El audio supera el límite de {max_mb} MB.")
    return audio


def human_size(size):
    value = float(size or 0)
    for unit in ("B", "KB", "MB", "GB"):
        if value < 1024 or unit == "GB":
            if unit == "B":
                return f"{int(value)} B"
            return f"{value:.1f} {unit}"
        value /= 1024
    return f"{int(size)} B"


class ClinicalNoteSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    budget_code = serializers.CharField(source="budget.code", read_only=True, default=None)
    author_name = serializers.CharField(source="author.full_name", read_only=True, default="")
    source_display = serializers.CharField(source="get_source_display", read_only=True)
    audio_url = serializers.SerializerMethodField()
    audio_name = serializers.SerializerMethodField()
    audio_size = serializers.SerializerMethodField()
    audio_size_display = serializers.SerializerMethodField()

    class Meta:
        model = ClinicalNote
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_document",
            "budget",
            "budget_code",
            "author",
            "author_name",
            "title",
            "text",
            "source",
            "source_display",
            "audio_url",
            "audio_name",
            "audio_size",
            "audio_size_display",
            "audio_duration",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_audio_url(self, obj):
        if not obj.audio:
            return None
        request = self.context.get("request")
        return request.build_absolute_uri(obj.audio.url) if request else obj.audio.url

    def get_audio_name(self, obj):
        return Path(obj.audio.name).name if obj.audio else ""

    def get_audio_size(self, obj):
        if not obj.audio:
            return 0
        try:
            return obj.audio.size
        except OSError:
            return 0

    def get_audio_size_display(self, obj):
        return human_size(self.get_audio_size(obj))


class ClinicalNoteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClinicalNote
        fields = ["patient", "budget", "title", "text"]

    def validate(self, attrs):
        patient = attrs.get("patient")
        budget = attrs.get("budget")
        if patient and budget and budget.patient_id != patient.id:
            raise serializers.ValidationError(
                {"budget": "El presupuesto no pertenece al paciente seleccionado."}
            )
        return attrs


class ClinicalNoteUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClinicalNote
        fields = ["title", "text"]


class DictateClinicalNoteSerializer(serializers.Serializer):
    audio = serializers.FileField()
    patient = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.filter(is_active=True)
    )
    budget = serializers.PrimaryKeyRelatedField(
        queryset=Budget.objects.all(), required=False, allow_null=True
    )
    title = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")

    def validate_audio(self, audio):
        return validate_audio_file(audio)

    def validate(self, attrs):
        patient = attrs.get("patient")
        budget = attrs.get("budget")
        if patient and budget and budget.patient_id != patient.id:
            raise serializers.ValidationError(
                {"budget": "El presupuesto no pertenece al paciente seleccionado."}
            )
        return attrs
