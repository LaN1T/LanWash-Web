import { useState } from 'react'
import Car from './icons/Car'
import Plus from './icons/Plus'
import Select from './Select'
import { carBrands, carCatalog, isValidPlate, normalizePlate, validRegionCodes } from '../utils/cars'
import { hasControl, textLength } from '../domain/validation'
import { Button, ErrorMessage, Field } from './ui'
import PlateInput from './PlateInput'
import { MissingHint } from './client/parts'

const OTHER = '__other'

// Как на сервере: марка и модель от 2 до 50 символов без управляющих.
const validName = (value: string) => textLength(value.trim()) >= 2 && textLength(value.trim()) <= 50 && !hasControl(value)

/** Новая машина: марка и модель из каталога или своя, госномер и регион. */
export default function CarForm({ loading, error, onAdd }: {
  loading: boolean
  error?: string
  onAdd: (brand: string, model: string, plate: string, region: string) => void
}) {
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [region, setRegion] = useState('')
  const [customBrand, setCustomBrand] = useState(false)
  const [customModel, setCustomModel] = useState(false)
  const missing = [
    !validName(brand) && 'марка',
    !validName(model) && 'модель',
    !(isValidPlate(plate) && validRegionCodes.has(region)) && 'госномер',
  ].filter((item): item is string => Boolean(item))

  function chooseBrand(value: string) {
    setModel('')
    setCustomModel(false)
    if (value === OTHER) {
      setCustomBrand(true)
      setBrand('')
    } else setBrand(value)
  }

  function chooseModel(value: string) {
    if (value === OTHER) {
      setCustomModel(true)
      setModel('')
    } else setModel(value)
  }

  return (
    <form className="car-form" onSubmit={(event) => {
      event.preventDefault()
      if (missing.length === 0 && !loading) onAdd(brand.trim(), model.trim(), normalizePlate(plate), region)
    }}>
      {customBrand ? (
        <div className="car-form-custom">
          <Field label="Марка" name="brand" value={brand} maxLength={50} disabled={loading} autoComplete="off" required
            onChange={(event) => { setBrand(event.target.value); setModel('') }} />
          <button type="button" className="text-action" disabled={loading} onClick={() => { setCustomBrand(false); setBrand(''); setModel('') }}>Выбрать из списка</button>
        </div>
      ) : (
        <label className="choice-label">
          <span className="field-label">Марка</span>
          <Select aria-label="Марка" className="choice-field" leading={<Car size={20} />} value={brand} disabled={loading} onChange={chooseBrand} required options={[{ value: '', label: 'Выберите марку', disabled: true }, ...carBrands.map((item) => ({ value: item, label: item })), { value: OTHER, label: 'Другая марка' }]} />
        </label>
      )}
      {customBrand || customModel ? (
        <div className="car-form-custom">
          <Field label="Модель" name="model" value={model} maxLength={50} disabled={loading || !brand.trim()} autoComplete="off" required
            onChange={(event) => setModel(event.target.value)} />
          {customModel && !customBrand && <button type="button" className="text-action" disabled={loading} onClick={() => { setCustomModel(false); setModel('') }}>Выбрать из списка</button>}
        </div>
      ) : (
        <label className="choice-label">
          <span className="field-label">Модель</span>
          <Select aria-label="Модель" className={`choice-field ${!brand ? 'disabled' : ''}`} leading={<Car size={20} />} value={model} disabled={loading || !brand} onChange={chooseModel} required options={[{ value: '', label: brand ? 'Выберите модель' : 'Сначала выберите марку', disabled: true }, ...(carCatalog[brand] ?? []).map((item) => ({ value: item, label: item })), { value: OTHER, label: 'Другая модель' }]} />
        </label>
      )}
      <div className="choice-label">
        <span className="field-label">Госномер</span>
        <PlateInput plate={plate} region={region} onPlate={setPlate} onRegion={setRegion} disabled={loading} />
        <p className="plate-help">Русские буквы А, В, Е, К, М, Н, О, Р, С, Т, У, Х и существующий код региона.</p>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <Button type="submit" loading={loading} disabled={missing.length > 0}><Plus size={19} />Сохранить машину</Button>
      <MissingHint missing={missing} />
    </form>
  )
}
