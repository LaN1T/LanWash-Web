import * as icons from 'lucide-react'

type IconProps = {
  size?: number
  className?: string
  fill?: string
  'aria-label'?: string
}

function icon(Component: icons.LucideIcon) {
  return function Icon({ size = 24, className = '', fill = 'none', 'aria-label': ariaLabel }: IconProps) {
    return <Component size={size} className={className} fill={fill} strokeWidth={1.9} aria-label={ariaLabel} aria-hidden={ariaLabel ? undefined : true} />
  }
}

export const CalendarDays = icon(icons.CalendarDays)
export const MapPin = icon(icons.MapPin)
export const CreditCard = icon(icons.CreditCard)
export const Gift = icon(icons.Gift)
export const Hourglass = icon(icons.Hourglass)
export const Lock = icon(icons.Lock)
export const Map = icon(icons.Map)
export const Plus = icon(icons.Plus)
export const QrCode = icon(icons.QrCode)
export const Receipt = icon(icons.Receipt)
export const Send = icon(icons.Send)
export const Sparkles = icon(icons.Sparkles)
export const X = icon(icons.X)
export const ArrowLeft = icon(icons.ArrowLeft)
export const Clock = icon(icons.Clock)
export const Droplets = icon(icons.Droplets)
export const Heart = icon(icons.Heart)
export const Navigation = icon(icons.Navigation)
export const PlusCircle = icon(icons.PlusCircle)
export const Share2 = icon(icons.Share2)
export const Star = icon(icons.Star)
export const Eye = icon(icons.Eye)
export const EyeOff = icon(icons.EyeOff)
export const Phone = icon(icons.Phone)
export const UserRound = icon(icons.UserRound)
export const List = icon(icons.List)
export const Search = icon(icons.Search)
export const Car = icon(icons.Car)
export const Check = icon(icons.Check)
export const LogOut = icon(icons.LogOut)
export const Moon = icon(icons.Moon)
export const Pencil = icon(icons.Pencil)
export const Sun = icon(icons.Sun)
export const Trash2 = icon(icons.Trash2)
export const CheckCircle = icon(icons.CheckCircle)
export const LoaderCircle = icon(icons.LoaderCircle)
export const Crosshair = icon(icons.Crosshair)
export const Download = icon(icons.Download)
export const Wallet = icon(icons.Wallet)
export const ChevronDown = icon(icons.ChevronDown)
