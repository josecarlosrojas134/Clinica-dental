import shutil
import tempfile
from io import BytesIO
from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils import timezone
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import Clinic, User
from patients.models import Patient

from .models import Radiograph

MAX_SIZE = 20 * 1024 * 1024


def sample_png(name="panoramica.png", color=120):
    buffer = BytesIO()
    Image.new("L", (12, 12), color).save(buffer, "PNG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


class ImagingApiTests(APITestCase):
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
        self.patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Valentina",
            last_name="Silva Morán",
            document_number="8541236-CB",
            phone="59170000000",
        )
        self.list_url = reverse("radiograph-list")
        self.stats_url = reverse("radiograph-stats")
        self.client.force_authenticate(self.user)

    def payload(self, **overrides):
        data = {
            "patient": self.patient.id,
            "title": "Periapical pieza 16",
            "study_type": Radiograph.StudyType.PERIAPICAL,
            "tooth": "16",
            "taken_at": timezone.localdate().isoformat(),
            "notes": "Control endodóntico.",
            "findings": "Sin lesión periapical activa.",
            "file": sample_png(),
        }
        data.update(overrides)
        return data

    def test_list_requires_authentication(self):
        self.client.force_authenticate(user=None)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_upload_creates_radiograph_and_serves_absolute_media_url(self):
        response = self.client.post(self.list_url, self.payload(), format="multipart")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED, response.data)
        self.assertEqual(response.data["patient_name"], "Valentina Silva Morán")
        self.assertEqual(response.data["tooth"], "16")
        self.assertEqual(response.data["tooth_display"], "#16")
        self.assertEqual(response.data["mime_type"], "image/png")
        self.assertGreater(response.data["file_size"], 0)
        self.assertTrue(response.data["is_image"])
        self.assertEqual(response.data["uploaded_by"], self.user.id)
        self.assertTrue(response.data["file_url"].startswith("http://"))

        radiograph = Radiograph.objects.get()
        self.assertEqual(radiograph.clinic, self.clinic)
        self.assertTrue(Path(radiograph.file.path).exists())

    def test_stats_counts_studies_patients_and_types(self):
        self.client.post(self.list_url, self.payload(), format="multipart")
        self.client.post(
            self.list_url,
            self.payload(title="Panorámica inicial", study_type=Radiograph.StudyType.PANORAMIC, tooth="GEN"),
            format="multipart",
        )

        response = self.client.get(self.stats_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["total"], 2)
        self.assertEqual(response.data["patients"], 1)
        self.assertEqual(response.data["by_type"]["PERIAPICAL"], 1)
        self.assertEqual(response.data["by_type"]["PANORAMIC"], 1)
        self.assertEqual(response.data["latest"]["title"], "Panorámica inicial")

    def test_filters_by_study_type_and_patient(self):
        self.client.post(self.list_url, self.payload(), format="multipart")
        self.client.post(
            self.list_url,
            self.payload(title="Bitewing", study_type=Radiograph.StudyType.BITEWING, tooth="24"),
            format="multipart",
        )

        response = self.client.get(self.list_url, {"study_type": "BITEWING", "patient": self.patient.id})

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(response.data["results"][0]["title"], "Bitewing")

    def test_rejects_missing_file(self):
        data = self.payload()
        data.pop("file")
        response = self.client.post(self.list_url, data, format="multipart")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data)

    def test_rejects_unsupported_extension(self):
        bad_file = SimpleUploadedFile("estudio.exe", b"binary", content_type="application/octet-stream")
        response = self.client.post(self.list_url, self.payload(file=bad_file), format="multipart")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data)

    def test_rejects_file_larger_than_20_mb(self):
        big_file = SimpleUploadedFile("grande.png", b"0" * (MAX_SIZE + 1), content_type="image/png")
        response = self.client.post(self.list_url, self.payload(file=big_file), format="multipart")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("file", response.data)

    def test_rejects_invalid_fdi_tooth(self):
        response = self.client.post(self.list_url, self.payload(tooth="99"), format="multipart")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("tooth", response.data)

    def test_delete_removes_the_file_from_storage(self):
        created = self.client.post(self.list_url, self.payload(), format="multipart")
        radiograph = Radiograph.objects.get(pk=created.data["id"])
        stored_path = Path(radiograph.file.path)
        self.assertTrue(stored_path.exists())

        response = self.client.delete(reverse("radiograph-detail", args=[radiograph.id]))

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Radiograph.objects.exists())
        self.assertFalse(stored_path.exists())
