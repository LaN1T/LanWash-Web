import { useRef } from 'react'
import { isValidPlate, plateInput, validRegionCodes } from '../utils/cars'

/** Госномер в виде номерного знака: буквы и цифры на своих местах, латиница заменяется кириллицей. */
export default function PlateInput({ plate, region, onPlate, onRegion, disabled = false }: {
  plate: string
  region: string
  onPlate: (value: string) => void
  onRegion: (value: string) => void
  disabled?: boolean
}) {
  const regionInput = useRef<HTMLInputElement>(null)
  const regionValid = validRegionCodes.has(region)
  const valid = isValidPlate(plate) && regionValid
  return (
    <div className="plate-input-wrap">
      <div className={`plate-input ${valid ? 'valid' : ''}`}>
        <input value={plate} disabled={disabled} placeholder="А000АА" aria-label="Госномер" autoComplete="off" spellCheck={false}
          onChange={(event) => {
            const next = plateInput(event.target.value)
            onPlate(next)
            // Номер набран целиком — дальше регион, как на клавиатуре номера в Android.
            if (next.length === 6 && plate.length < 6) regionInput.current?.focus()
          }} />
        <span className="plate-divider" />
        <span className="plate-region">
          <input ref={regionInput} value={region} disabled={disabled} placeholder="00" aria-label="Регион" inputMode="numeric" autoComplete="off"
            className={region && !regionValid && region.length >= 2 ? 'invalid' : ''}
            onChange={(event) => onRegion(event.target.value.replace(/\D/g, '').slice(0, 3))} />
          <span className="plate-country"><small>RUS</small><i><b /><b /><b /></i></span>
        </span>
      </div>
      {(plate || region) && <p className={valid ? 'plate-valid' : 'plate-invalid'}>{valid ? 'Формат верный' : 'Номер: А 000 АА, регион: действующий код РФ'}</p>}
    </div>
  )
}
