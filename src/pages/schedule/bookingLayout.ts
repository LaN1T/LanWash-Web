export function bookingLayout(visibleMinutes: number) {
  return { compact: visibleMinutes <= 45, showCar: visibleMinutes >= 90 }
}
