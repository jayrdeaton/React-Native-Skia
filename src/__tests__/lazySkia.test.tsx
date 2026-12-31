import { act, render, screen } from '@testing-library/react'
import { Component, type ReactNode } from 'react'

import { lazySkia } from '../index'
import { loadSkiaWeb } from '../loadSkiaWeb'

// The loader is held open by each test, so the order can be checked: the component's module may only be
// imported once loadSkiaWeb() has resolved (on web, once CanvasKit is set), never before.
jest.mock('../loadSkiaWeb', () => ({ loadSkiaWeb: jest.fn() }))

const mockedLoadSkiaWeb = jest.mocked(loadSkiaWeb)

interface BoardProps {
  label: string
}

// Stands in for an app's Skia component (no Skia needed: what's under test is when it's imported).
function Board({ label }: BoardProps) {
  return <span data-testid='board'>{label}</span>
}

class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null }
  static getDerivedStateFromError(error: Error) {
    return { message: error.message }
  }
  render() {
    return this.state.message === null ? this.props.children : <p role='alert'>{this.state.message}</p>
  }
}

function boardModule() {
  return jest.fn(() => Promise.resolve({ default: Board }))
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

beforeEach(() => {
  jest.clearAllMocks()
  mockedLoadSkiaWeb.mockImplementation(() => Promise.resolve())
})

describe('lazySkia', () => {
  it('loads nothing when it is called, only when the host first renders', () => {
    const load = boardModule()
    lazySkia<BoardProps>(load)
    expect(mockedLoadSkiaWeb).not.toHaveBeenCalled()
    expect(load).not.toHaveBeenCalled()
  })

  it('renders nothing and imports nothing until loadSkiaWeb resolves, then the component with its props', async () => {
    const gate = deferred()
    mockedLoadSkiaWeb.mockImplementation(() => gate.promise)
    const load = boardModule()
    const BoardHost = lazySkia<BoardProps>(load)

    const { container } = render(<BoardHost label='first' />)
    await act(async () => {})

    expect(mockedLoadSkiaWeb).toHaveBeenCalledTimes(1)
    expect(load).not.toHaveBeenCalled()
    // Suspense's fallback is null: nothing is drawn while CanvasKit loads.
    expect(container.innerHTML).toBe('')

    await act(async () => {
      gate.resolve()
    })

    expect(load).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('board').textContent).toBe('first')
  })

  it('loads once per host, however many times it renders, mounts or remounts', async () => {
    const load = boardModule()
    const BoardHost = lazySkia<BoardProps>(load)

    const first = render(<BoardHost label='a' />)
    render(<BoardHost label='b' />)
    await act(async () => {})
    expect(screen.getAllByTestId('board').map((node) => node.textContent)).toEqual(['a', 'b'])

    first.rerender(<BoardHost label='c' />)
    first.unmount()
    render(<BoardHost label='d' />)
    await act(async () => {})

    expect(screen.getAllByTestId('board').map((node) => node.textContent)).toEqual(['b', 'd'])
    expect(mockedLoadSkiaWeb).toHaveBeenCalledTimes(1)
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('makes each call its own host, with its own load', async () => {
    const loadOne = boardModule()
    const loadTwo = boardModule()
    const One = lazySkia<BoardProps>(loadOne)
    const Two = lazySkia<BoardProps>(loadTwo)
    expect(One).not.toBe(Two)

    render(
      <>
        <One label='one' />
        <Two label='two' />
      </>
    )
    await act(async () => {})

    expect(loadOne).toHaveBeenCalledTimes(1)
    expect(loadTwo).toHaveBeenCalledTimes(1)
    expect(screen.getAllByTestId('board').map((node) => node.textContent)).toEqual(['one', 'two'])
  })

  it('hands a failed load to the nearest error boundary, and never imports the component', async () => {
    mockedLoadSkiaWeb.mockImplementation(() => Promise.reject(new Error('canvaskit.wasm not found')))
    const load = boardModule()
    const BoardHost = lazySkia<BoardProps>(load)
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {})

    render(
      <Boundary>
        <BoardHost label='first' />
      </Boundary>
    )
    await act(async () => {})

    expect(screen.getByRole('alert').textContent).toBe('canvaskit.wasm not found')
    expect(load).not.toHaveBeenCalled()
    logged.mockRestore()
  })
})
