from datetime import timedelta
from decimal import Decimal

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, Professional, User
from catalog.models import Treatment
from patients.models import Patient

from .models import Budget, BudgetItem, Installment, Payment


class BillingApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="admin@denticare.bo",
            password="DentiCare2026!",
            full_name="Dra. Sofía Jenkins",
            role=User.Role.ADMIN,
        )
        self.clinic = Clinic.objects.create(name="Clínica Dental San Lucas", branch="Sede Cochabamba")
        self.professional = Professional.objects.create(
            user=self.user,
            clinic=self.clinic,
            specialty="Odontología Integral",
        )
        self.patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Valentina",
            last_name="Silva Morán",
            document_number="8541236-CB",
            phone="59170000000",
        )
        self.treatment = Treatment.objects.create(
            code="D3330",
            name="Endodoncia Mecanizada Multirradicular",
            category=Treatment.Category.ENDODONCIA,
            price=Decimal("1000.00"),
            technique="WaveOne Gold",
        )
        self.budget = Budget.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            professional=self.professional,
            status=Budget.Status.APPROVED,
            issue_date=timezone.localdate(),
            valid_until=timezone.localdate() + timedelta(days=30),
            coverage_name="Caja Petrolera de Salud",
            coverage_percent=Decimal("15.00"),
        )
        self.item = BudgetItem.objects.create(
            budget=self.budget,
            treatment=self.treatment,
            tooth="16",
            quantity=2,
            unit_price=self.treatment.price,
            discount_percent=Decimal("10.00"),
            order=1,
        )
        self.installment_one = Installment.objects.create(
            budget=self.budget,
            number=1,
            label="Cuota 1",
            due_date=timezone.localdate() + timedelta(days=10),
            amount=Decimal("1200.00"),
            order=1,
        )
        self.installment_two = Installment.objects.create(
            budget=self.budget,
            number=2,
            label="Cuota 2",
            due_date=timezone.localdate() + timedelta(days=20),
            amount=Decimal("600.00"),
            order=2,
        )

    def test_budget_totals_are_calculated_from_items_and_payments(self):
        self.assertEqual(self.budget.gross_total, Decimal("2000.00"))
        self.assertEqual(self.budget.discount_total, Decimal("200.00"))
        self.assertEqual(self.budget.total, Decimal("1800.00"))
        self.assertEqual(self.budget.balance, Decimal("1800.00"))

        Payment.objects.create(
            budget=self.budget,
            installment=self.installment_one,
            amount=Decimal("500.00"),
            method=Payment.Method.CASH,
            recorded_by=self.user,
        )
        self.budget.refresh_from_db()

        self.assertEqual(self.budget.paid_total, Decimal("500.00"))
        self.assertEqual(self.budget.balance, Decimal("1300.00"))
        self.assertEqual(self.budget.paid_percent, 27.8)
        self.assertEqual(self.installment_one.paid_amount, Decimal("500.00"))
        self.assertEqual(self.installment_one.status, "PARTIAL")
        self.assertEqual(self.installment_one.status_display, "Parcial")

    def test_budget_endpoints_require_authentication(self):
        response = self.client.get(reverse("budget-list"))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_budget_detail_returns_summary_and_nested_data(self):
        self.client.force_authenticate(self.user)
        response = self.client.get(reverse("budget-detail", args=[self.budget.id]))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["code"], self.budget.code)
        self.assertEqual(response.data["summary"]["total"], 1800.0)
        self.assertEqual(response.data["summary"]["balance"], 1800.0)
        self.assertEqual(response.data["summary"]["item_count"], 1)
        self.assertEqual(response.data["items"][0]["tooth_display"], "#16")
        self.assertEqual(len(response.data["installments"]), 2)

    def test_add_item_uses_treatment_price_and_appends_order(self):
        self.client.force_authenticate(self.user)
        other = Treatment.objects.create(
            code="D1110",
            name="Destartraje Supragingival",
            category=Treatment.Category.PREVENCION,
            price=Decimal("500.00"),
        )
        response = self.client.post(
            reverse("budget-add-item", args=[self.budget.id]),
            {
                "treatment": other.id,
                "tooth": "GEN",
                "quantity": 1,
                "discount_percent": "15.00",
                "status": BudgetItem.Status.PENDING,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["summary"]["item_count"], 2)
        created = self.budget.items.get(treatment=other)
        self.assertEqual(created.unit_price, Decimal("500.00"))
        self.assertEqual(created.order, 2)
        self.assertEqual(created.subtotal, Decimal("425.00"))

    def test_update_item_status_validates_choice(self):
        self.client.force_authenticate(self.user)
        url = reverse("budget-update-item", args=[self.budget.id, self.item.id])

        response = self.client.patch(url, {"status": BudgetItem.Status.COMPLETED}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.item.refresh_from_db()
        self.assertEqual(self.item.status, BudgetItem.Status.COMPLETED)

        response = self.client.patch(url, {"status": "INVALID"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_payment_updates_budget_and_installment(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            reverse("budget-add-payment", args=[self.budget.id]),
            {
                "installment": self.installment_one.id,
                "amount": "700.00",
                "method": Payment.Method.TRANSFER,
                "reference": "TRF-001",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["summary"]["paid_total"], 700.0)
        self.assertEqual(response.data["summary"]["balance"], 1100.0)
        self.installment_one.refresh_from_db()
        self.assertEqual(self.installment_one.paid_amount, Decimal("700.00"))
        self.assertEqual(Payment.objects.get().recorded_by, self.user)

    def test_payment_rejects_amount_over_installment_outstanding(self):
        self.client.force_authenticate(self.user)
        response = self.client.post(
            reverse("budget-add-payment", args=[self.budget.id]),
            {"installment": self.installment_one.id, "amount": "1200.01"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Payment.objects.count(), 0)

    def test_payment_rejects_installment_from_another_budget(self):
        other_budget = Budget.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            professional=self.professional,
            status=Budget.Status.APPROVED,
        )
        other_installment = Installment.objects.create(
            budget=other_budget,
            number=1,
            label="Cuota 1",
            due_date=timezone.localdate() + timedelta(days=10),
            amount=Decimal("500.00"),
        )
        self.client.force_authenticate(self.user)
        response = self.client.post(
            reverse("budget-add-payment", args=[self.budget.id]),
            {"installment": other_installment.id, "amount": "100.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Payment.objects.count(), 0)

    def test_payment_rejects_already_paid_installment(self):
        Payment.objects.create(
            budget=self.budget,
            installment=self.installment_two,
            amount=self.installment_two.amount,
            method=Payment.Method.CASH,
            recorded_by=self.user,
        )
        self.client.force_authenticate(self.user)
        response = self.client.post(
            reverse("budget-add-payment", args=[self.budget.id]),
            {"installment": self.installment_two.id, "amount": "10.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
