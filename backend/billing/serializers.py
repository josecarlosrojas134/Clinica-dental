from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from accounts.serializers import ClinicSerializer
from catalog.models import Treatment
from catalog.serializers import TreatmentSerializer
from patients.serializers import PatientSerializer

from .models import Budget, BudgetItem, Installment, LabOrder, Payment, money


class PaymentBriefSerializer(serializers.ModelSerializer):
    method_display = serializers.CharField(source="get_method_display", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "amount", "method", "method_display", "reference", "paid_at"]


class BudgetItemSerializer(serializers.ModelSerializer):
    treatment = TreatmentSerializer(read_only=True)
    treatment_id = serializers.IntegerField(read_only=True)
    code = serializers.CharField(source="treatment.code", read_only=True)
    name = serializers.CharField(source="treatment.name", read_only=True)
    category = serializers.CharField(source="treatment.category", read_only=True)
    category_display = serializers.CharField(source="treatment.get_category_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    tooth_display = serializers.SerializerMethodField()
    gross_subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    discount_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = BudgetItem
        fields = [
            "id",
            "treatment",
            "treatment_id",
            "code",
            "name",
            "category",
            "category_display",
            "tooth",
            "tooth_display",
            "quantity",
            "unit_price",
            "discount_percent",
            "gross_subtotal",
            "discount_amount",
            "subtotal",
            "technique",
            "status",
            "status_display",
            "notes",
            "order",
        ]

    def get_tooth_display(self, obj):
        return f"#{obj.tooth}" if obj.tooth and obj.tooth != "GEN" else "GEN"


class InstallmentSerializer(serializers.ModelSerializer):
    paid_amount = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    outstanding = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    status = serializers.CharField(read_only=True)
    status_display = serializers.CharField(read_only=True)
    last_payment = serializers.SerializerMethodField()

    class Meta:
        model = Installment
        fields = [
            "id",
            "number",
            "label",
            "due_date",
            "amount",
            "paid_amount",
            "outstanding",
            "status",
            "status_display",
            "notes",
            "last_payment",
            "order",
        ]

    def get_last_payment(self, obj):
        payment = obj.last_payment
        return PaymentBriefSerializer(payment).data if payment else None


class PaymentSerializer(serializers.ModelSerializer):
    method_display = serializers.CharField(source="get_method_display", read_only=True)
    installment_number = serializers.IntegerField(source="installment.number", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "installment",
            "installment_number",
            "amount",
            "method",
            "method_display",
            "reference",
            "paid_at",
            "notes",
            "created_at",
        ]


class LabOrderSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    item_tooth = serializers.CharField(source="item.tooth", read_only=True)
    item_name = serializers.CharField(source="item.treatment.name", read_only=True)

    class Meta:
        model = LabOrder
        fields = [
            "id",
            "code",
            "lab_name",
            "description",
            "sent_date",
            "due_date",
            "status",
            "status_display",
            "cost",
            "prepaid_percent",
            "item_tooth",
            "item_name",
        ]


class BudgetListSerializer(serializers.ModelSerializer):
    patient_name = serializers.CharField(source="patient.full_name", read_only=True)
    patient_document = serializers.CharField(source="patient.document_number", read_only=True)
    professional_name = serializers.CharField(source="professional.user.full_name", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    paid_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    paid_percent = serializers.FloatField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Budget
        fields = [
            "id",
            "code",
            "status",
            "status_display",
            "issue_date",
            "valid_until",
            "patient",
            "patient_name",
            "patient_document",
            "professional_name",
            "total",
            "paid_total",
            "balance",
            "paid_percent",
            "item_count",
        ]


class BudgetDetailSerializer(serializers.ModelSerializer):
    patient = PatientSerializer(read_only=True)
    clinic = ClinicSerializer(read_only=True)
    professional = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    items = BudgetItemSerializer(many=True, read_only=True)
    installments = InstallmentSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    lab_orders = LabOrderSerializer(many=True, read_only=True)
    summary = serializers.SerializerMethodField()
    audit = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = [
            "id",
            "code",
            "status",
            "status_display",
            "issue_date",
            "valid_until",
            "approved_at",
            "coverage_name",
            "coverage_percent",
            "notes",
            "patient",
            "clinic",
            "professional",
            "items",
            "installments",
            "payments",
            "lab_orders",
            "summary",
            "audit",
        ]

    def get_professional(self, obj):
        if not obj.professional:
            return None
        return {
            "id": obj.professional.id,
            "full_name": obj.professional.user.full_name,
            "specialty": obj.professional.specialty,
            "license_number": obj.professional.license_number,
        }

    def get_summary(self, obj):
        return {
            "gross_total": obj.gross_total,
            "discount_total": obj.discount_total,
            "total": obj.total,
            "paid_total": obj.paid_total,
            "balance": obj.balance,
            "paid_percent": obj.paid_percent,
            "pending_percent": obj.pending_percent,
            "item_count": obj.item_count,
            "installment_count": obj.installments.count(),
        }

    def get_audit(self, obj):
        return {
            "created_at": obj.created_at,
            "updated_at": obj.updated_at,
            "valid_days": (obj.valid_until - timezone.localdate()).days if obj.valid_until else None,
        }


class AddBudgetItemSerializer(serializers.Serializer):
    treatment = serializers.PrimaryKeyRelatedField(queryset=Treatment.objects.filter(is_active=True))
    tooth = serializers.CharField(max_length=10, required=False, default="GEN")
    quantity = serializers.IntegerField(min_value=1, max_value=20, required=False, default=1)
    discount_percent = serializers.DecimalField(
        max_digits=5, decimal_places=2, required=False, default=Decimal("0"), min_value=0, max_value=100
    )
    technique = serializers.CharField(max_length=180, required=False, allow_blank=True, default="")
    status = serializers.ChoiceField(
        choices=BudgetItem.Status.choices, required=False, default=BudgetItem.Status.PENDING
    )
    notes = serializers.CharField(max_length=250, required=False, allow_blank=True, default="")


class AddPaymentSerializer(serializers.Serializer):
    installment = serializers.PrimaryKeyRelatedField(queryset=Installment.objects.all())
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    method = serializers.ChoiceField(choices=Payment.Method.choices, default=Payment.Method.CASH)
    reference = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    paid_at = serializers.DateField(required=False, default=timezone.localdate)
    notes = serializers.CharField(max_length=250, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        budget = self.context["budget"]
        installment = attrs["installment"]
        if installment.budget_id != budget.id:
            raise serializers.ValidationError("La cuota no pertenece a este presupuesto.")
        if installment.status == "PAID":
            raise serializers.ValidationError("La cuota seleccionada ya está pagada.")
        if money(attrs["amount"]) > installment.outstanding:
            raise serializers.ValidationError(
                f"El monto supera el saldo pendiente de la cuota (Bs {installment.outstanding:,.2f})."
            )
        return attrs
