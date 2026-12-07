from django.db import models
from django.utils import timezone

from accounts.models import Clinic


class Patient(models.Model):
    class DocumentType(models.TextChoices):
        CI = "CI", "Cédula de Identidad"
        NIT = "NIT", "NIT"
        PASSPORT = "PASSPORT", "Pasaporte"

    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="patients")
    first_name = models.CharField("nombres", max_length=100)
    last_name = models.CharField("apellidos", max_length=100)
    document_type = models.CharField(max_length=20, choices=DocumentType.choices, default=DocumentType.CI)
    document_number = models.CharField("documento de identidad", max_length=30)
    birth_date = models.DateField("fecha de nacimiento", null=True, blank=True)
    phone = models.CharField("teléfono", max_length=30, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField("dirección", max_length=220, blank=True)
    city = models.CharField(max_length=100, default="Cochabamba")
    insurance_provider = models.CharField("seguro / convenio", max_length=150, blank=True)
    insurance_discount_percent = models.DecimalField(
        "descuento convenio (%)", max_digits=5, decimal_places=2, default=0
    )
    allergies = models.CharField("alergias", max_length=250, blank=True)
    medical_notes = models.TextField("notas médicas", blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "paciente"
        verbose_name_plural = "pacientes"
        ordering = ["last_name", "first_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["clinic", "document_type", "document_number"],
                name="unique_patient_document_per_clinic",
            )
        ]

    def __str__(self):
        return f"{self.full_name} ({self.document_number})"

    @property
    def full_name(self):
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def initials(self):
        return f"{self.first_name[:1]}{self.last_name[:1]}".upper()

    @property
    def age(self):
        if not self.birth_date:
            return None
        today = timezone.localdate()
        return today.year - self.birth_date.year - (
            (today.month, today.day) < (self.birth_date.month, self.birth_date.day)
        )
