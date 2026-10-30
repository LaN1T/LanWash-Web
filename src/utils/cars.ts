export const carCatalog: Record<string, string[]> = {
  Lada: ['Granta', 'Vesta', 'Niva', 'Niva Travel', 'Largus', 'Priora', 'Kalina', 'XRAY'],
  Kia: ['Rio', 'Ceed', 'Sportage', 'K5', 'Sorento', 'Cerato', 'Optima', 'Seltos', 'Soul', 'Picanto'],
  Hyundai: ['Solaris', 'Creta', 'Elantra', 'Tucson', 'Santa Fe', 'Sonata', 'i30', 'i40', 'Accent', 'Getz'],
  Toyota: ['Camry', 'Corolla', 'RAV4', 'Land Cruiser', 'Land Cruiser Prado', 'Hilux', 'Highlander', 'C-HR', 'Avensis', 'Auris'],
  Renault: ['Logan', 'Duster', 'Sandero', 'Kaptur', 'Arkana', 'Megane', 'Dokker', 'Fluence'],
  Nissan: ['Qashqai', 'X-Trail', 'Almera', 'Juke', 'Terrano', 'Note', 'Murano', 'Teana', 'Patrol'],
  Volkswagen: ['Polo', 'Golf', 'Passat', 'Tiguan', 'Jetta', 'Touareg', 'Transporter'],
  'Škoda': ['Octavia', 'Rapid', 'Kodiaq', 'Fabia', 'Superb', 'Karoq', 'Yeti'],
  Mazda: ['3', '6', 'CX-5', 'CX-3', 'Demio'],
  Mitsubishi: ['Lancer', 'Outlander', 'ASX', 'Pajero', 'L200'],
  Ford: ['Focus', 'Fiesta', 'Mondeo', 'Kuga', 'EcoSport', 'Explorer'],
  Chevrolet: ['Niva', 'Cruze', 'Lacetti', 'Aveo', 'Cobalt', 'Captiva'],
  Opel: ['Astra', 'Corsa', 'Insignia', 'Mokka', 'Zafira'],
  BMW: ['3 Series', '5 Series', 'X3', 'X5', 'X1', 'X6', '1 Series', '7 Series'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'GLC', 'GLE', 'A-Class', 'S-Class', 'GLA'],
  Audi: ['A3', 'A4', 'A6', 'Q3', 'Q5', 'Q7'],
  Lexus: ['RX', 'NX', 'ES', 'LX', 'IS'],
  Volvo: ['XC60', 'XC90', 'XC40', 'S60', 'V40'],
  Suzuki: ['SX4', 'Vitara', 'Grand Vitara', 'Swift', 'Jimny'],
  Subaru: ['Forester', 'Outback', 'XV', 'Legacy', 'Impreza'],
  Haval: ['Jolion', 'F7', 'F7x', 'M6', 'Dargo'],
  Chery: ['Tiggo 4', 'Tiggo 7', 'Tiggo 8', 'Tiggo 7 Pro Max', 'Tiggo 8 Pro Max', 'Arrizo 8'],
  Geely: ['Coolray', 'Atlas', 'Monjaro', 'Emgrand', 'Tugella', 'Okavango'],
  Exeed: ['TXL', 'LX', 'RX', 'VX'],
  Omoda: ['C5', 'S5', 'S5 GT'],
  Changan: ['CS35 Plus', 'CS55 Plus', 'CS75 Plus', 'UNI-K', 'UNI-T', 'UNI-V'],
  GAC: ['GS4', 'GS8', 'M8'],
  FAW: ['Bestune T77', 'Bestune B70', 'Bestune T90'],
  JAC: ['JS3', 'JS6', 'T8'],
  Tank: ['300', '500'],
  UAZ: ['Patriot', 'Hunter', 'Профи'],
  'Москвич': ['3', '3е', '6'],
}

export const carBrands = Object.keys(carCatalog)
export const plateLetters = 'АВЕКМНОРСТУХ'
const latinToCyrillic: Record<string, string> = { A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', Y: 'У', X: 'Х' }

export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/\s/g, '').split('').map((char) => latinToCyrillic[char] ?? char).join('')
}

export function plateInput(value: string) {
  const normalized = normalizePlate(value)
  return normalized.slice(0, 6).split('').filter((char, index) => {
    const letter = [0, 4, 5].includes(index)
    return letter ? plateLetters.includes(char) : /\d/.test(char)
  }).join('')
}

export function isValidPlate(value: string) {
  return /^[АВЕКМНОРСТУХ][0-9]{3}[АВЕКМНОРСТУХ]{2}$/.test(normalizePlate(value))
}

export const validRegionCodes = new Set([
  ...Array.from({ length: 99 }, (_, index) => String(index + 1).padStart(2, '0')),
  '102', '103', '104', '107', '109', '110', '111', '113', '116', '118', '121', '123', '124', '125', '126',
  '134', '136', '138', '139', '142', '147', '150', '152', '154', '155', '156', '158', '159', '161', '163',
  '164', '167', '169', '172', '173', '174', '176', '177', '178', '180', '181', '182', '184', '185', '186',
  '188', '190', '192', '193', '194', '195', '196', '197', '198', '199', '702', '716', '725', '750', '761',
  '763', '774', '777', '784', '790', '797', '799',
])
