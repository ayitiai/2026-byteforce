import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { CountrySelector } from '../components/resources/ResourceFilters.jsx'

it('is one Tab stop, and the arrow keys choose a country, in a loop', async () => {
  const user = userEvent.setup()
  const onChange = vi.fn()
  render(<CountrySelector value="" counts={{}} onChange={onChange} />)
  const radios = screen.getAllByRole('radio')
  await user.tab()
  expect(radios[0]).toHaveFocus()
  await user.keyboard('{ArrowRight}')
  expect(radios[1]).toHaveFocus()
  expect(onChange).toHaveBeenLastCalledWith('HT')
  await user.keyboard('{ArrowLeft}{ArrowLeft}')
  expect(radios.at(-1)).toHaveFocus()
  await user.tab()
  expect(document.body).toHaveFocus()
})
