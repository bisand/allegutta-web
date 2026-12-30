/** Text colour for a gain or loss; always shown next to a signed number, never alone */
export function changeClass(value: number | null | undefined): string {
  if (!value) return 'text-gray-600 dark:text-gray-400'
  return value > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
}
