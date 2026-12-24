const DAY_AND_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatMoment(moment: string): string {
  return DAY_AND_TIME.format(new Date(moment))
}
