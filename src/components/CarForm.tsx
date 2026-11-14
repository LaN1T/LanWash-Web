import { useState } from 'react'
import Car from './icons/Car'
import ChevronDown from './icons/ChevronDown'
import Plus from './icons/Plus'
import { carBrands, carCatalog, isValidPlate, normalizePlate, validRegionCodes } from '../utils/cars'
import { Button, Field } from './ui'
import PlateInput from './PlateInput'

export default function CarForm({ loading, onAdd }: {
  loading: boolean
  onAdd: (brand: string, model: string, plate: string, region: string) => Promise<boolean>
}) {
  const [brand, setBrand] = useState('')
  const [model, setModel] = useState('')
  const [plate, setPlate] = useState('')
  const [region, setRegion] = useState('')
  const [customBrand, setCustomBrand] = useState(false)
  const [customModel, setCustomModel] = useState(false)
  const valid = brand.trim().length >= 2 && brand.trim().length <= 50 && model.trim().length >= 2 && model.trim().length <= 50 && isValidPlate(plate) && validRegionCodes.has(region)

  function chooseBrand(value: string) {
    setModel('')
    setCustomModel(false)
    if (value === '__other') {
      setCustomBrand(true)
      setBrand('')
    } else {
      setCustomBrand(false)
      setBrand(value)
    }
  }

  return (
    <form className="surface profile-form car-form" onSubmit={async (event) => { event.preventDefault(); if (valid) await onAdd(brand.trim(), model.trim(), normalizePlate(plate), region) }}>
      <div>
        <span className="field-label">Марка</span>
        {customBrand ? <Field label="" name="customBrand" value={brand} onChange={(event) => { setBrand(event.target.value); setModel('') }} aria-label="Марка автомобиля" required /> : (
          <label className="choice-field"><Car size={20} /><select value={brand} onChange={(event) => chooseBrand(event.target.value)} aria-label="Марка автомобиля" required><option value="" disabled>Выберите марку</option>{carBrands.map((item) => <option key={item} value={item}>{item}</option>)}<option value="__other">Другая марка</option></select><ChevronDown size={19} /></label>
        )}
      </div>
      <div>
        <span className="field-label">Модель</span>
        {customBrand || customModel ? <Field label="" name="customModel" value={model} onChange={(event) => setModel(event.target.value)} aria-label="Модель автомобиля" disabled={!brand} required /> : (
          <label className={`choice-field ${!brand ? 'disabled' : ''}`}><Car size={20} /><select value={model} onChange={(event) => { if (event.target.value === '__other') { setCustomModel(true); setModel('') } else setModel(event.target.value) }} aria-label="Модель автомобиля" disabled={!brand} required><option value="" disabled>{brand ? 'Выберите модель' : 'Сначала выберите марку'}</option>{(carCatalog[brand] ?? []).map((item) => <option key={item} value={item}>{item}</option>)}<option value="__other">Другая модель</option></select><ChevronDown size={19} /></label>
        )}
      </div>
      <div><span className="field-label">Госномер</span><PlateInput plate={plate} region={region} onPlate={setPlate} onRegion={setRegion} /><p className="plate-help">Русские буквы А, В, Е, К, М, Н, О, Р, С, Т, У, Х и существующий код региона.</p></div>
      <Button type="submit" loading={loading} disabled={!valid}><Plus size={19} />Сохранить автомобиль</Button>
    </form>
  )
}
