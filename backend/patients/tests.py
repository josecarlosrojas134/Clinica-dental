from datetime import date

from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, Professional, User

from .models import Patient


def patient_payload(**overrides):
    payload = {
        "first_name": "Valentina",
        "last_name": "Silva Morán",
        "document_type": Patient.DocumentType.CI,
        "document_number": "8541236-CB",
        "birth_date": "1994-03-18",
        "phone": "59170012345",
        "city": "Cochabamba",
        "insurance_provider": "Caja Petrolera de Salud",
        "insurance_discount_percent": 15,
        "allergies": "Penicilina",
    }
    payload.update(overrides)
    return payload


class PatientApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="admin@denticare.bo",
            password="DentiCare2026!",
            full_name="Dra. Sofía Jenkins",
            role=User.Role.ADMIN,
        )
        self.clinic = Clinic.objects.create(name="Clínica Dental San Lucas", branch="Sede Cochabamba")
        self.professional = Professional.objects.create(
            user=self.user, clinic=self.clinic, specialty="Odontología Integral"
        )
        self.client.force_authenticate(self.user)

    def create_patient(self, **overrides):
        return self.client.post(reverse("patient-list"), patient_payload(**overrides), format="json")

    def test_create_assigns_clinic_from_professional(self):
        response = self.create_patient()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        patient = Patient.objects.get()
        self.assertEqual(patient.clinic, self.clinic)
        self.assertEqual(response.data["full_name"], "Valentina Silva Morán")
        self.assertEqual(response.data["initials"], "VS")
        self.assertEqual(response.data["age"], date.today().year - 1994 - (
            (date.today().month, date.today().day) < (3, 18)
        ))

    def test_create_requires_authentication(self):
        self.client.force_authenticate(None)

        response = self.create_patient()

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_duplicate_document_in_same_clinic_is_rejected(self):
        self.create_patient()

        response = self.create_patient(
            first_name="Otra", last_name="Persona", document_number="8541236-cb"
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("document_number", response.data)
        self.assertEqual(Patient.objects.count(), 1)

    def test_same_document_allowed_in_another_clinic(self):
        self.create_patient()
        other_clinic = Clinic.objects.create(name="Sede Norte", branch="Sede Norte")

        response = self.create_patient(clinic=other_clinic.id)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(Patient.objects.count(), 2)

    def test_discount_out_of_range_is_rejected(self):
        response = self.create_patient(insurance_discount_percent=150)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("insurance_discount_percent", response.data)

    def test_filter_inactive_patients(self):
        Patient.objects.create(
            clinic=self.clinic,
            first_name="Activo",
            last_name="Uno",
            document_number="1111111",
        )
        Patient.objects.create(
            clinic=self.clinic,
            first_name="Inactivo",
            last_name="Dos",
            document_number="2222222",
            is_active=False,
        )

        response = self.client.get(reverse("patient-list"), {"is_active": "false"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["first_name"], "Inactivo")

    def test_search_by_document_and_phone(self):
        self.create_patient()

        by_document = self.client.get(reverse("patient-list"), {"search": "8541236"})
        by_phone = self.client.get(reverse("patient-list"), {"search": "70012345"})

        self.assertEqual(by_document.data["count"], 1)
        self.assertEqual(by_phone.data["count"], 1)

    def test_partial_update_keeps_clinic(self):
        created = self.create_patient()
        url = reverse("patient-detail", args=[created.data["id"]])

        response = self.client.patch(url, {"phone": "59171111111"}, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data["phone"], "59171111111")
        self.assertEqual(response.data["clinic"], self.clinic.id)

    def test_patient_list_and_detail_are_scoped_by_clinic(self):
        own = self.create_patient()
        other_clinic = Clinic.objects.create(name="Sede Norte", branch="Sede Norte")
        other = Patient.objects.create(
            clinic=other_clinic,
            first_name="Mateo",
            last_name="Quiroga",
            document_number="7712345-LP",
        )

        listing = self.client.get(reverse("patient-list"))
        self.assertEqual(listing.status_code, status.HTTP_200_OK)
        self.assertEqual([row["id"] for row in listing.data["results"]], [own.data["id"]])

        detail = self.client.get(reverse("patient-detail", args=[other.id]))
        self.assertEqual(detail.status_code, status.HTTP_404_NOT_FOUND)
