export const brandingDesigns = [
  { id: 'blue', name: 'Синий', description: 'Яркий фирменный' },
  { id: 'light', name: 'Светлый', description: 'Меньше краски при печати' },
  { id: 'dark', name: 'Тёмный', description: 'Контрастный акцент' },
] as const

export const brandingFormats = [
  { id: 'a4-landscape', shortName: 'A4', name: 'A4 · альбомный', width: 297, height: 210 },
  { id: 'a5-portrait', shortName: 'A5', name: 'A5 · книжный', width: 148, height: 210 },
] as const

export type BrandingDesign = (typeof brandingDesigns)[number]['id']
export type BrandingFormat = (typeof brandingFormats)[number]['id']

export function brandingTemplate(design: BrandingDesign, format: BrandingFormat) {
  const paper = brandingFormats.find((item) => item.id === format)!
  const id = `lanwash-${design}-${format}`
  return {
    id,
    pdf: `/branding/${id}.pdf`,
    preview: `/branding/${id}.png`,
    downloadName: `LanWash-${design}-${paper.shortName}.pdf`,
    paper,
  }
}
