import { useRef, useState } from 'react'
import { api } from '../lib/api'
import ErrorText from './ErrorText'


export default function UploadBook({ onUploaded }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const MAX_FILE_SIZE = 30 * 1024 * 1024

  const onSubmit = async (e) => {
    e.preventDefault()
    const file = inputRef.current.files[0]
    if (!file) {
      setError('Choose a PDF first.')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('PDF must be 30 MB or smaller.')
      return
    }

    // Files travel as multipart form data, not JSON.
    const form = new FormData()
    form.append('file', file)

    setBusy(true)
    setError('')
    try {
      await api.post('/books', form)
      inputRef.current.value = ''
      onUploaded()
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="upload" onSubmit={onSubmit}>
      <input ref={inputRef} type="file" accept="application/pdf" />
      <button disabled={busy}>{busy ? 'Reading your book…' : 'Upload PDF'}</button>
      <ErrorText message={error} />
    </form>
  )
}