from django.db import models


class Treatment(models.Model):
    class Category(models.TextChoices):
        PREVENCION = "PREVENCION", "Prevención"
        OPERATORIA = "OPERATORIA", "Operatoria"
        ENDODONCIA = "ENDODONCIA", "Endodoncia"
        ESTETICA = "ESTETICA", "Estética"
        PROTESIS = "PROTESIS", "Prótesis"
        CIRUGIA = "CIRUGIA", "Cirugía"
        IMPLANTOLOGIA = "IMPLANTOLOGIA", "Implantología"
        ORTODONCIA = "ORTODONCIA", "Ortodoncia"
        PERIODONCIA = "PERIODONCIA", "Periodoncia"
        OTROS = "OTROS", "Otros"

    code = models.CharField("código arancel", max_length=20, unique=True)
    name = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=20, choices=Category.choices, default=Category.OTROS)
    price = models.DecimalField("arancel (Bs)", max_digits=12, decimal_places=2)
    duration_minutes = models.PositiveSmallIntegerField("duración (min)", default=30)
    technique = models.CharField("técnica / material", max_length=180, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "arancel"
        verbose_name_plural = "aranceles"
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} · {self.name}"
