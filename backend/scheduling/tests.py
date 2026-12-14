from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, Professional, User
from catalog.models import Treatment
from patients.models import Patient

from .models import Appointment


def local_slot(days=1, hour=9, minute=0):
    base = timezone.localtime(timezone.now()).replace(
        hour=hour, minute=minute, second=0, microsecond=0
    )
    return base + timedelta(days=days)


class AppointmentApiTests(APITestCase):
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
        self.other_user = User.objects.create_user(
            email="dr.quiroga@denticare.bo",
            password="DentiCare2026!",
            full_name="Dr. Mateo Quiroga",
            role=User.Role.DENTIST,
        )
        self.other_professional = Professional.objects.create(
            user=self.other_user, clinic=self.clinic, specialty="Endodoncia"
        )
        self.patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Valentina",
            last_name="Silva Morán",
            document_number="8541236-CB",
            phone="59170000000",
        )
        self.second_patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Mateo",
            last_name="Quiroga",
            document_number="7712345-CB",
        )
        self.treatment = Treatment.objects.create(
            code="D3330",
            name="Endodoncia Mecanizada Multirradicular",
            category=Treatment.Category.ENDODONCIA,
            price="1800.00",
            duration_minutes=90,
        )
        self.client.force_authenticate(self.user)

    def create_appointment(self, **overrides):
        payload = {
            "patient": self.patient.id,
            "professional": self.professional.id,
            "treatment": self.treatment.id,
            "start_at": local_slot().isoformat(),
            "duration_minutes": 60,
        }
        payload.update(overrides)
        return self.client.post(reverse("appointment-list"), payload, format="json")

    def test_create_appointment_sets_clinic_and_author(self):
        response = self.create_appointment()

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        appointment = Appointment.objects.get()
        self.assertEqual(appointment.clinic, self.clinic)
        self.assertEqual(appointment.created_by, self.user)
        self.assertEqual(appointment.status, Appointment.Status.SCHEDULED)
        self.assertEqual(response.data["patient_name"], "Valentina Silva Morán")

    def test_create_requires_authentication(self):
        self.client.force_authenticate(None)

        response = self.create_appointment()

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_professional_overlap_is_rejected(self):
        self.create_appointment(start_at=local_slot(hour=9).isoformat(), duration_minutes=60)

        response = self.create_appointment(
            patient=self.second_patient.id,
            start_at=local_slot(hour=9, minute=30).isoformat(),
            duration_minutes=30,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("start_at", response.data)
        self.assertEqual(Appointment.objects.count(), 1)

    def test_back_to_back_appointments_are_allowed(self):
        self.create_appointment(start_at=local_slot(hour=9).isoformat(), duration_minutes=60)

        response = self.create_appointment(
            patient=self.second_patient.id,
            start_at=local_slot(hour=10).isoformat(),
            duration_minutes=30,
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_cancelled_appointment_does_not_block_slot(self):
        self.create_appointment(
            start_at=local_slot(hour=9).isoformat(),
            duration_minutes=60,
            status=Appointment.Status.CANCELLED,
        )

        response = self.create_appointment(
            patient=self.second_patient.id,
            start_at=local_slot(hour=9).isoformat(),
            duration_minutes=60,
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)

    def test_patient_double_booking_is_rejected(self):
        self.create_appointment(
            start_at=local_slot(hour=9).isoformat(), duration_minutes=60
        )

        response = self.create_appointment(
            professional=self.other_professional.id,
            start_at=local_slot(hour=9, minute=15).isoformat(),
            duration_minutes=30,
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("start_at", response.data)
        self.assertEqual(Appointment.objects.count(), 1)

    def test_invalid_duration_is_rejected(self):
        response = self.create_appointment(duration_minutes=1)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("duration_minutes", response.data)

    def test_filter_appointments_by_date(self):
        tomorrow = local_slot(days=1).date().isoformat()
        self.create_appointment(start_at=local_slot(days=1).isoformat())
        self.create_appointment(
            patient=self.second_patient.id, start_at=local_slot(days=2).isoformat()
        )

        response = self.client.get(reverse("appointment-list"), {"date": tomorrow})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["start_at"][:10], tomorrow)

    def test_filter_by_range_and_status(self):
        self.create_appointment(
            start_at=local_slot(days=1).isoformat(), status=Appointment.Status.CONFIRMED
        )
        self.create_appointment(
            patient=self.second_patient.id,
            start_at=local_slot(days=2).isoformat(),
            status=Appointment.Status.SCHEDULED,
        )

        response = self.client.get(
            reverse("appointment-list"),
            {
                "start": local_slot(days=1).date().isoformat(),
                "end": local_slot(days=1).date().isoformat(),
                "status": Appointment.Status.CONFIRMED,
            },
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_search_by_patient_name(self):
        self.create_appointment()
        self.create_appointment(patient=self.second_patient.id, start_at=local_slot(hour=15).isoformat())

        response = self.client.get(reverse("appointment-list"), {"search": "Valentina"})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    def test_partial_update_status(self):
        created = self.create_appointment()
        url = reverse("appointment-detail", args=[created.data["id"]])

        response = self.client.patch(url, {"status": Appointment.Status.COMPLETED}, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.assertEqual(response.data["status"], "COMPLETED")
        self.assertEqual(response.data["status_display"], "Atendida")

    def test_delete_appointment(self):
        created = self.create_appointment()
        url = reverse("appointment-detail", args=[created.data["id"]])

        response = self.client.delete(url)

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Appointment.objects.exists())
