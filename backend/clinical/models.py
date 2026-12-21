from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.models import Clinic
from billing.models import Budget
from patients.models import Patient

from .storage import private_storage


def clinical_note_audio_path(instance, filename):
    suffix = Path(filename).suffix.lower() or ".webm"
    stamp = timezone.localtime().strftime("%Y%m%d-%H%M%S")
    token = uuid4().hex[:6]
    return f"clinical_notes/{instance.patient_id}/{timezone.localdate():%Y/%m}/nota-{stamp}-{token}{suffix}"


def consent_signature_path(instance, filename):
    suffix = Path(filename).suffix.lower() or ".png"
    return f"consents/{instance.patient_id}/{timezone.localdate():%Y/%m}/firma-{uuid4().hex}{suffix}"


def consent_document_path(instance, filename):
    suffix = Path(filename).suffix.lower() or ".pdf"
    return f"consents/{instance.patient_id}/{timezone.localdate():%Y/%m}/escaneo-{uuid4().hex}{suffix}"


class ClinicalNote(models.Model):
    class Source(models.TextChoices):
        VOICE = "VOICE", "Dictado por voz"
        MANUAL = "MANUAL", "Nota manual"

    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="clinical_notes")
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="clinical_notes")
    budget = models.ForeignKey(
        Budget,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="clinical_notes",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="clinical_notes",
    )
    title = models.CharField("título", max_length=180, blank=True)
    text = models.TextField("nota clínica")
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.MANUAL)
    audio = models.FileField("audio", upload_to=clinical_note_audio_path, null=True, blank=True)
    audio_duration = models.FloatField("duración (s)", null=True, blank=True)
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "nota clínica"
        verbose_name_plural = "notas clínicas"

    def __str__(self):
        return f"{self.patient.full_name} · {self.title or self.get_source_display()}"


class MedicalHistory(models.Model):
    """Historia clínica del paciente: antecedentes, hábitos y signos vitales."""

    class BloodType(models.TextChoices):
        A_POS = "A+", "A+"
        A_NEG = "A-", "A-"
        B_POS = "B+", "B+"
        B_NEG = "B-", "B-"
        AB_POS = "AB+", "AB+"
        AB_NEG = "AB-", "AB-"
        O_POS = "O+", "O+"
        O_NEG = "O-", "O-"
        UNKNOWN = "UNKNOWN", "No informado"

    patient = models.OneToOneField(
        Patient,
        on_delete=models.PROTECT,
        related_name="medical_history",
    )
    clinic = models.ForeignKey(
        Clinic,
        on_delete=models.PROTECT,
        related_name="medical_histories",
    )
    blood_type = models.CharField(
        "grupo sanguíneo",
        max_length=10,
        choices=BloodType.choices,
        blank=True,
        default="",
    )
    emergency_contact_name = models.CharField("contacto de emergencia", max_length=150, blank=True)
    emergency_contact_phone = models.CharField("teléfono de emergencia", max_length=30, blank=True)
    chief_complaint = models.TextField("motivo de consulta", blank=True)
    current_illness = models.TextField("enfermedad actual", blank=True)
    personal_pathological_history = models.TextField(
        "antecedentes patológicos personales", blank=True
    )
    family_history = models.TextField("antecedentes familiares", blank=True)
    surgical_history = models.TextField("antecedentes quirúrgicos", blank=True)
    medications = models.TextField("medicación actual", blank=True)
    allergies = models.TextField("alergias", blank=True)
    habits = models.TextField("hábitos", blank=True)
    blood_pressure = models.CharField("presión arterial", max_length=20, blank=True)
    heart_rate = models.PositiveSmallIntegerField("frecuencia cardíaca (lpm)", null=True, blank=True)
    respiratory_rate = models.PositiveSmallIntegerField(
        "frecuencia respiratoria (rpm)", null=True, blank=True
    )
    temperature = models.DecimalField(
        "temperatura (°C)", max_digits=4, decimal_places=1, null=True, blank=True
    )
    oxygen_saturation = models.PositiveSmallIntegerField(
        "saturación de oxígeno (%)", null=True, blank=True
    )
    weight_kg = models.DecimalField("peso (kg)", max_digits=5, decimal_places=1, null=True, blank=True)
    height_cm = models.DecimalField("talla (cm)", max_digits=5, decimal_places=1, null=True, blank=True)
    observations = models.TextField("observaciones", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="medical_histories_created",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="medical_histories_updated",
    )
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]
        verbose_name = "historia clínica"
        verbose_name_plural = "historias clínicas"

    def __str__(self):
        return f"Historia clínica · {self.patient.full_name}"


class ConsentTemplate(models.Model):
    """Plantilla de consentimiento informado por clínica y procedimiento."""

    class ReviewStatus(models.TextChoices):
        DRAFT = "DRAFT", "Borrador (pendiente de revisión legal)"
        REVIEWED = "REVIEWED", "Revisado por la clínica"
        APPROVED = "APPROVED", "Aprobado"

    clinic = models.ForeignKey(
        Clinic,
        on_delete=models.PROTECT,
        related_name="consent_templates",
    )
    code = models.SlugField("código", max_length=60)
    name = models.CharField("nombre", max_length=180)
    procedure_type = models.CharField("procedimiento", max_length=120)
    title = models.CharField("título del documento", max_length=220)
    body = models.TextField("texto base")
    version = models.CharField("versión", max_length=30, default="Borrador 2026-12")
    review_status = models.CharField(
        "estado de revisión",
        max_length=12,
        choices=ReviewStatus.choices,
        default=ReviewStatus.DRAFT,
    )
    requires_witness = models.BooleanField("requiere testigo", default=False)
    is_active = models.BooleanField(default=True)
    notes = models.TextField("notas internas", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consent_templates_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name", "version", "id"]
        verbose_name = "plantilla de consentimiento"
        verbose_name_plural = "plantillas de consentimiento"
        constraints = [
            models.UniqueConstraint(
                fields=["clinic", "code", "version"],
                name="unique_consent_template_version_per_clinic",
            )
        ]

    def __str__(self):
        return f"{self.name} ({self.version})"


class PatientConsent(models.Model):
    """
    Consentimiento informado de un paciente.

    Al crearse guarda una copia inmutable del título y del texto de la plantilla.
    Una vez firmado no se edita ni se elimina: solo puede anularse con motivo.
    """

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pendiente de firma"
        SIGNED = "SIGNED", "Firmado"
        VOID = "VOID", "Anulado"

    class SignatureMethod(models.TextChoices):
        NONE = "NONE", "Sin firmar"
        PAD = "PAD", "Firma en pantalla"
        SCAN = "SCAN", "Documento escaneado"

    class SignerRelationship(models.TextChoices):
        SELF = "SELF", "Paciente"
        TUTOR = "TUTOR", "Padre / madre / tutor"
        GUARDIAN = "GUARDIAN", "Apoderado / representante legal"

    clinic = models.ForeignKey(
        Clinic,
        on_delete=models.PROTECT,
        related_name="patient_consents",
    )
    patient = models.ForeignKey(
        Patient,
        on_delete=models.PROTECT,
        related_name="consents",
    )
    template = models.ForeignKey(
        ConsentTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consents",
    )
    template_code = models.CharField("código de plantilla", max_length=60, blank=True)
    template_name = models.CharField("plantilla", max_length=180)
    title = models.CharField("título", max_length=220)
    procedure_type = models.CharField("procedimiento", max_length=120, blank=True)
    body_snapshot = models.TextField("texto del consentimiento")
    version = models.CharField("versión", max_length=30, blank=True)
    review_status = models.CharField(
        "estado de revisión de la plantilla",
        max_length=12,
        choices=ConsentTemplate.ReviewStatus.choices,
        default=ConsentTemplate.ReviewStatus.DRAFT,
    )
    requires_witness = models.BooleanField("requiere testigo", default=False)
    status = models.CharField(
        "estado",
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )
    signature_method = models.CharField(
        "método de firma",
        max_length=10,
        choices=SignatureMethod.choices,
        default=SignatureMethod.NONE,
    )
    signer_relationship = models.CharField(
        "firma en calidad de",
        max_length=12,
        choices=SignerRelationship.choices,
        default=SignerRelationship.SELF,
    )
    signed_by_name = models.CharField("nombre de quien firma", max_length=180, blank=True)
    signer_document_number = models.CharField("documento de quien firma", max_length=30, blank=True)
    signed_at = models.DateTimeField("fecha de firma", null=True, blank=True)
    signature_image = models.FileField(
        "firma en pantalla",
        upload_to=consent_signature_path,
        storage=private_storage,
        null=True,
        blank=True,
    )
    scanned_document = models.FileField(
        "documento escaneado",
        upload_to=consent_document_path,
        storage=private_storage,
        null=True,
        blank=True,
    )
    scanned_document_name = models.CharField("nombre del archivo escaneado", max_length=255, blank=True)
    scanned_document_size = models.PositiveBigIntegerField("tamaño del archivo escaneado", default=0)
    witness_name = models.CharField("nombre del testigo", max_length=180, blank=True)
    witness_document_number = models.CharField("documento del testigo", max_length=30, blank=True)
    notes = models.TextField("observaciones", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consents_created",
    )
    signed_recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consents_signed",
    )
    voided_at = models.DateTimeField("fecha de anulación", null=True, blank=True)
    voided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="consents_voided",
    )
    void_reason = models.TextField("motivo de anulación", blank=True)
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        verbose_name = "consentimiento informado"
        verbose_name_plural = "consentimientos informados"
        indexes = [
            models.Index(fields=["clinic", "patient", "-created_at"]),
        ]

    def __str__(self):
        return f"{self.title} · {self.patient.full_name} ({self.get_status_display()})"

    @property
    def signer_document_display(self):
        return self.signer_document_number or "No registrado"

    @property
    def scanned_document_size_display(self):
        size = float(self.scanned_document_size or 0)
        if size >= 1024 * 1024:
            return f"{size / (1024 * 1024):.1f} MB"
        if size >= 1024:
            return f"{size / 1024:.0f} KB"
        return f"{int(size)} B"
