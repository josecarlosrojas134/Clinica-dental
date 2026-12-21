export const MAX_SIGNATURE_MB = 2;
export const MAX_SCAN_MB = 10;

export const SCAN_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'webp'];
export const SIGNATURE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'];

export function fileExtension(name: string): string {
  const clean = (name || '').trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1) : '';
}

export function formatFileSize(bytes: number): string {
  const size = Number(bytes) || 0;
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  if (size >= 1024) return `${Math.round(size / 1024)} KB`;
  return `${Math.round(size)} B`;
}

export function validateScanFile(file: File | null, maxMb = MAX_SCAN_MB): string | null {
  if (!file) return 'Selecciona el documento escaneado (PDF o imagen).';
  if (!SCAN_EXTENSIONS.includes(fileExtension(file.name))) {
    return 'Formato no permitido. Usa PDF, PNG, JPG o WEBP.';
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `El documento escaneado supera el límite de ${maxMb} MB.`;
  }
  return null;
}

export function validateSignatureFile(file: File, maxMb = MAX_SIGNATURE_MB): string | null {
  if (!SIGNATURE_EXTENSIONS.includes(fileExtension(file.name))) {
    return 'Formato de firma no permitido. Usa PNG, JPG o WEBP.';
  }
  if (file.size > maxMb * 1024 * 1024) {
    return `La firma supera el límite de ${maxMb} MB.`;
  }
  return null;
}

/**
 * Vista previa aproximada del texto antes de crear el consentimiento.
 * El backend genera el snapshot definitivo con los datos de la clínica y del
 * profesional al momento de crear el registro.
 */
export function renderConsentPreview(
  body: string,
  patientName: string,
  patientDocument: string,
  procedureType: string,
): string {
  const now = new Date();
  const date = [
    String(now.getDate()).padStart(2, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    now.getFullYear(),
  ].join('/');
  return (body || '')
    .replace(/\{notice\}/g, '[Aviso de borrador pendiente de revisión clínica y legal]')
    .replace(/\{\{paciente\}\}/g, patientName || 'paciente')
    .replace(/\{\{documento\}\}/g, patientDocument || 'documento')
    .replace(/\{\{fecha\}\}/g, date)
    .replace(/\{\{procedimiento\}\}/g, procedureType || 'procedimiento indicado')
    .replace(/\{\{tratamiento\}\}/g, procedureType || 'tratamiento indicado')
    .replace(/\{\{odontologo\}\}/g, 'profesional tratante')
    .replace(/\{\{clinica\}\}/g, 'la clínica');
}

export function escapeHtml(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
