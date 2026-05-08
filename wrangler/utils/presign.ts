// Presigned URL utilities for direct R2 uploads
import { AwsClient } from "aws4fetch";

export interface PresignedUpload {
  uploadUrl: string;
  key: string;
  expiresAt: string;
}

export interface PresignedDownload {
  url: string;
  expiresAt: string;
}

export async function createR2PresignedPutUrl(
  env: {
    R2_ACCOUNT_ID: string;
    R2_ACCESS_KEY_ID: string;
    R2_SECRET_ACCESS_KEY: string;
    R2_BUCKET_NAME: string;
  },
  key: string,
  contentType: string,
  expiresInSeconds: number = 3600
): Promise<PresignedUpload> {
  const r2 = new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  });

  const url = new URL(
    `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET_NAME}/${key}`
  );
  url.searchParams.set("Content-Type", contentType);
  url.searchParams.set("X-Amz-Expires", expiresInSeconds.toString());

  const signed = await r2.sign(new Request(url, { method: "PUT" }), {
    aws: { signQuery: true },
  });

  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

  return {
    uploadUrl: signed.url.toString(),
    key,
    expiresAt,
  };
}

export async function createR2PresignedGetUrl(
  env: {
    R2_ACCOUNT_ID: string;
    R2_ACCESS_KEY_ID: string;
    R2_SECRET_ACCESS_KEY: string;
    R2_BUCKET_NAME: string;
  },
  key: string,
  expiresInSeconds: number = 7200
): Promise<PresignedDownload> {
  const r2 = new AwsClient({
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
  });

  const url = new URL(
    `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET_NAME}/${key}`
  );
  url.searchParams.set("X-Amz-Expires", expiresInSeconds.toString());

  const signed = await r2.sign(new Request(url, { method: "GET" }), {
    aws: { signQuery: true },
  });

  const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

  return {
    url: signed.url.toString(),
    expiresAt,
  };
}
