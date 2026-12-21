import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {BASE} from '../api'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import Job360 from '../pages/job360/Job360'
import {checkUpload} from '../uploads'
import {admin, job360, jsonResponse, masterItems} from './fixtures'

function renderDocuments() {
  return render(
    <SessionContext.Provider value={{user: admin, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('Job documents', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let linkUrl = '/api/v1/files/signed-token'
  let clicked: string[]

  beforeEach(() => {
    refreshMasterData()
    clicked = []
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(job360)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/documents/1/download-link')) return jsonResponse({url: linkUrl, expires_in: 300, file_name: 'booking.pdf'})
      if (url.endsWith('/documents/upload') && init?.method === 'POST') return jsonResponse({id: 2, file_name: 'x.pdf', status: 'UPLOADED'}, 201)
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this.href) })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    localStorage.clear()
    linkUrl = '/api/v1/files/signed-token'
  })

  async function openTab() {
    const user = userEvent.setup({applyAccept: false})
    renderDocuments()
    await screen.findByText('HAN-SEA-EXP-2026-000001')
    await user.click(screen.getByRole('button', {name: 'Documents'}))
    return user
  }

  it('downloads through a short-lived link on the API address', async () => {
    const user = await openTab()
    await user.click(screen.getByRole('button', {name: 'Download'}))
    await waitFor(() => expect(clicked).toEqual([`${new URL(BASE).origin}/api/v1/files/signed-token`]))
  })

  it('follows a direct R2 link as it is', async () => {
    linkUrl = 'https://acc.r2.cloudflarestorage.com/bucket/c1/job_1/x_booking.pdf?X-Amz-Signature=abc'
    const user = await openTab()
    await user.click(screen.getByRole('button', {name: 'Download'}))
    await waitFor(() => expect(clicked).toEqual([linkUrl]))
  })

  it('refuses a file type before uploading it', async () => {
    const user = await openTab()
    expect(screen.getByLabelText('File').getAttribute('accept')).toContain('.pdf')
    // jsdom does not see files set by user-event when it validates `required`, so submit the form directly.
    const submit = () => fireEvent.submit(screen.getByLabelText('File').closest('form')!)
    await user.upload(screen.getByLabelText('File'), new File(['MZ'], 'tool.exe', {type: 'application/octet-stream'}))
    submit()
    await screen.findByText(/This file type is not accepted/)
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/documents/upload'))).toBe(false)

    await user.upload(screen.getByLabelText('File'), new File(['%PDF-1.4'], 'bl.pdf', {type: 'application/pdf'}))
    submit()
    await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/documents/upload'))).toBe(true))
    const [, init] = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/documents/upload'))!
    expect(((init as RequestInit).body as FormData).get('file')).toHaveProperty('name', 'bl.pdf')
  })

  it('checks size and type rules', () => {
    expect(checkUpload(new File(['x'], 'a.PDF'))).toBeNull()
    expect(checkUpload(new File([''], 'a.pdf'))).toBe('The file is empty.')
    const big = new File(['x'], 'big.pdf')
    Object.defineProperty(big, 'size', {value: 21 * 1024 * 1024})
    expect(checkUpload(big)).toBe('The file is larger than 20 MB.')
    expect(checkUpload(new File(['x'], 'noext'))).toMatch(/not accepted/)
  })
})
