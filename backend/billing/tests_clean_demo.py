import shutil
import tempfile
from io import StringIO
from pathlib import Path

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings

from accounts.models import Clinic
from billing.models import Budget
from clinical.models import ClinicalNote, ConsentTemplate, MedicalHistory, PatientConsent
from imaging.models import Radiograph
from patients.models import Patient

PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x00\x00\x00\x00:~\x9bU\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05"
    b"\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
)


class CleanDemoCommandTests(TestCase):
    def setUp(self):
        self.media_dir = tempfile.mkdtemp()
        self.private_dir = tempfile.mkdtemp()
        self.override = override_settings(
            MEDIA_ROOT=self.media_dir,
            PRIVATE_MEDIA_ROOT=self.private_dir,
        )
        self.override.enable()
        self.addCleanup(self.override.disable)
        self.addCleanup(shutil.rmtree, self.media_dir, ignore_errors=True)
        self.addCleanup(shutil.rmtree, self.private_dir, ignore_errors=True)

        self.clinic = Clinic.objects.create(name="Clínica demo", branch="Cochabamba")
        self.patient = Patient.objects.create(
            clinic=self.clinic,
            first_name="Valentina",
            last_name="Silva Morán",
            document_number="8541236-CB",
        )
        self.budget = Budget.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            code="PR-2026-0492",
        )

        self.demo_note = self.create_note("Nota demo", "Texto demo", is_demo=True)
        self.real_note = self.create_note("Nota real", "Texto real", is_demo=False)
        self.demo_radiograph = self.create_radiograph("Demo", is_demo=True)
        self.real_radiograph = self.create_radiograph("Real", is_demo=False)
        self.demo_history = MedicalHistory.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            chief_complaint="Historia demo",
            is_demo=True,
        )
        self.template = ConsentTemplate.objects.create(
            clinic=self.clinic,
            code="demo",
            name="Plantilla demo",
            procedure_type="General",
            title="Consentimiento demo",
            body="Texto demo",
        )
        self.demo_consent = self.create_consent("Consentimiento demo", is_demo=True)

    def create_consent(self, title, is_demo):
        return PatientConsent.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            template=self.template,
            template_name=self.template.name,
            title=title,
            body_snapshot="Texto del consentimiento demo.",
            scanned_document=SimpleUploadedFile(
                "consentimiento.pdf", b"%PDF-1.4 demo", content_type="application/pdf"
            ),
            is_demo=is_demo,
        )

    def create_note(self, title, text, is_demo):
        return ClinicalNote.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            budget=self.budget,
            title=title,
            text=text,
            is_demo=is_demo,
            audio=SimpleUploadedFile("nota.wav", b"audio-demo", content_type="audio/wav"),
        )

    def create_radiograph(self, title, is_demo):
        return Radiograph.objects.create(
            clinic=self.clinic,
            patient=self.patient,
            title=title,
            file=SimpleUploadedFile("estudio.png", PNG_BYTES, content_type="image/png"),
            is_demo=is_demo,
        )

    def test_dry_run_does_not_delete_anything(self):
        output = StringIO()

        call_command("clean_demo", stdout=output)

        self.assertEqual(ClinicalNote.objects.count(), 2)
        self.assertEqual(Radiograph.objects.count(), 2)
        self.assertTrue(MedicalHistory.objects.filter(id=self.demo_history.id).exists())
        self.assertTrue(PatientConsent.objects.filter(id=self.demo_consent.id).exists())
        self.assertTrue(Path(self.demo_note.audio.path).exists())
        self.assertIn("Modo simulación", output.getvalue())

    def test_yes_deletes_only_marked_demo_records(self):
        audio_path = self.demo_note.audio.path
        image_path = self.demo_radiograph.file.path
        consent_path = self.demo_consent.scanned_document.path
        output = StringIO()

        call_command("clean_demo", "--yes", stdout=output)

        self.assertFalse(ClinicalNote.objects.filter(id=self.demo_note.id).exists())
        self.assertFalse(Radiograph.objects.filter(id=self.demo_radiograph.id).exists())
        self.assertTrue(ClinicalNote.objects.filter(id=self.real_note.id).exists())
        self.assertTrue(Radiograph.objects.filter(id=self.real_radiograph.id).exists())
        self.assertFalse(Path(audio_path).exists())
        self.assertFalse(Path(image_path).exists())
        self.assertFalse(MedicalHistory.objects.filter(id=self.demo_history.id).exists())
        self.assertFalse(PatientConsent.objects.filter(id=self.demo_consent.id).exists())
        self.assertFalse(Path(consent_path).exists())
        self.assertTrue(Patient.objects.filter(id=self.patient.id).exists())
        self.assertTrue(Budget.objects.filter(id=self.budget.id).exists())

    def test_note_id_deletes_a_specific_note(self):
        call_command("clean_demo", "--yes", "--note-id", str(self.real_note.id), stdout=StringIO())

        self.assertFalse(ClinicalNote.objects.filter(id=self.real_note.id).exists())
        self.assertFalse(ClinicalNote.objects.filter(id=self.demo_note.id).exists())

    def test_include_seed_is_blocked_by_real_data(self):
        output = StringIO()

        call_command("clean_demo", "--include-seed", "--yes", stdout=output)

        self.assertTrue(Patient.objects.filter(id=self.patient.id).exists())
        self.assertTrue(Budget.objects.filter(id=self.budget.id).exists())
        self.assertTrue(ClinicalNote.objects.filter(id=self.real_note.id).exists())
        self.assertIn("NO se eliminarán", output.getvalue())

    def test_real_consent_blocks_seed_deletion(self):
        self.real_note.delete()
        self.real_radiograph.delete()
        real_consent = self.create_consent("Consentimiento real", is_demo=False)
        output = StringIO()

        call_command("clean_demo", "--include-seed", "--yes", stdout=output)

        self.assertTrue(Patient.objects.filter(id=self.patient.id).exists())
        self.assertTrue(PatientConsent.objects.filter(id=real_consent.id).exists())
        self.assertFalse(PatientConsent.objects.filter(id=self.demo_consent.id).exists())
        self.assertIn("consentimientos informados reales", output.getvalue())

    def test_include_seed_deletes_patient_when_no_real_data_remains(self):
        self.real_note.delete()
        self.real_radiograph.delete()

        call_command("clean_demo", "--include-seed", "--yes", stdout=StringIO())

        self.assertFalse(Patient.objects.filter(id=self.patient.id).exists())
        self.assertFalse(Budget.objects.filter(id=self.budget.id).exists())
        self.assertFalse(ClinicalNote.objects.exists())
        self.assertFalse(Radiograph.objects.exists())
