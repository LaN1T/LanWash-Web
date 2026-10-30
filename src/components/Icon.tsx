import type { CSSProperties } from 'react'

type IconProps = {
  size?: number
  className?: string
  fill?: string
  'aria-label'?: string
}

function material(name: string) {
  return function Icon({ size = 24, className = '', fill, 'aria-label': ariaLabel }: IconProps) {
    const style: CSSProperties = {
      width: size,
      height: size,
      fontSize: size,
      fontVariationSettings: fill === 'currentColor' ? "'FILL' 1" : "'FILL' 0",
    }
    return <span className={`material-symbols-rounded ${className}`} style={style} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true}>{name}</span>
  }
}

export const CalendarDays = material('calendar_month')
export const MapPin = material('location_on')
export const CreditCard = material('credit_card')
export const Gift = material('redeem')
export const Hourglass = material('hourglass_bottom')
export const Lock = material('lock')
export const Map = material('map')
export const Plus = material('add')
export const QrCode = material('qr_code')
export const Receipt = material('receipt_long')
export const Send = material('send')
export const Sparkles = material('auto_awesome')
export const X = material('close')
export const ArrowLeft = material('arrow_back')
export const Clock = material('schedule')
export const Droplets = material('water_drop')
export const Heart = material('favorite')
export const Navigation = material('navigation')
export const PlusCircle = material('add_circle_outline')
export const Share2 = material('share')
export const Star = material('star')
export const Eye = material('visibility')
export const EyeOff = material('visibility_off')
export const Phone = material('phone')
export const UserRound = material('person')
export const List = material('list')
export const Search = material('search')
export const Car = material('directions_car')
export const Check = material('check')
export const LogOut = material('logout')
export const Moon = material('dark_mode')
export const Pencil = material('edit')
export const Sun = material('light_mode')
export const Trash2 = material('delete_outline')
export const CheckCircle = material('check_circle')
export const LoaderCircle = material('progress_activity')
export const Crosshair = material('my_location')
export const Download = material('download')
export const Wallet = material('account_balance_wallet')
export const ChevronDown = material('expand_more')
