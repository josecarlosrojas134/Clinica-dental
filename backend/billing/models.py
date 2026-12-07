from decimal import Decimal, ROUND_HALF_UP

from django.conf import settings
from django.db import models
from django.utils import timezone

from accounts.models import Clinic, Professional
from catalog.models import Treatment
from patients.models import Patient


def money(value):
    return Decimal(value or 0).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class Budget(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Borrador"
        PENDING = "PENDING", "Pendiente"
        APPROVED = "APPROVED", "Aprobado"
        IN_PROGRESS = "IN_PROGRESS", "En tratamiento"
        COMPLETED = "COMPLETED", "Finalizado"
        REJECTED = "REJECTED", "Rechazado"
        EXPIRED = "EXPIRED", "Vencido"

    clinic = models.ForeignKey(Clinic, on_delete=models.PROTECT, related_name="budgets")
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="budgets")
    professional = models.ForeignKey(
        Professional, on_delete=models.SET_NULL, null=True, blank=True, related_name="budgets"
    )
    code = models.CharField("número de presupuesto", max_length=30, unique=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.DRAFT)
    issue_date = models.DateField("fecha de emisión", default=timezone.localdate)
    valid_until = models.DateField("válido hasta", null=True, blank=True)
    approved_at = models.DateTimeField("aprobado el", null=True, blank=True)
    coverage_name = models.CharField("convenio / seguro", max_length=150, blank=True)
    coverage_percent = models.DecimalField(
        "cobertura (%)", max_digits=5, decimal_places=2, default=0
    )
    notes = models.TextField("notas clínico-financieras", blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_budgets",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "presupuesto"
        verbose_name_plural = "presupuestos"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.code} · {self.patient.full_name}"

    def save(self, *args, **kwargs):
        if not self.code:
            year = timezone.localdate().year
            sequence = Budget.objects.filter(code__startswith=f"PR-{year}-").count() + 1
            self.code = f"PR-{year}-{sequence:04d}"
        super().save(*args, **kwargs)

    def _items(self):
        return list(self.items.all())

    @property
    def gross_total(self):
        return money(sum((item.gross_subtotal for item in self._items()), Decimal(0)))

    @property
    def discount_total(self):
        return money(sum((item.discount_amount for item in self._items()), Decimal(0)))

    @property
    def total(self):
        return money(sum((item.subtotal for item in self._items()), Decimal(0)))

    @property
    def paid_total(self):
        return money(sum((payment.amount for payment in self.payments.all()), Decimal(0)))

    @property
    def balance(self):
        return money(self.total - self.paid_total)

    @property
    def paid_percent(self):
        if not self.total:
            return 0
        return round(float(self.paid_total / self.total * 100), 1)

    @property
    def pending_percent(self):
        return round(100 - self.paid_percent, 1)

    @property
    def item_count(self):
        return self._items().__len__()


class BudgetItem(models.Model):
    class Status(models.TextChoices):
        COMPLETED = "COMPLETED", "Realizado"
        IN_PROGRESS = "IN_PROGRESS", "En Proceso"
        LAB = "LAB", "Pend. Laboratorio"
        PENDING = "PENDING", "Pendiente"
        CANCELLED = "CANCELLED", "Cancelado"

    budget = models.ForeignKey(Budget, on_delete=models.CASCADE, related_name="items")
    treatment = models.ForeignKey(Treatment, on_delete=models.PROTECT, related_name="budget_items")
    tooth = models.CharField("pieza / región", max_length=10, default="GEN")
    quantity = models.PositiveSmallIntegerField(default=1)
    unit_price = models.DecimalField("arancel unitario", max_digits=12, decimal_places=2)
    discount_percent = models.DecimalField(
        "descuento (%)", max_digits=5, decimal_places=2, default=0
    )
    technique = models.CharField("técnica / material", max_length=180, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    notes = models.CharField("observaciones", max_length=250, blank=True)
    order = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "ítem de presupuesto"
        verbose_name_plural = "ítems de presupuesto"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.tooth} · {self.treatment.name}"

    def save(self, *args, **kwargs):
        if self.unit_price is None:
            self.unit_price = self.treatment.price
        if not self.technique:
            self.technique = self.treatment.technique
        super().save(*args, **kwargs)

    @property
    def gross_subtotal(self):
        return money(self.unit_price * self.quantity)

    @property
    def discount_amount(self):
        return money(self.gross_subtotal * self.discount_percent / 100)

    @property
    def subtotal(self):
        return money(self.gross_subtotal - self.discount_amount)


class Installment(models.Model):
    budget = models.ForeignKey(Budget, on_delete=models.CASCADE, related_name="installments")
    number = models.PositiveSmallIntegerField()
    label = models.CharField(max_length=120)
    due_date = models.DateField("vence")
    amount = models.DecimalField("monto", max_digits=12, decimal_places=2)
    notes = models.CharField(max_length=250, blank=True)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        verbose_name = "cuota"
        verbose_name_plural = "cuotas"
        ordering = ["order", "number"]
        constraints = [
            models.UniqueConstraint(fields=["budget", "number"], name="unique_installment_number")
        ]

    def __str__(self):
        return f"{self.budget.code} · cuota {self.number}"

    @property
    def paid_amount(self):
        return money(sum((payment.amount for payment in self.payments.all()), Decimal(0)))

    @property
    def outstanding(self):
        return money(self.amount - self.paid_amount)

    @property
    def status(self):
        if self.paid_amount >= self.amount:
            return "PAID"
        if self.paid_amount > 0:
            return "PARTIAL"
        if self.due_date < timezone.localdate():
            return "OVERDUE"
        return "PENDING"

    @property
    def status_display(self):
        return {
            "PAID": "Pagado",
            "PARTIAL": "Parcial",
            "OVERDUE": "Vencida",
            "PENDING": "Pendiente",
        }[self.status]

    @property
    def last_payment(self):
        return self.payments.order_by("-paid_at", "-id").first()


class Payment(models.Model):
    class Method(models.TextChoices):
        CASH = "CASH", "Efectivo"
        DEBIT = "DEBIT", "Tarjeta débito"
        CREDIT = "CREDIT", "Tarjeta crédito"
        TRANSFER = "TRANSFER", "Transferencia bancaria"
        QR = "QR", "Pago QR"
        OTHER = "OTHER", "Otro"

    budget = models.ForeignKey(Budget, on_delete=models.CASCADE, related_name="payments")
    installment = models.ForeignKey(
        Installment, on_delete=models.SET_NULL, null=True, blank=True, related_name="payments"
    )
    amount = models.DecimalField("monto", max_digits=12, decimal_places=2)
    method = models.CharField(max_length=20, choices=Method.choices, default=Method.CASH)
    reference = models.CharField("referencia / comprobante", max_length=120, blank=True)
    paid_at = models.DateField("fecha de pago", default=timezone.localdate)
    notes = models.CharField(max_length=250, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_payments",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "pago"
        verbose_name_plural = "pagos"
        ordering = ["-paid_at", "-id"]

    def __str__(self):
        return f"{self.budget.code} · Bs {self.amount}"


class LabOrder(models.Model):
    class Status(models.TextChoices):
        SENT = "SENT", "Enviado"
        IN_PROGRESS = "IN_PROGRESS", "En Fabricación"
        RECEIVED = "RECEIVED", "Recibido"
        DELIVERED = "DELIVERED", "Entregado"
        CANCELLED = "CANCELLED", "Cancelado"

    budget = models.ForeignKey(Budget, on_delete=models.CASCADE, related_name="lab_orders")
    item = models.ForeignKey(
        BudgetItem, on_delete=models.SET_NULL, null=True, blank=True, related_name="lab_orders"
    )
    code = models.CharField("número de orden", max_length=30)
    lab_name = models.CharField("laboratorio", max_length=150)
    description = models.CharField(max_length=220)
    sent_date = models.DateField("fecha de envío", null=True, blank=True)
    due_date = models.DateField("fecha de entrega", null=True, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SENT)
    cost = models.DecimalField("costo", max_digits=12, decimal_places=2, default=0)
    prepaid_percent = models.DecimalField(
        "prepago (%)", max_digits=5, decimal_places=2, default=0
    )

    class Meta:
        verbose_name = "orden de laboratorio"
        verbose_name_plural = "órdenes de laboratorio"
        ordering = ["-sent_date", "-id"]

    def __str__(self):
        return f"{self.code} · {self.description}"
