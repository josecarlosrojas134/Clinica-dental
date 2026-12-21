import os

from django.conf import settings
from django.core.files.storage import FileSystemStorage


class PrivateMediaStorage(FileSystemStorage):
    """
    Almacenamiento para documentos clínicos sensibles (firmas y consentimientos
    escaneados). Vive fuera de MEDIA_ROOT, no tiene URL pública y solo se
    entrega mediante endpoints autenticados del backend.
    """

    def __init__(self, *args, **kwargs):
        kwargs.setdefault("base_url", None)
        super().__init__(*args, **kwargs)

    @property
    def base_location(self):
        return settings.PRIVATE_MEDIA_ROOT

    @property
    def location(self):
        return os.path.abspath(self.base_location)


private_storage = PrivateMediaStorage()
