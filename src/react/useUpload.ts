/** React hook for storage uploads (single object PUT). */
import { useCallback, useState } from "react";
import { useInfrai } from "./InfraiProvider.js";
import { InfraiError } from "../errors/index.js";
import { toInfraiError } from "./_util.js";

export interface UploadProgress {
  loaded: number;
  total: number;
  percent: number;
}

export interface UseUploadOptions {
  bucket: string;
}

export function useUpload(opts: UseUploadOptions) {
  const client = useInfrai();
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<InfraiError | null>(null);
  const [uploading, setUploading] = useState(false);

  const upload = useCallback(
    async (file: File | Blob, key: string) => {
      setUploading(true);
      setError(null);
      setProgress({ loaded: 0, total: file.size, percent: 0 });
      try {
        const buf = await file.arrayBuffer();
        const meta = await client.storage.object.put({
          bucket: opts.bucket,
          key,
          body: buf,
          content_type: (file as File).type,
        });
        setProgress({ loaded: file.size, total: file.size, percent: 100 });
        return meta;
      } catch (e) {
        const err = toInfraiError(e);
        setError(err);
        throw err;
      } finally {
        setUploading(false);
      }
    },
    [client, opts.bucket],
  );

  return { upload, progress, error, uploading };
}
