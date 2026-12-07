import os
import shutil
import tempfile
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, Professional, User
from billing.models import Budget
from patients.models import Patient

from .models import ClinicalNote


class ClinicalNoteApiTests(APITestCase):
    def setUp(self):
        self.media_dir = tempfile.mkdtemp()
        self.override = override_settings(MEDIA_ROOT=self.media_dir)
        self.override.enable()
        self.addCleanup(self.override.disable)
        self.addCleanup(shutil.rmtree, self.media_dir, ignore_errors=True)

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
        self.other_patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Mateo",
            last_name="Quiroga",
            document_number="7712345-CB",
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
        self.list_url = reverse("clinical-note-list")
        self.dictate_url = reverse("clinical-note-dictate")
        self.client.force_authenticate(self.user)

    def create_note(self, **overrides):
        data = {
            "patient": self.patient.id,
            "budget": self.budget.id,
            "title": "Control post-endodoncia",
            "text": "Paciente refiere leve sensibilidad al frío en pieza 16.",
        }
        data.update(overrides)
        return self.client.post(self.list_url, data, format="json")

    def audio(self, name="nota.webm", content=b"fake-audio-data"):
        return SimpleUploadedFile(name, content, content_type="audio/webm")

    def test_list_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_manual_note(self):
        response = self.create_note()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["source"], ClinicalNote.Source.MANUAL)
        self.assertEqual(response.data["author"], self.user.id)
        self.assertEqual(response.data["patient_name"], "Valentina Silva Morán")
        self.assertEqual(response.data["budget_code"], self.budget.code)
        self.assertEqual(response.data["title"], "Control post-endodoncia")
        self.assertEqual(ClinicalNote.objects.count(), 1)

    def test_create_manual_note_generates_title_when_omitted(self):
        response = self.client.post(
            self.list_url,
            {
                "patient": self.patient.id,
                "budget": self.budget.id,
                "text": "Nota sin título explícito.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["title"].startswith("Nota clínica ·"))

    def test_list_filters_by_patient_and_budget(self):
        self.create_note()
        self.create_note(
            patient=self.other_patient.id,
            budget=None,
            title="Nota de otro paciente",
            text="Sin relación con el presupuesto anterior.",
        )

        response = self.client.get(self.list_url, {"patient": self.patient.id})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

        response = self.client.get(self.list_url, {"budget": self.budget.id})
        self.assertEqual(response.data["count"], 1)

    def test_search_notes(self):
        self.create_note()
        response = self.client.get(self.list_url, {"search": "sensibilidad"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)

    @patch("clinical.views.transcribe_audio", return_value=("Pieza 16 sin lesión periapical.", "es", 4.2))
    def test_dictate_creates_note_and_saves_audio(self, _transcribe):
        response = self.client.post(
            self.dictate_url,
            {
                "patient": self.patient.id,
                "budget": self.budget.id,
                "audio": self.audio(),
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["source"], ClinicalNote.Source.VOICE)
        self.assertEqual(response.data["text"], "Pieza 16 sin lesión periapical.")
        self.assertAlmostEqual(response.data["audio_duration"], 4.2)
        self.assertTrue(response.data["audio_url"])
        self.assertEqual(response.data["audio_name"].endswith(".webm"), True)

        note = ClinicalNote.objects.get()
        self.assertTrue(os.path.exists(note.audio.path))

    @patch("clinical.views.transcribe_audio", return_value=("", "es", 2.0))
    def test_dictate_rejects_empty_transcription(self, _transcribe):
        response = self.client.post(
            self.dictate_url,
            {"patient": self.patient.id, "audio": self.audio()},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("audio", response.data)
        self.assertEqual(ClinicalNote.objects.count(), 0)

    def test_dictate_rejects_unsupported_audio_format(self):
        response = self.client.post(
            self.dictate_url,
            {"patient": self.patient.id, "audio": self.audio(name="nota.txt")},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("audio", response.data)

    def test_dictate_rejects_budget_from_another_patient(self):
        response = self.client.post(
            self.dictate_url,
            {
                "patient": self.other_patient.id,
                "budget": self.budget.id,
                "audio": self.audio(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("budget", response.data)

    def test_update_note_text(self):
        note = ClinicalNote.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            budget=self.budget,
            author=self.user,
            title="Nota inicial",
            text="Texto inicial.",
        )
        response = self.client.patch(
            reverse("clinical-note-detail", args=[note.id]),
            {"text": "Texto corregido por el odontólogo."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        note.refresh_from_db()
        self.assertEqual(note.text, "Texto corregido por el odontólogo.")

    @patch("clinical.views.transcribe_audio", return_value=("Nota con audio.", "es", 3.5))
    def test_delete_note_removes_audio_file(self, _transcribe):
        response = self.client.post(
            self.dictate_url,
            {"patient": self.patient.id, "audio": self.audio()},
            format="multipart",
        )
        note = ClinicalNote.objects.get()
        audio_path = note.audio.path
        self.assertTrue(os.path.exists(audio_path))

        response = self.client.delete(reverse("clinical-note-detail", args=[note.id]))
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(ClinicalNote.objects.count(), 0)
        self.assertFalse(os.path.exists(audio_path))
