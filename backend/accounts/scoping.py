"""Reglas de alcance por clínica y rol, compartidas por los módulos clínicos."""

from .models import Clinic, User


def user_clinic_id(user):
    """
    Devuelve el ID de la clínica a la que puede acceder el usuario.

    - `None` solo para superusuarios sin clínica asignada: acceso global.
    - `0` si el usuario no tiene clínica ni existe una clínica activa: sin acceso.
    """
    if not user or not user.is_authenticated:
        return 0

    clinic_id = getattr(user, "clinic_id", None)
    if clinic_id:
        return clinic_id

    professional = getattr(user, "professional", None)
    if professional and professional.clinic_id:
        return professional.clinic_id

    if getattr(user, "is_superuser", False):
        return None

    return (
        Clinic.objects.filter(is_active=True)
        .order_by("id")
        .values_list("id", flat=True)
        .first()
        or 0
    )


def is_clinical_editor(user):
    """Odontólogo, administrador o superusuario pueden modificar datos clínicos."""
    if not user or not user.is_authenticated:
        return False
    if getattr(user, "is_superuser", False):
        return True
    return getattr(user, "role", None) in {User.Role.ADMIN, User.Role.DENTIST}


def is_admin(user):
    if not user or not user.is_authenticated:
        return False
    return bool(getattr(user, "is_superuser", False) or getattr(user, "role", None) == User.Role.ADMIN)
