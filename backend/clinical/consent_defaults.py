"""
Plantillas base de consentimientos informados.

IMPORTANTE: son BORRADORES de ejemplo. Antes de usarse en la clínica deben ser
revisados y aprobados por la dirección clínica y asesoría legal. El sistema
conserva el estado de revisión en cada plantilla y en cada consentimiento firmado.
"""

from django.utils import timezone

VERSION = "Borrador 2026-12"
DRAFT_NOTICE = (
    "BORRADOR sujeto a revisión por la clínica y asesoría legal. "
    "No constituye un documento legal definitivo."
)

DEFAULT_CONSENT_TEMPLATES = [
    {
        "code": "general",
        "name": "Consentimiento general odontológico",
        "procedure_type": "Tratamiento odontológico general",
        "title": "Consentimiento informado para tratamiento odontológico",
        "requires_witness": False,
        "body": """{notice}

Yo, {{paciente}}, con documento de identidad {{documento}}, en fecha {{fecha}}, otorgo mi consentimiento informado para recibir atención odontológica en {{clinica}}, a cargo del profesional {{odontologo}}, para el procedimiento: {{procedimiento}}.

1. Información recibida. Se me explicó de forma comprensible mi diagnóstico, la naturaleza del tratamiento, los resultados esperados y las alternativas disponibles, incluyendo la opción de no realizar tratamiento.
2. Riesgos y complicaciones. Comprendo que todo procedimiento odontológico implica riesgos, entre ellos dolor, inflamación, sangrado, infección, sensibilidad, reacciones a medicamentos o anestésicos y necesidad de tratamientos adicionales. Se me informó sobre las medidas para prevenirlos y manejarlos.
3. Indicaciones. Me comprometo a cumplir las indicaciones entregadas, asistir a los controles programados y comunicar oportunamente cualquier síntoma inusual.
4. Economía del tratamiento. Conozco el presupuesto correspondiente, los pagos acordados y que puede requerirse un presupuesto adicional si durante la atención se encuentra una condición no prevista.
5. Confidencialidad y datos. Autorizo el registro de mis datos clínicos y la conservación de la documentación necesaria para mi atención, con resguardo de mi información personal.
6. Revocatoria. Puedo retirar este consentimiento en cualquier momento antes de la realización del procedimiento, dejando constancia escrita, sin que ello afecte la atención de urgencia que requiera.

Doy mi consentimiento de forma libre e informada luego de haber podido formular preguntas y recibir respuesta.

Firma del paciente o representante: ____________________________
Nombre: {{paciente}}
Documento: {{documento}}
Fecha: {{fecha}}

Firma y sello del odontólogo responsable: ____________________________
{{odontologo}}
{{clinica}}""",
    },
    {
        "code": "exodoncia",
        "name": "Consentimiento para exodoncia / cirugía oral",
        "procedure_type": "Exodoncia y cirugía oral",
        "title": "Consentimiento informado para exodoncia o cirugía oral",
        "requires_witness": False,
        "body": """{notice}

Yo, {{paciente}}, con documento de identidad {{documento}}, en fecha {{fecha}}, autorizo a {{clinica}} y al profesional {{odontologo}} a realizar el procedimiento: {{procedimiento}}.

1. Procedimiento. Se me explicó que incluye la extracción de una o más piezas dentarias u otra intervención quirúrgica oral, bajo anestesia local o la técnica indicada por el profesional.
2. Riesgos. Comprendo la posibilidad de dolor, inflamación, sangrado, infección, alveolitis, lesión de estructuras vecinas, parestesia temporal o permanente, fractura de la pieza o de hueso, comunicación con el seno maxilar, retraso de cicatrización y necesidad de cirugía complementaria.
3. Alternativas. Se me informaron las alternativas, como mantener la pieza, tratamientos de conducto, reconstrucción o diferir la extracción, según corresponda.
4. Cuidados. Me comprometo a cumplir las indicaciones postoperatorias, no fumar, evitar esfuerzos y asistir al control. Entiendo que no seguir las indicaciones aumenta el riesgo de complicaciones.
5. Presupuesto. Conozco el costo del procedimiento y la posibilidad de gastos adicionales si se presentan complicaciones o procedimientos no previstos.

Confirmo que tuve oportunidad de preguntar y que recibí explicación suficiente.

Firma del paciente o representante: ____________________________
Nombre: {{paciente}}
Documento: {{documento}}
Fecha: {{fecha}}

Firma y sello del odontólogo responsable: ____________________________
{{odontologo}}
{{clinica}}""",
    },
    {
        "code": "endodoncia",
        "name": "Consentimiento para tratamiento de conducto",
        "procedure_type": "Endodoncia",
        "title": "Consentimiento informado para tratamiento endodóntico",
        "requires_witness": False,
        "body": """{notice}

Yo, {{paciente}}, con documento de identidad {{documento}}, en fecha {{fecha}}, otorgo mi consentimiento para el tratamiento endodóntico indicado: {{procedimiento}}, a realizarse en {{clinica}} por {{odontologo}}.

1. Procedimiento. Se me explicó que consiste en la limpieza, conformación y obturación de los conductos radiculares, en una o varias sesiones, y que la pieza tratada requerirá normalmente una restauración o corona posterior.
2. Riesgos. Comprendo que pueden presentarse dolor o inflamación, infección, fractura de la pieza, instrumentación del conducto, perforación, reacción a medicamentos o anestésicos, persistencia de la infección y posible necesidad de tratamiento adicional o extracción.
3. Pronóstico. Entiendo que el éxito del tratamiento depende de la condición de la pieza y de la estructura remanente, y que no se garantiza la conservación indefinida del diente.
4. Alternativas. Se me informó sobre alternativas como la exodoncia, el monitoreo o la derivación a un especialista.
5. Indicaciones y costos. Me comprometo a cumplir las indicaciones y controles. Conozco el presupuesto y la posibilidad de costos adicionales por restauraciones o procedimientos complementarios.

Doy mi consentimiento de forma voluntaria e informada.

Firma del paciente o representante: ____________________________
Nombre: {{paciente}}
Documento: {{documento}}
Fecha: {{fecha}}

Firma y sello del odontólogo responsable: ____________________________
{{odontologo}}
{{clinica}}""",
    },
    {
        "code": "implantes",
        "name": "Consentimiento para implantes dentales",
        "procedure_type": "Implantología",
        "title": "Consentimiento informado para tratamiento con implantes dentales",
        "requires_witness": True,
        "body": """{notice}

Yo, {{paciente}}, con documento de identidad {{documento}}, en fecha {{fecha}}, autorizo la realización del procedimiento: {{procedimiento}}, en {{clinica}}, por el profesional {{odontologo}}.

1. Procedimiento. Se me explicó que contempla la evaluación prequirúrgica, estudios complementarios, colocación del implante, periodo de cicatrización y colocación posterior de la rehabilitación protésica.
2. Riesgos. Comprendo la posibilidad de dolor, inflamación, sangrado, infección, hematoma, lesión de estructuras vecinas, falta de integración del implante, pérdida de hueso, necesidad de injertos, reintervención o retiro del implante.
3. Factores que influyen. Entiendo que el hábito de fumar, enfermedades sistémicas, medicamentos, higiene deficiente y otros factores pueden afectar el resultado y la duración del tratamiento.
4. Alternativas. Se me informaron alternativas como prótesis removible, prótesis fija sobre dientes naturales o no realizar tratamiento.
5. Cuidados y controles. Me comprometo a asistir a controles, mantener higiene adecuada y seguir las indicaciones. Conozco el costo, la forma de pago y que pueden generarse costos adicionales por injertos, estudios o ajustes.

Confirmo que comprendí la información y tuve oportunidad de hacer preguntas.

Firma del paciente o representante: ____________________________
Nombre: {{paciente}}
Documento: {{documento}}
Fecha: {{fecha}}

Firma del testigo: ____________________________
Nombre y documento: ____________________________

Firma y sello del odontólogo responsable: ____________________________
{{odontologo}}
{{clinica}}""",
    },
    {
        "code": "ortodoncia",
        "name": "Consentimiento para tratamiento de ortodoncia",
        "procedure_type": "Ortodoncia",
        "title": "Consentimiento informado para tratamiento de ortodoncia",
        "requires_witness": False,
        "body": """{notice}

Yo, {{paciente}}, con documento de identidad {{documento}}, en fecha {{fecha}}, otorgo mi consentimiento para iniciar el tratamiento de ortodoncia: {{procedimiento}}, en {{clinica}}, bajo supervisión de {{odontologo}}.

1. Procedimiento. Se me explicó el plan de tratamiento, los aparatos a utilizar, la duración estimada, la necesidad de controles periódicos y de la colaboración activa del paciente.
2. Riesgos. Comprendo que pueden presentarse molestias o dolor, caries, inflamación de encías, reabsorción radicular, movilidad dental, pérdida de anclaje, fractura o descementado de aparatos, alergias y cambios no previstos.
3. Colaboración. Me comprometo a asistir puntualmente a los controles, mantener una higiene adecuada, usar los aparatos según indicación y comunicar cualquier molestia.
4. Resultados. Entiendo que el resultado depende de la respuesta biológica y de mi colaboración, y que al finalizar puede ser necesaria retención u otros procedimientos complementarios.
5. Alternativas y costos. Se me informaron alternativas de tratamiento y conozco el presupuesto, la forma de pago y la posibilidad de costos adicionales.

Doy mi consentimiento de manera libre e informada.

Firma del paciente o representante: ____________________________
Nombre: {{paciente}}
Documento: {{documento}}
Fecha: {{fecha}}

Firma y sello del odontólogo responsable: ____________________________
{{odontologo}}
{{clinica}}""",
    },
]


def render_consent_body(body, patient, template, professional_name, clinic):
    """Reemplaza los marcadores de la plantilla por los datos del paciente y la atención."""
    display_name = professional_name or "____________________"
    clinic_label = clinic.name
    if getattr(clinic, "branch", ""):
        clinic_label = f"{clinic.name} · {clinic.branch}"
    replacements = {
        "{{paciente}}": patient.full_name,
        "{{documento}}": f"{patient.get_document_type_display()} {patient.document_number}",
        "{{fecha}}": timezone.localtime().strftime("%d/%m/%Y"),
        "{{procedimiento}}": template.procedure_type,
        "{{tratamiento}}": template.procedure_type,
        "{{odontologo}}": display_name,
        "{{clinica}}": clinic_label,
    }
    text = (body or "").replace("{notice}", DRAFT_NOTICE)
    for token, value in replacements.items():
        text = text.replace(token, value)
    return text.strip()
