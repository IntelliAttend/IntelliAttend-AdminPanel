/**
 * Client-side photo preparation for the flower_new_one card photo.
 * Crops to 3:4, re-encodes as JPEG (<= 2 MB) and uploads through the existing
 * student photo endpoint, returning a URL for `photo_url`.
 */

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 2 * 1024 * 1024
const TARGET_WIDTH = 900
const TARGET_HEIGHT = 1200

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve(image)
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read this image.'))
    }
    image.src = url
  })
}

/** Centre-crop to 3:4 and return a JPEG blob small enough to upload. */
export async function cropStudentPhoto(file: File): Promise<Blob> {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WEBP image.')
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Photo must be 2 MB or smaller.')
  }
  const image = await loadImage(file)
  const canvas = document.createElement('canvas')
  canvas.width = TARGET_WIDTH
  canvas.height = TARGET_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Image processing is not available in this browser.')

  const sourceRatio = image.naturalWidth / image.naturalHeight
  const targetRatio = TARGET_WIDTH / TARGET_HEIGHT
  let sx = 0
  let sy = 0
  let sw = image.naturalWidth
  let sh = image.naturalHeight
  if (sourceRatio > targetRatio) {
    sw = image.naturalHeight * targetRatio
    sx = (image.naturalWidth - sw) / 2
  } else {
    sh = image.naturalWidth / targetRatio
    sy = (image.naturalHeight - sh) / 2
  }
  context.drawImage(image, sx, sy, sw, sh, 0, 0, TARGET_WIDTH, TARGET_HEIGHT)

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.88),
  )
  if (!blob) throw new Error('Could not process this image.')
  return blob
}

/** Crop and upload a photo, returning the URL to store in `photo_url`. */
export async function uploadStudentPhoto(file: File, apiClient: {
  post: (url: string, data: FormData, config?: object) => Promise<{ data: { url?: string } }>
}): Promise<string> {
  const blob = await cropStudentPhoto(file)
  const form = new FormData()
  form.append('file', blob, 'student-photo.jpg')
  const { data } = await apiClient.post('/api/v2/admin/students/photo/upload', form)
  if (!data?.url) throw new Error('Photo upload did not return a URL.')
  return data.url
}
