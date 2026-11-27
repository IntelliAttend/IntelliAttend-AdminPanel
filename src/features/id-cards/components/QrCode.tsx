import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Box, CircularProgress } from '@mui/material'

interface Props {
  value: string
  size?: number | string
}

/** Renders a real, scannable QR containing only the non-sensitive verification ref. */
export default function QrCode({ value, size = '18cqw' }: Props) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    let alive = true
    QRCode.toDataURL(value, {
      margin: 1,
      width: 220,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url: string) => {
        if (alive) setSrc(url)
      })
      .catch(() => {
        if (alive) setSrc('')
      })
    return () => {
      alive = false
    }
  }, [value])

  const dimension = typeof size === 'number' ? `${size}px` : size

  return (
    <Box
      sx={{
        width: dimension,
        height: dimension,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: '#fff',
        borderRadius: '1.5cqw',
        p: '1cqw',
      }}
    >
      {src ? (
        <img
          src={src}
          alt="Card verification QR"
          style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: 'center' }}
        />
      ) : (
        <CircularProgress size={16} />
      )}
    </Box>
  )
}
