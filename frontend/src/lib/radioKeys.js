const STEPS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/**
 * Arrow keys in a group of `role="radio"` buttons: moves to the next one and
 * selects it, as native radios do. Use as `onKeyDown` of the radiogroup, with
 * `tabIndex={selected ? 0 : -1}` on the buttons so Tab stops once in the group.
 */
export function handleRadioKeys(event) {
  const step = STEPS[event.key]
  if (!step) return
  const radios = [...event.currentTarget.querySelectorAll('[role="radio"]')]
  const index = radios.indexOf(event.target.closest('[role="radio"]'))
  if (index < 0) return
  event.preventDefault()
  const next = radios[(index + step + radios.length) % radios.length]
  next.focus()
  next.click()
}
