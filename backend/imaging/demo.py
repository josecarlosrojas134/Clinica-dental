"""Genera radiografías demo para que el módulo tenga contenido inicial."""

import math
import random
from pathlib import Path

from django.conf import settings
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from .models import Radiograph

DEMO_DIR = "radiographs/demo"


def _canvas(width, height, base=18):
    image = Image.new("L", (width, height), base)
    draw = ImageDraw.Draw(image)
    for y in range(height):
        shade = int(base + 26 * (1 - abs(y / height - 0.5) * 2))
        draw.line([(0, y), (width, y)], fill=shade)
    return image


def _finish(image, noise=20, blur=1.1):
    image = image.filter(ImageFilter.GaussianBlur(blur))
    grain = Image.effect_noise(image.size, noise).convert("L")
    image = Image.blend(image, grain, 0.10)
    image = ImageOps.autocontrast(image, cutoff=1)
    width, height = image.size
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).ellipse(
        (-width * 0.18, -height * 0.18, width * 1.18, height * 1.18), fill=255
    )
    mask = mask.filter(ImageFilter.GaussianBlur(min(width, height) // 9))
    return Image.composite(image, Image.new("L", image.size, 0), mask)


def _tooth(draw, x, y, width, height, shade, root=True):
    draw.rounded_rectangle(
        (x - width / 2, y, x + width / 2, y + height * 0.55),
        radius=max(3, int(width * 0.18)),
        fill=shade,
        outline=max(0, shade - 35),
    )
    if root:
        draw.polygon(
            [
                (x - width * 0.28, y + height * 0.42),
                (x - width * 0.10, y + height),
                (x + width * 0.08, y + height * 0.42),
            ],
            fill=max(0, shade - 18),
        )
        draw.polygon(
            [
                (x + width * 0.05, y + height * 0.42),
                (x + width * 0.16, y + height * 0.93),
                (x + width * 0.30, y + height * 0.42),
            ],
            fill=max(0, shade - 25),
        )


def _panoramic():
    width, height = 1500, 760
    image = _canvas(width, height, 12)
    draw = ImageDraw.Draw(image)

    # Sombra de maxilar y mandíbula
    draw.ellipse((-80, 60, width + 80, 500), fill=44)
    draw.ellipse((20, 300, width - 20, 900), fill=58)
    draw.ellipse((120, 120, width - 120, 430), fill=24)
    draw.ellipse((140, 470, width - 140, 760), fill=30)

    lower = [
        (270, 390, 52, 70, 178),
        (330, 405, 48, 66, 186),
        (388, 418, 44, 62, 192),
        (442, 426, 40, 58, 198),
        (494, 430, 37, 55, 204),
        (544, 431, 35, 53, 208),
        (594, 430, 34, 52, 210),
        (644, 428, 35, 53, 208),
        (696, 424, 38, 56, 202),
        (750, 417, 41, 59, 196),
        (806, 406, 45, 63, 190),
        (864, 393, 49, 67, 184),
        (926, 376, 53, 71, 178),
        (990, 355, 57, 76, 172),
    ]
    for x, y, w, h, shade in lower:
        _tooth(draw, x, y, w, h, shade, root=True)

    # Arcada superior invertida
    for index, (x, y, w, h, shade) in enumerate(lower[:12]):
        offset = int(84 - abs(index - 5.5) * 11)
        _tooth(draw, x + 20, y - offset - 40, w, h, min(255, shade + 8), root=True)

    # Refuerzos y senos maxilares
    draw.ellipse((150, 150, 420, 300), fill=36)
    draw.ellipse((width - 420, 150, width - 150, 300), fill=36)
    draw.arc((220, 330, 760, 560), 200, 340, fill=120, width=4)
    draw.arc((740, 330, 1280, 560), 200, 340, fill=120, width=4)
    return _finish(image, noise=24, blur=1.4)


def _periapical():
    width, height = 760, 940
    image = _canvas(width, height, 10)
    draw = ImageDraw.Draw(image)

    # Hueso alveolar
    draw.ellipse((-100, -40, width + 100, height + 120), fill=48)
    draw.ellipse((70, 360, width - 70, height + 80), fill=34)
    for i in range(-3, 12):
        y = 420 + i * 42
        draw.line([(90, y), (width - 90, y + 14)], fill=76, width=2)

    # Pieza central con conductos
    _tooth(draw, 380, 120, 160, 300, 214, root=False)
    draw.rounded_rectangle((300, 120, 460, 300), radius=32, fill=222, outline=188)
    draw.ellipse((330, 280, 430, 460), fill=196)
    draw.polygon([(344, 420), (366, 820), (396, 420)], fill=186)
    draw.polygon([(388, 420), (414, 790), (438, 420)], fill=178)
    draw.line([(369, 300), (381, 760)], fill=72, width=9)
    draw.line([(412, 300), (420, 735)], fill=82, width=7)

    # Piezas vecinas
    _tooth(draw, 180, 175, 120, 240, 188, root=False)
    draw.rounded_rectangle((120, 175, 240, 330), radius=24, fill=196, outline=164)
    draw.polygon([(146, 300), (166, 700), (196, 300)], fill=168)

    _tooth(draw, 580, 155, 130, 250, 190, root=False)
    draw.rounded_rectangle((515, 155, 645, 325), radius=26, fill=198, outline=164)
    draw.polygon([(552, 300), (574, 720), (606, 300)], fill=170)

    draw.ellipse((300, 40, 470, 190), fill=26)
    return _finish(image, noise=22, blur=1.2)


def _bitewing():
    width, height = 1040, 700
    image = _canvas(width, height, 12)
    draw = ImageDraw.Draw(image)
    draw.ellipse((-80, 180, width + 80, height + 250), fill=58)
    draw.ellipse((-40, 310, width + 40, height + 180), fill=30)
    for i in range(6):
        x = 150 + i * 135
        _tooth(draw, x, 210, 108, 170, 200 - i * 4, root=False)
        draw.rounded_rectangle(
            (x - 54, 210, x + 54, 390), radius=22, fill=214 - i * 4, outline=170
        )
        draw.polygon(
            [(x - 34, 370), (x - 10, 620), (x + 8, 370)], fill=184 - i * 4
        )
        draw.polygon(
            [(x + 14, 370), (x + 34, 600), (x + 46, 370)], fill=178 - i * 4
        )
        draw.ellipse((x - 36, 235, x + 10, 305), fill=176)
    draw.arc((90, 390, 520, 620), 200, 340, fill=118, width=5)
    draw.arc((520, 390, 950, 620), 200, 340, fill=118, width=5)
    return _finish(image, noise=20, blur=1.1)


def _cbct():
    width = height = 780
    image = Image.new("L", (width, height), 8)
    draw = ImageDraw.Draw(image)
    draw.ellipse((58, 58, width - 58, height - 58), fill=52)
    draw.ellipse((112, 112, width - 112, height - 112), fill=30)
    draw.ellipse((170, 170, width - 170, height - 170), fill=22)

    # Hueso cortical
    draw.arc((70, 70, width - 70, height - 70), 20, 340, fill=196, width=26)
    draw.arc((70, 70, width - 70, height - 70), 340, 380, fill=150, width=18)

    # Conducto mandibular y seno
    draw.arc((150, 300, 640, 720), 200, 340, fill=120, width=9)
    draw.ellipse((470, 180, 670, 360), fill=16, outline=90, width=3)

    # Corte de pieza 36
    draw.ellipse((300, 300, 500, 520), fill=214, outline=150, width=5)
    draw.ellipse((340, 340, 460, 480), fill=168)
    draw.ellipse((370, 370, 430, 450), fill=42)
    draw.ellipse((386, 386, 414, 434), fill=28)
    draw.line([(400, 450), (400, 560)], fill=150, width=8)
    draw.line([(330, 510), (470, 510)], fill=110, width=3)

    for x, y, r in [(210, 520, 18), (600, 520, 14), (250, 260, 11), (560, 650, 12)]:
        draw.ellipse((x - r, y - r, x + r, y + r), fill=120)
    return _finish(image, noise=16, blur=1.0)


DEMO_STUDIES = [
    {
        "title": "Panorámica inicial · Valoración integral",
        "study_type": Radiograph.StudyType.PANORAMIC,
        "tooth": "GEN",
        "days_ago": 45,
        "filename": "panoramica-inicial.png",
        "findings": (
            "Arcadas completas. Se observa leve pérdida de cresta ósea horizontal en "
            "sector posterior. Senos maxilares neumatizados, sin hallazgos agudos."
        ),
        "notes": "Estudio de referencia tomado en la primera consulta.",
    },
    {
        "title": "Periapical pieza 16 · Control endodóntico",
        "study_type": Radiograph.StudyType.PERIAPICAL,
        "tooth": "16",
        "days_ago": 12,
        "filename": "periapical-16.png",
        "findings": (
            "Conductos radiculares obturados hasta el tercio apical. Sin imagen de "
            "lesión periapical activa. Buena adaptación de la obturación."
        ),
        "notes": "Control posterior a endodoncia mecanizada. Autoriza perno y corona.",
    },
    {
        "title": "Bitewing derecha · Caries interproximal",
        "study_type": Radiograph.StudyType.BITEWING,
        "tooth": "24",
        "days_ago": 8,
        "filename": "bitewing-derecha.png",
        "findings": (
            "Radiolucidez interproximal en mesial de pieza 24 compatible con caries "
            "incipiente. Restauración previa en pieza 25 sin filtraciones."
        ),
        "notes": "Se planifica restauración de resina compuesta 2 caras.",
    },
    {
        "title": "CBCT · Planificación implante 36",
        "study_type": Radiograph.StudyType.CBCT,
        "tooth": "36",
        "days_ago": 4,
        "filename": "cbct-36.png",
        "findings": (
            "Reborde alveolar con altura disponible de 11.8 mm y ancho de 6.2 mm. "
            "Conducto mandibular a 3.4 mm del ápice planificado. Densidad ósea D2."
        ),
        "notes": "Corte axial de planificación. Requiere guía quirúrgica.",
    },
]


def _save_image(image, filename):
    target = Path(settings.MEDIA_ROOT) / DEMO_DIR / filename
    target.parent.mkdir(parents=True, exist_ok=True)
    image.save(target, "PNG", optimize=True)
    return f"{DEMO_DIR}/{filename}", target.stat().st_size


def create_demo_radiographs(patient, uploaded_by):
    from datetime import timedelta

    from django.utils import timezone

    demo_root = Path(settings.MEDIA_ROOT) / DEMO_DIR
    if demo_root.exists():
        # En Windows (OneDrive, antivirus o el servidor activo) la carpeta puede
        # estar bloqueada. Se limpia archivo por archivo y se continúa; las
        # imágenes se vuelven a escribir en la misma ruta.
        for path in demo_root.iterdir():
            try:
                if path.is_file():
                    path.unlink()
            except OSError:
                pass
        try:
            demo_root.rmdir()
        except OSError:
            pass
    Radiograph.objects.filter(is_demo=True).delete()

    builders = {
        "panoramica-inicial.png": _panoramic,
        "periapical-16.png": _periapical,
        "bitewing-derecha.png": _bitewing,
        "cbct-36.png": _cbct,
    }
    today = timezone.localdate()
    created = []
    for study in DEMO_STUDIES:
        image = builders[study["filename"]]()
        relative_path, size = _save_image(image, study["filename"])
        created.append(
            Radiograph.objects.create(
                clinic=patient.clinic,
                patient=patient,
                title=study["title"],
                study_type=study["study_type"],
                tooth=study["tooth"],
                taken_at=today - timedelta(days=study["days_ago"]),
                file=relative_path,
                mime_type="image/png",
                file_size=size,
                original_name=study["filename"],
                notes=study["notes"],
                findings=study["findings"],
                uploaded_by=uploaded_by,
                is_demo=True,
            )
        )
    return created
