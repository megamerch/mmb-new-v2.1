import { supabase } from '../lib/supabase';

export interface ResolvedFileUrl {
  url: string;
  isDataUrl: boolean;
  isBlobUrl: boolean;
}

export async function resolveStorageUrl(fileUrl: string | null | undefined, expiresIn: number = 3600): Promise<string> {
  if (!fileUrl) {
    return '';
  }

  if (fileUrl.startsWith('data:')) {
    return fileUrl;
  }

  if (fileUrl.startsWith('blob:')) {
    return fileUrl;
  }

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

  if (!supabaseUrl || !fileUrl.includes(supabaseUrl)) {
    return fileUrl;
  }

  const publicMatch = fileUrl.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)/);
  if (publicMatch) {
    const [, bucket, path] = publicMatch;

    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);

      if (data?.signedUrl) {
        return data.signedUrl;
      }

      if (error) {
        console.warn(`Failed to create signed URL for ${bucket}/${path}:`, error);
      }
    } catch (err) {
      console.warn('Error creating signed URL:', err);
    }
  }

  const authenticatedMatch = fileUrl.match(/\/storage\/v1\/object\/authenticated\/([^/]+)\/(.+)/);
  if (authenticatedMatch) {
    const [, bucket, path] = authenticatedMatch;

    try {
      const { data, error } = await supabase.storage
        .from(bucket)
        .createSignedUrl(path, expiresIn);

      if (data?.signedUrl) {
        return data.signedUrl;
      }

      if (error) {
        console.warn(`Failed to create signed URL for ${bucket}/${path}:`, error);
      }
    } catch (err) {
      console.warn('Error creating signed URL:', err);
    }
  }

  return fileUrl;
}

export async function resolveStorageUrls(fileUrls: (string | null | undefined)[], expiresIn: number = 3600): Promise<string[]> {
  return Promise.all(fileUrls.map(url => resolveStorageUrl(url, expiresIn)));
}

export function extractStoragePath(fileUrl: string | null | undefined): { bucket: string; path: string } | null {
  if (!fileUrl) {
    return null;
  }

  const publicMatch = fileUrl.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)/);
  if (publicMatch) {
    const [, bucket, path] = publicMatch;
    return { bucket, path };
  }

  const authenticatedMatch = fileUrl.match(/\/storage\/v1\/object\/authenticated\/([^/]+)\/(.+)/);
  if (authenticatedMatch) {
    const [, bucket, path] = authenticatedMatch;
    return { bucket, path };
  }

  return null;
}

export async function downloadFile(fileUrl: string, fileName: string): Promise<void> {
  try {
    const resolvedUrl = await resolveStorageUrl(fileUrl);
    const response = await fetch(resolvedUrl);

    if (!response.ok) {
      throw new Error('Download failed');
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Download error:', error);
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = fileName;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
