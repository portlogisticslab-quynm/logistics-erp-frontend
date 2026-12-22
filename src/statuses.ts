// Status lists offered in edit forms and filters. The API stores them as text, so older free-text values stay
// visible and selectable (the current value is always added to the list).
export const SHIPMENT_STATUSES = ['BOOKED', 'DEPARTED', 'IN_TRANSIT', 'ARRIVED', 'DELIVERED', 'CANCELLED']
export const BOOKING_STATUSES = ['CONFIRMED', 'CANCELLED']
export const CONTAINER_STATUSES = ['ASSIGNED', 'GATE_IN', 'LOADED', 'DISCHARGED', 'DELIVERED', 'RETURNED']
export const BL_STATUSES = ['DRAFT', 'ISSUED', 'SURRENDERED', 'RELEASED']
export const MILESTONE_STATUSES = ['PLANNED', 'COMPLETED', 'DELAYED']
export const DOCUMENT_STATUSES = ['UPLOADED', 'GENERATED', 'VERIFIED', 'REJECTED']

/** The list with `current` added when it is not one of the standard values. */
export function withCurrent(list: string[], current: string | null | undefined): string[] {
  return current && !list.includes(current) ? [current, ...list] : list
}
