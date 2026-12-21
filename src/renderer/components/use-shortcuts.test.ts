import { describe, expect, it, vi } from 'vitest'
import { comboOf, runShortcut } from './use-shortcuts'

function press(key: string, over: Partial<Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'repeat' | 'isComposing'>> & { altGraph?: boolean } = {}) {
  const { altGraph = false, ...rest } = over
  const event = {
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    ...rest,
    getModifierState: (name: string) => name === 'AltGraph' && altGraph,
    preventDefault: vi.fn()
  }
  return event as unknown as KeyboardEvent & { preventDefault: ReturnType<typeof vi.fn> }
}

describe('atajos de teclado (CA5, P21, deuda 002/R31)', () => {
  it('escribe la combinación como en los <kbd>', () => {
    expect(comboOf(press('q', { ctrlKey: true }))).toBe('Ctrl+Q')
    expect(comboOf(press('u', { altKey: true }))).toBe('Alt+U')
    expect(comboOf(press('F2'))).toBe('F2')
    expect(comboOf(press('Escape'))).toBe('Escape')
  })

  it('distingue Ctrl+Shift+G de Ctrl+G', () => {
    expect(comboOf(press('G', { ctrlKey: true, shiftKey: true }))).toBe('Ctrl+Shift+G')
    const save = vi.fn()
    const saveAndNew = vi.fn()
    const shortcuts = { 'Ctrl+G': save, 'Ctrl+Shift+G': saveAndNew }
    runShortcut(press('G', { ctrlKey: true, shiftKey: true }), shortcuts)
    expect([save.mock.calls.length, saveAndNew.mock.calls.length]).toEqual([0, 1])
    runShortcut(press('g', { ctrlKey: true }), shortcuts)
    expect([save.mock.calls.length, saveAndNew.mock.calls.length]).toEqual([1, 1])
  })

  it('Bloq Mayús no cambia el atajo, y una letra sola con Shift no es un atajo distinto', () => {
    expect(comboOf(press('Q', { ctrlKey: true }))).toBe('Ctrl+Q')
    expect(comboOf(press('?', { shiftKey: true }))).toBe('?')
  })

  it('mantener la tecla actúa una sola vez, sin dejar pasar la acción del navegador', () => {
    const save = vi.fn()
    const repeated = press('g', { ctrlKey: true, repeat: true })
    runShortcut(repeated, { 'Ctrl+G': save })
    expect(save).not.toHaveBeenCalled()
    expect(repeated.preventDefault).toHaveBeenCalled()
  })

  it('mientras se compone un acento o con AltGr no hay atajo', () => {
    const action = vi.fn()
    const all = { 'Ctrl+Q': action, 'Alt+Q': action, 'Ctrl+Alt+Q': action, Enter: action, 'Ctrl+Alt+@': action }
    for (const event of [press('Enter', { isComposing: true }), press('@', { ctrlKey: true, altKey: true, altGraph: true }), press('q', { ctrlKey: true, altKey: true, altGraph: true })]) {
      runShortcut(event, all)
      expect(event.preventDefault).not.toHaveBeenCalled()
    }
    expect(action).not.toHaveBeenCalled()
  })

  it('lo que no es un atajo sigue su curso', () => {
    const event = press('a')
    runShortcut(event, { 'Ctrl+G': vi.fn(), 'Alt+E': undefined })
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
