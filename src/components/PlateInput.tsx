import { isValidPlate, plateInput, validRegionCodes } from '../utils/cars'

export default function PlateInput({ plate, region, onPlate, onRegion }: {
  plate: string
  region: string
  onPlate: (value: string) => void
  onRegion: (value: string) => void
}) {
  const valid = isValidPlate(plate) && validRegionCodes.has(region)
  return (
    <div className="plate-input-wrap">
      <div className={`plate-input ${valid ? 'valid' : ''}`}>
        <input value={plate} onChange={(event) => onPlate(plateInput(event.target.value))}
          placeholder="А000АА" aria-label="Госномер" autoComplete="off" spellCheck={false} />
        <span className="plate-divider" />
        <span className="plate-region">
          <input value={region} onChange={(event) => onRegion(event.target.value.replace(/\D/g, '').slice(0, 3))}
            placeholder="00" aria-label="Регион" inputMode="numeric" autoComplete="off" />
          <span className="plate-country"><small>RUS</small><i><b /><b /><b /></i></span>
        </span>
      </div>
      {(plate || region) && <p className={valid ? 'plate-valid' : 'plate-invalid'}>{valid ? 'Номер выглядит правильно' : 'Формат: А000АА и существующий код региона'}</p>}
    </div>
  )
}
