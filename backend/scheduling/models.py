from datetime import timedelta

from django.conf import settings
from django.db import models

from accounts.models import Clinic, Professional
from catalog.models import Treatment
from patients.models import Patient


class Appointment(models.Model):
    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Agendada"
        CONFIRMED = "CONFIRMED", "Confirmada"
        IN_PROGRESS = "IN_PROGRESS", "En atención"
        COMPLETED = "COMPLETED", "Atendida"
        NO_SHOW = "NO_SHOW", "No asistió"
        CANCELLED = "CANCELLED", "Cancelada"

    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="appointments")
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="appointments")
    professional = models.ForeignKey(
        Professional, on_delete=models.SET_NULL, null=True, blank=True, related_name="appointments"
    )
    treatment = models.ForeignKey(
        Treatment, on_delete=models.SET_NULL, null=True, blank=True, related_name="appointments"
    )
    budget = models.ForeignKey(
        "billing.Budget", on_delete=models.SET_NULL, null=True, blank=True, related_name="appointments"
    )
    start_at = models.DateTimeField("inicio")
    duration_minutes = models.PositiveSmallIntegerField("duración (min)", default=30)
    status = models.CharField("estado", max_length=20, choices=Status.choices, default=Status.SCHEDULED)
    notes = models.TextField("observaciones", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_appointments",
    )
    is_demo = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "cita"
        verbose_name_plural = "citas"
        ordering = ["start_at", "id"]
        indexes = [
            models.Index(fields=["clinic", "start_at"], name="appt_clinic_start_idx"),
            models.Index(fields=["professional", "start_at"], name="appt_prof_start_idx"),
        ]

    def __str__(self):
        return f"{self.start_at:%d/%m/%Y %H:%M} · {self.patient.full_name}"

    @property
    def end_at(self):
        return self.start_at + timedelta(minutes=self.duration_minutes)

    @property
    def is_active_status(self):
        return self.status not in {self.Status.CANCELLED, self.Status.NO_SHOW}
