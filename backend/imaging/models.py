from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone

from accounts.models import Clinic
from patients.models import Patient


def radiograph_upload_to(instance, filename):
    suffix = Path(filename).suffix.lower() or ".bin"
    return f"radiographs/{instance.patient_id}/{timezone.now():%Y/%m}/{uuid4().hex}{suffix}"


class Radiograph(models.Model):
    class StudyType(models.TextChoices):
        PANORAMIC = "PANORAMIC", "Panorámica"
        PERIAPICAL = "PERIAPICAL", "Periapical"
        BITEWING = "BITEWING", "Bitewing"
        OCCLUSAL = "OCCLUSAL", "Oclusal"
        CBCT = "CBCT", "CBCT / 3D"
        OTHER = "OTHER", "Otro estudio"

    clinic = models.ForeignKey(Clinic, on_delete=models.CASCADE, related_name="radiographs")
    patient = models.ForeignKey(Patient, on_delete=models.CASCADE, related_name="radiographs")
    title = models.CharField("título", max_length=180)
    study_type = models.CharField(
        "tipo de estudio", max_length=20, choices=StudyType.choices, default=StudyType.PERIAPICAL
    )
    tooth = models.CharField("pieza / región", max_length=10, default="GEN")
    taken_at = models.DateField("fecha del estudio", default=timezone.localdate)
    file = models.FileField(
        "archivo",
        upload_to=radiograph_upload_to,
        validators=[FileExtensionValidator(["jpg", "jpeg", "png", "webp", "pdf"])],
    )
    mime_type = models.CharField(max_length=100, blank=True)
    file_size = models.PositiveBigIntegerField(default=0)
    original_name = models.CharField(max_length=255, blank=True)
    notes = models.TextField("observaciones", blank=True)
    findings = models.TextField("hallazgos clínicos", blank=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_radiographs",
    )
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "radiografía"
        verbose_name_plural = "radiografías"
        ordering = ["-taken_at", "-created_at"]

    def __str__(self):
        return f"{self.title} · {self.patient.full_name}"

    @property
    def tooth_display(self):
        return f"#{self.tooth}" if self.tooth and self.tooth != "GEN" else "General"

    @property
    def is_image(self):
        return self.mime_type.startswith("image/") or Path(self.file.name).suffix.lower() in {
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
        }

    @property
    def file_size_display(self):
        size = self.file_size or 0
        if size >= 1024 * 1024:
            return f"{size / (1024 * 1024):.1f} MB"
        if size >= 1024:
            return f"{size / 1024:.0f} KB"
        return f"{size} B"
