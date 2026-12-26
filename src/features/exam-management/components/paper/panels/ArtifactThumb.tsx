/** Small signed-URL preview of an uploaded picture option. */
import { Box } from '@mui/material'
import { useArtifactUrl } from '../../../hooks/useArtifactUrl'

export default function ArtifactThumb({
  artifactId,
  alt,
  size = 40,
}: {
  artifactId?: string | null
  alt?: string
  size?: number
}) {
  const query = useArtifactUrl(artifactId)
  if (!artifactId || !query.data) {
    return (
      <Box
        sx={{
          width: size,
          height: size,
          border: '1px dashed',
          borderColor: 'divider',
          borderRadius: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'text.disabled',
          fontSize: '0.6em',
        }}
      >
        IMG
      </Box>
    )
  }
  return (
    <Box
      component="img"
      src={query.data}
      alt={alt ?? ''}
      sx={{ width: size, height: size, objectFit: 'contain', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}
    />
  )
}