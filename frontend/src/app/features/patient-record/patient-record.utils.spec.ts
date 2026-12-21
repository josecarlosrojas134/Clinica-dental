import {
  escapeHtml,
  fileExtension,
  formatFileSize,
  renderConsentPreview,
  validateScanFile,
  validateSignatureFile,
} from './patient-record.utils';

describe('patient-record.utils', () => {
  it('extracts the lowercase file extension', () => {
    expect(fileExtension('Escaneo.PDF')).toBe('pdf');
    expect(fileExtension('foto.jpeg')).toBe('jpeg');
    expect(fileExtension('sin-extension')).toBe('');
    expect(fileExtension('')).toBe('');
  });

  it('formats file sizes in B, KB and MB', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });

  it('validates scanned documents by extension and size', () => {
    const pdf = new File(['%PDF-1.4'], 'consentimiento.pdf', { type: 'application/pdf' });
    const png = new File(['png'], 'scan.png', { type: 'image/png' });
    const exe = new File(['x'], 'virus.exe');
    const big = new File([new Uint8Array(2 * 1024 * 1024)], 'grande.pdf');

    expect(validateScanFile(null)).toContain('Selecciona');
    expect(validateScanFile(pdf)).toBeNull();
    expect(validateScanFile(png)).toBeNull();
    expect(validateScanFile(exe)).toContain('Formato no permitido');
    expect(validateScanFile(big, 1)).toContain('1 MB');
  });

  it('validates signature images by extension and size', () => {
    const png = new File(['png'], 'firma.png', { type: 'image/png' });
    const pdf = new File(['pdf'], 'firma.pdf', { type: 'application/pdf' });
    const big = new File([new Uint8Array(2 * 1024 * 1024)], 'firma.webp');

    expect(validateSignatureFile(png)).toBeNull();
    expect(validateSignatureFile(pdf)).toContain('Formato de firma no permitido');
    expect(validateSignatureFile(big, 1)).toContain('1 MB');
  });

  it('renders the draft consent preview replacing template tokens', () => {
    const body =
      '{notice}\nPaciente {{paciente}} documento {{documento}} fecha {{fecha}} para {{procedimiento}} con {{odontologo}} en {{clinica}}.';
    const rendered = renderConsentPreview(body, 'Valentina Silva', 'C.I. 8541236-CB', 'Endodoncia');

    expect(rendered).toContain('Aviso de borrador pendiente de revisión clínica y legal');
    expect(rendered).toContain('Valentina Silva');
    expect(rendered).toContain('C.I. 8541236-CB');
    expect(rendered).toContain('Endodoncia');
    expect(rendered).toContain('profesional tratante');
    expect(rendered).toContain('la clínica');
    expect(rendered).not.toContain('{{');
    expect(rendered).not.toContain('{notice}');
  });

  it('escapes HTML special characters', () => {
    expect(escapeHtml('<script>alert("x")</script>&\'')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;',
    );
  });
});
