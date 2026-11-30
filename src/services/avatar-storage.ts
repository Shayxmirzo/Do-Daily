import * as ImagePicker from 'expo-image-picker'
import { Directory, File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'
import { supabase } from '../api/supabase'

const AVATARS_DIR_NAME = 'avatars'
const AVATAR_BUCKET = 'avatars'

export type PickedAvatarResult =
  | { canceled: true }
  | { canceled: false; asset: ImagePicker.ImagePickerAsset }

function getAvatarScope(userId?: string | null): string {
  return userId ? userId.replace(/[^a-zA-Z0-9_-]/g, '') : 'guest'
}

function getFileExtension(mimeType?: string | null, uri?: string | null): {
  ext: 'jpg' | 'png' | 'webp'
  contentType: string
} {
  const normalizedMime = mimeType?.toLowerCase() ?? ''
  const normalizedUri = uri?.toLowerCase() ?? ''

  if (normalizedMime.includes('png') || normalizedUri.endsWith('.png')) {
    return { ext: 'png', contentType: 'image/png' }
  }
  if (normalizedMime.includes('webp') || normalizedUri.endsWith('.webp')) {
    return { ext: 'webp', contentType: 'image/webp' }
  }
  return { ext: 'jpg', contentType: 'image/jpeg' }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = globalThis.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

function getAvatarsDirectory(): Directory {
  const dir = new Directory(Paths.document, AVATARS_DIR_NAME)
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true })
  }
  return dir
}

function cleanupLocalScopeAvatars(scope: string): void {
  if (Platform.OS === 'web') {
    return
  }

  try {
    const dir = new Directory(Paths.document, AVATARS_DIR_NAME)
    if (!dir.exists) {
      return
    }
    const prefix = `avatar-${scope}-`
    for (const entry of dir.list()) {
      if (entry instanceof File && entry.name.startsWith(prefix)) {
        entry.delete()
      }
    }
  } catch (error) {
    console.warn(
      '[AvatarStorage] Could not clean up previous local avatars:',
      error instanceof Error ? error.message : error,
    )
  }
}

export async function pickAvatarFromGallery(): Promise<PickedAvatarResult> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      throw new Error(
        'Доступ к галерее отклонён. Разрешите доступ к фото в настройках устройства.',
      )
    }
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
    base64: true,
  })

  if (result.canceled || !result.assets?.length) {
    return { canceled: true }
  }

  return { canceled: false, asset: result.assets[0] }
}

export async function saveAvatarLocally(
  asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'mimeType' | 'base64'>,
  userId?: string | null,
): Promise<string> {
  const { ext, contentType } = getFileExtension(asset.mimeType, asset.uri)

  if (Platform.OS === 'web') {
    return asset.base64
      ? `data:${contentType};base64,${asset.base64}`
      : asset.uri
  }

  const scope = getAvatarScope(userId)
  const dir = getAvatarsDirectory()
  cleanupLocalScopeAvatars(scope)

  const destFile = new File(dir, `avatar-${scope}-${Date.now()}.${ext}`)

  if (asset.base64) {
    destFile.create({ overwrite: true })
    await destFile.write(base64ToUint8Array(asset.base64))
    return destFile.uri
  }

  const sourceFile = new File(asset.uri)
  await sourceFile.copy(destFile)
  return destFile.uri
}

export function isLocalAvatarPresent(uri?: string | null): boolean {
  if (!uri) {
    return false
  }
  if (
    Platform.OS === 'web' ||
    uri.startsWith('data:') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://')
  ) {
    return true
  }
  try {
    return new File(uri).exists
  } catch {
    return false
  }
}

export function deleteLocalAvatar(userId?: string | null): void {
  cleanupLocalScopeAvatars(getAvatarScope(userId))
}

export async function cacheRemoteAvatarLocally(
  remoteUrl: string,
  userId?: string | null,
): Promise<string | null> {
  if (!remoteUrl || Platform.OS === 'web') {
    return remoteUrl || null
  }

  try {
    const scope = getAvatarScope(userId)
    const dir = getAvatarsDirectory()
    cleanupLocalScopeAvatars(scope)

    const { ext } = getFileExtension(null, remoteUrl.split('?')[0])
    const destFile = new File(dir, `avatar-${scope}-${Date.now()}.${ext}`)
    const downloaded = await File.downloadFileAsync(remoteUrl, destFile, {
      idempotent: true,
    })
    return downloaded.uri
  } catch (error) {
    console.warn(
      '[AvatarStorage] Could not cache remote avatar locally:',
      error instanceof Error ? error.message : error,
    )
    return null
  }
}

export async function uploadAvatarToCloud({
  userId,
  localUri,
  mimeType,
  base64,
}: {
  userId: string
  localUri: string
  mimeType?: string | null
  base64?: string | null
}): Promise<string | null> {
  try {
    const { ext, contentType } = getFileExtension(mimeType, localUri)
    const fileName = `avatar-${Date.now()}.${ext}`
    const objectPath = `${userId}/${fileName}`

    let payload: Uint8Array | ArrayBuffer
    if (base64) {
      payload = base64ToUint8Array(base64)
    } else if (Platform.OS !== 'web' && localUri.startsWith('file://')) {
      payload = await new File(localUri).bytes()
    } else {
      const response = await fetch(localUri)
      payload = await response.arrayBuffer()
    }

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(objectPath, payload, {
        contentType,
        upsert: true,
      })

    if (uploadError) {
      console.warn('[AvatarStorage] Cloud upload failed:', uploadError.message)
      return null
    }

    // Best-effort cleanup of older avatar files for this user
    try {
      const { data: existingFiles } = await supabase.storage
        .from(AVATAR_BUCKET)
        .list(userId)
      const stalePaths = (existingFiles ?? [])
        .filter((item) => item.name !== fileName)
        .map((item) => `${userId}/${item.name}`)
      if (stalePaths.length > 0) {
        await supabase.storage.from(AVATAR_BUCKET).remove(stalePaths)
      }
    } catch {
      // ignore non-critical cleanup errors
    }

    const { data } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(objectPath)

    return data.publicUrl || null
  } catch (error) {
    console.warn(
      '[AvatarStorage] Unexpected cloud upload error:',
      error instanceof Error ? error.message : error,
    )
    return null
  }
}

export async function removeAvatarFromCloud(userId: string): Promise<void> {
  try {
    const { data: existingFiles } = await supabase.storage
      .from(AVATAR_BUCKET)
      .list(userId)
    const paths = (existingFiles ?? []).map((item) => `${userId}/${item.name}`)
    if (paths.length > 0) {
      await supabase.storage.from(AVATAR_BUCKET).remove(paths)
    }
  } catch (error) {
    console.warn(
      '[AvatarStorage] Could not remove cloud avatar:',
      error instanceof Error ? error.message : error,
    )
  }
}

