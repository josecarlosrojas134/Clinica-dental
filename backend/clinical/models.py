from pathlib import Path
from uuid import uuid4

from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.models import Clinic
from billing.models import Budget
from patients.models import Patient


def clinical_note_audio_path(instance, filename):
    suffix = Path(filename).suffix.lower() or ".webm"
    stamp = timezone.localtime().strftime("%Y%m%d-%H%M%S")
    token = uuid4().hex[:6]
    return f"clinical_notes/{instance.patient_id}/{timezone.localdate():%Y/%m}/nota-{stamp}-{token}{suffix}"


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
