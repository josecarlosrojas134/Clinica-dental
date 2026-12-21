from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework import serializers

from accounts.scoping import user_clinic_id
from billing.models import Budget
from patients.models import Patient

from .models import ClinicalNote, ConsentTemplate, MedicalHistory, PatientConsent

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


SIGNATURE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
DOCUMENT_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}


def _validate_size(upload, setting_name, default_mb, label):
    max_mb = getattr(settings, setting_name, default_mb)
    if upload.size > max_mb * 1024 * 1024:
        raise serializers.ValidationError(f"{label} supera el límite de {max_mb} MB.")


def _validate_image(upload, message):
    try:
        upload.seek(0)
        with Image.open(upload) as image:
            image.verify()
    except Exception as exc:  # Pillow lanza distintas excepciones según el formato.
        raise serializers.ValidationError(message) from exc
    finally:
        upload.seek(0)
    return upload


def validate_signature_image_file(upload):
    suffix = Path(upload.name).suffix.lower()
    if suffix not in SIGNATURE_EXTENSIONS:
        raise serializers.ValidationError(
            "Formato de firma no permitido. Usa PNG, JPG o WEBP."
        )
    _validate_size(upload, "CONSENT_SIGNATURE_MAX_MB", 2, "La firma")
    return _validate_image(upload, "El archivo de firma no es una imagen válida.")


def validate_scanned_document_file(upload):
    suffix = Path(upload.name).suffix.lower()
    if suffix not in DOCUMENT_EXTENSIONS:
        raise serializers.ValidationError(
            "Formato de documento no permitido. Usa PDF, PNG, JPG o WEBP."
        )
    _validate_size(upload, "CONSENT_DOCUMENT_MAX_MB", 10, "El documento escaneado")
    if suffix == ".pdf":
        upload.seek(0)
        header = upload.read(5)
        upload.seek(0)
        if header != b"%PDF-":
            raise serializers.ValidationError("El archivo no es un PDF válido.")
        return upload
    return _validate_image(upload, "El documento escaneado no es una imagen válida.")


class MedicalHistorySerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    blood_type_display = serializers.CharField(source="get_blood_type_display", read_only=True)
    created_by_name = serializers.CharField(source="created_by.full_name", read_only=True, default="")
    updated_by_name = serializers.CharField(source="updated_by.full_name", read_only=True, default="")

    class Meta:
        model = MedicalHistory
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_document",
            "blood_type",
            "blood_type_display",
            "emergency_contact_name",
            "emergency_contact_phone",
            "chief_complaint",
            "current_illness",
            "personal_pathological_history",
            "family_history",
            "surgical_history",
            "medications",
            "allergies",
            "habits",
            "blood_pressure",
            "heart_rate",
            "respiratory_rate",
            "temperature",
            "oxygen_saturation",
            "weight_kg",
            "height_cm",
            "observations",
            "created_by",
            "created_by_name",
            "updated_by",
            "updated_by_name",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "patient_name",
            "patient_document",
            "blood_type_display",
            "created_by",
            "created_by_name",
            "updated_by",
            "updated_by_name",
            "is_demo",
            "created_at",
            "updated_at",
        ]

    def validate_patient(self, patient):
        request = self.context.get("request")
        if request:
            clinic_id = user_clinic_id(request.user)
            if clinic_id is not None and patient.clinic_id != clinic_id:
                raise serializers.ValidationError("El paciente pertenece a otra clínica.")

        if self.instance:
            if patient.id != self.instance.patient_id:
                raise serializers.ValidationError(
                    "No se puede cambiar el paciente de una historia clínica."
                )
        elif MedicalHistory.objects.filter(patient=patient).exists():
            raise serializers.ValidationError("El paciente ya tiene una historia clínica.")
        return patient

    def validate_heart_rate(self, value):
        if value is not None and not 30 <= value <= 220:
            raise serializers.ValidationError("La frecuencia cardíaca debe estar entre 30 y 220 lpm.")
        return value

    def validate_respiratory_rate(self, value):
        if value is not None and not 5 <= value <= 60:
            raise serializers.ValidationError("La frecuencia respiratoria debe estar entre 5 y 60 rpm.")
        return value

    def validate_temperature(self, value):
        if value is not None and not Decimal("30") <= value <= Decimal("45"):
            raise serializers.ValidationError("La temperatura debe estar entre 30 y 45 °C.")
        return value

    def validate_oxygen_saturation(self, value):
        if value is not None and not 50 <= value <= 100:
            raise serializers.ValidationError("La saturación de oxígeno debe estar entre 50 y 100 %.")
        return value

    def validate_weight_kg(self, value):
        if value is not None and not Decimal("1") <= value <= Decimal("400"):
            raise serializers.ValidationError("El peso debe estar entre 1 y 400 kg.")
        return value

    def validate_height_cm(self, value):
        if value is not None and not Decimal("30") <= value <= Decimal("250"):
            raise serializers.ValidationError("La talla debe estar entre 30 y 250 cm.")
        return value


class ConsentTemplateSerializer(serializers.ModelSerializer):
    review_status_display = serializers.CharField(
        source="get_review_status_display", read_only=True
    )
    created_by_name = serializers.CharField(
        source="created_by.full_name", read_only=True, default=""
    )

    class Meta:
        model = ConsentTemplate
        fields = [
            "id",
            "code",
            "name",
            "procedure_type",
            "title",
            "body",
            "version",
            "review_status",
            "review_status_display",
            "requires_witness",
            "is_active",
            "notes",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_by_name", "created_at", "updated_at"]

    def validate_code(self, value):
        value = (value or "").strip().lower()
        if not value:
            raise serializers.ValidationError("El código es obligatorio.")
        return value

    def validate(self, attrs):
        instance = self.instance
        request = self.context.get("request")
        clinic_id = user_clinic_id(request.user) if request else None
        code = attrs.get("code", getattr(instance, "code", ""))
        version = attrs.get("version", getattr(instance, "version", ""))
        duplicates = ConsentTemplate.objects.filter(code=code, version=version)
        if clinic_id is not None:
            duplicates = duplicates.filter(clinic_id=clinic_id)
        if instance:
            duplicates = duplicates.exclude(pk=instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError(
                {"code": "Ya existe una plantilla con ese código y versión en la clínica."}
            )
        return attrs


class PatientConsentSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    review_status_display = serializers.CharField(
        source="get_review_status_display", read_only=True
    )
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    signature_method_display = serializers.CharField(
        source="get_signature_method_display", read_only=True
    )
    signer_relationship_display = serializers.CharField(
        source="get_signer_relationship_display", read_only=True
    )
    created_by_name = serializers.CharField(
        source="created_by.full_name", read_only=True, default=""
    )
    signed_recorded_by_name = serializers.CharField(
        source="signed_recorded_by.full_name", read_only=True, default=""
    )
    voided_by_name = serializers.CharField(
        source="voided_by.full_name", read_only=True, default=""
    )
    signature_image_url = serializers.SerializerMethodField()
    has_signature_image = serializers.SerializerMethodField()
    scanned_document_url = serializers.SerializerMethodField()
    has_scanned_document = serializers.SerializerMethodField()
    scanned_document_size_display = serializers.CharField(read_only=True)

    class Meta:
        model = PatientConsent
        fields = [
            "id",
            "patient",
            "patient_name",
            "patient_document",
            "template",
            "template_code",
            "template_name",
            "title",
            "procedure_type",
            "body_snapshot",
            "version",
            "review_status",
            "review_status_display",
            "requires_witness",
            "status",
            "status_display",
            "signature_method",
            "signature_method_display",
            "signer_relationship",
            "signer_relationship_display",
            "signed_by_name",
            "signer_document_number",
            "signed_at",
            "signature_image_url",
            "has_signature_image",
            "scanned_document_url",
            "has_scanned_document",
            "scanned_document_name",
            "scanned_document_size",
            "scanned_document_size_display",
            "witness_name",
            "witness_document_number",
            "notes",
            "created_by",
            "created_by_name",
            "signed_recorded_by",
            "signed_recorded_by_name",
            "voided_at",
            "voided_by",
            "voided_by_name",
            "void_reason",
            "is_demo",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def _url(self, obj, route_name):
        if not obj.pk:
            return None
        path = reverse(route_name, args=[obj.pk])
        request = self.context.get("request")
        return request.build_absolute_uri(path) if request else path

    def get_signature_image_url(self, obj):
        return self._url(obj, "patient-consent-signature") if obj.signature_image else None

    def get_has_signature_image(self, obj):
        return bool(obj.signature_image)

    def get_scanned_document_url(self, obj):
        return self._url(obj, "patient-consent-document") if obj.scanned_document else None

    def get_has_scanned_document(self, obj):
        return bool(obj.scanned_document)


class PatientConsentCreateSerializer(serializers.Serializer):
    patient = serializers.PrimaryKeyRelatedField(
        queryset=Patient.objects.select_related("clinic").filter(is_active=True)
    )
    template = serializers.PrimaryKeyRelatedField(
        queryset=ConsentTemplate.objects.filter(is_active=True)
    )
    signer_relationship = serializers.ChoiceField(
        choices=PatientConsent.SignerRelationship.choices,
        required=False,
        default=PatientConsent.SignerRelationship.SELF,
    )
    signer_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    witness_name = serializers.CharField(
        max_length=180, required=False, allow_blank=True, default=""
    )
    witness_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        patient = attrs["patient"]
        template = attrs["template"]
        if template.clinic_id != patient.clinic_id:
            raise serializers.ValidationError(
                {"template": "La plantilla no pertenece a la clínica del paciente."}
            )
        request = self.context.get("request")
        if request:
            clinic_id = user_clinic_id(request.user)
            if clinic_id is not None and patient.clinic_id != clinic_id:
                raise serializers.ValidationError(
                    {"patient": "El paciente pertenece a otra clínica."}
                )
        return attrs


class PatientConsentUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = PatientConsent
        fields = [
            "signer_relationship",
            "signer_document_number",
            "witness_name",
            "witness_document_number",
            "notes",
        ]


class PatientConsentSignSerializer(serializers.Serializer):
    signature_image = serializers.FileField(required=False, allow_null=True)
    scanned_document = serializers.FileField(required=False, allow_null=True)
    signed_by_name = serializers.CharField(max_length=180)
    signer_relationship = serializers.ChoiceField(
        choices=PatientConsent.SignerRelationship.choices,
        required=False,
        default=PatientConsent.SignerRelationship.SELF,
    )
    signer_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    witness_name = serializers.CharField(
        max_length=180, required=False, allow_blank=True, default=""
    )
    witness_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    signed_at = serializers.DateTimeField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_signed_by_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("El nombre de quien firma es obligatorio.")
        return value

    def validate_signature_image(self, value):
        return validate_signature_image_file(value) if value else value

    def validate_scanned_document(self, value):
        return validate_scanned_document_file(value) if value else value

    def validate(self, attrs):
        if not attrs.get("signature_image") and not attrs.get("scanned_document"):
            raise serializers.ValidationError(
                "Adjunta la firma en pantalla o el documento escaneado."
            )
        signed_at = attrs.get("signed_at")
        if signed_at and signed_at > timezone.now() + timedelta(minutes=10):
            raise serializers.ValidationError(
                {"signed_at": "La fecha de firma no puede ser futura."}
            )
        consent = self.context.get("consent")
        if consent and consent.requires_witness and not (attrs.get("witness_name") or "").strip():
            raise serializers.ValidationError(
                {"witness_name": "Esta plantilla requiere el nombre de un testigo."}
            )
        return attrs


class PatientConsentAttachDocumentSerializer(serializers.Serializer):
    scanned_document = serializers.FileField()
    signed_by_name = serializers.CharField(max_length=180)
    signer_relationship = serializers.ChoiceField(
        choices=PatientConsent.SignerRelationship.choices,
        required=False,
        default=PatientConsent.SignerRelationship.SELF,
    )
    signer_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    witness_name = serializers.CharField(
        max_length=180, required=False, allow_blank=True, default=""
    )
    witness_document_number = serializers.CharField(
        max_length=30, required=False, allow_blank=True, default=""
    )
    signed_at = serializers.DateTimeField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_scanned_document(self, value):
        return validate_scanned_document_file(value)

    def validate_signed_by_name(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("El nombre de quien firma es obligatorio.")
        return value

    def validate(self, attrs):
        signed_at = attrs.get("signed_at")
        if signed_at and signed_at > timezone.now() + timedelta(minutes=10):
            raise serializers.ValidationError(
                {"signed_at": "La fecha de firma no puede ser futura."}
            )
        consent = self.context.get("consent")
        if consent and consent.requires_witness and not (attrs.get("witness_name") or "").strip():
            raise serializers.ValidationError(
                {"witness_name": "Esta plantilla requiere el nombre de un testigo."}
            )
        return attrs


class PatientConsentVoidSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500)

    def validate_reason(self, value):
        value = (value or "").strip()
        if len(value) < 5:
            raise serializers.ValidationError("Indica el motivo de la anulación (mínimo 5 caracteres).")
        return value
