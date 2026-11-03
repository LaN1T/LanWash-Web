const sources = import.meta.glob('/src/assets/material/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

type IconProps = {
  size?: number
  className?: string
  fill?: string
  'aria-label'?: string
}

function svgContent(name: string) {
  const source = sources[`/src/assets/material/${name}.svg`]
  if (!source) throw new Error(`Unknown Material icon: ${name}`)
  const start = source.indexOf('>', source.indexOf('<svg')) + 1
  return {
    content: source.slice(start, source.lastIndexOf('</svg>')),
    viewBox: source.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 24 24',
  }
}

function icon(name: string, filledName?: string) {
  const { content, viewBox } = svgContent(name)
  const filledContent = filledName ? svgContent(filledName).content : ''
  return function Icon({ size = 24, className = '', fill = 'none', 'aria-label': ariaLabel }: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox={viewBox}
        fill="currentColor"
        className={className}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: fill !== 'none' && filledContent ? filledContent : content }}
      />
    )
  }
}

export const CalendarDays = icon('calendar_month_fill1')
export const MapPin = icon('location_on_fill1')
export const CreditCard = icon('credit_card_fill1')
export const Gift = icon('redeem_fill1')
export const Hourglass = icon('hourglass_bottom_fill1')
export const Lock = icon('lock_fill1')
export const Map = icon('map_fill1')
export const Plus = icon('add_fill1')
export const QrCode = icon('qr_code_2_fill1')
export const Receipt = icon('receipt_long_fill1')
export const Send = icon('send_fill1')
export const Sparkles = icon('auto_awesome_fill1')
export const X = icon('close_fill1')
export const ArrowLeft = icon('arrow_back_fill1')
export const Clock = icon('schedule_fill1')
export const Droplets = icon('water_drop_fill1')
export const Heart = icon('favorite', 'favorite_fill1')
export const Navigation = icon('directions_fill1')
export const PlusCircle = icon('add_circle')
export const Share2 = icon('share_fill1')
export const Star = icon('star', 'star_fill1')
export const Eye = icon('visibility_fill1')
export const EyeOff = icon('visibility_off_fill1')
export const Phone = icon('call_fill1')
export const UserRound = icon('person_fill1')
export const List = icon('list_fill1')
export const Search = icon('search_fill1')
export const Car = icon('directions_car_fill1')
export const Check = icon('check_fill1')
export const LogOut = icon('logout_fill1')
export const Moon = icon('dark_mode_fill1')
export const Pencil = icon('edit_fill1')
export const Sun = icon('light_mode_fill1')
export const Trash2 = icon('delete')
export const CheckCircle = icon('check_circle_fill1')
export const LoaderCircle = icon('progress_activity_fill1')
export const Crosshair = icon('my_location_fill1')
export const Download = icon('download_fill1')
export const Wallet = icon('account_balance_wallet_fill1')
export const ChevronDown = icon('expand_more_fill1')
export const Payments = icon('payments_fill1')
export const CardMembership = icon('card_membership_fill1')
export const AddCard = icon('add_card_fill1')
export const AddAPhoto = icon('add_a_photo_fill1')
export const LocalCarWash = icon('local_car_wash_fill1')
export const RadioButtonUnchecked = icon('radio_button_unchecked')
export const SearchOff = icon('search_off_fill1')
