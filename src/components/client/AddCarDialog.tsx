import { api } from '../../api/client'
import { useAction } from '../../hooks/useAction'
import { Dialog, useToast } from '../ui'
import CarForm from '../CarForm'

/** Добавление машины в гараж. `onAdded` получает id новой машины, чтобы запись могла сразу её выбрать. */
export default function AddCarDialog({ onClose, onAdded }: { onClose: () => void; onAdded?: (carId: string | null) => void }) {
  const { run, loading, error } = useAction()
  const toast = useToast()

  async function add(brand: string, model: string, plate: string, region: string) {
    const result: { car?: unknown } = {}
    if (await run(async () => { result.car = await api.addCar(brand, model, plate, region) })) {
      toast('Машина добавлена')
      const car = result.car
      onAdded?.(car && typeof car === 'object' && 'id' in car && typeof car.id === 'string' ? car.id : null)
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Добавить машину" description="Основная машина выбирается при записи." onClose={onClose} locked={loading}>
      <CarForm loading={loading} error={error} onAdd={add} />
    </Dialog>
  )
}
