import "server-only";
import { DeleteObjectsCommand, GetObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { NodeHttpHandler } from "@smithy/node-http-handler";
import { HttpsProxyAgent } from "https-proxy-agent";

/** Neon Object Storage (S3 compatível). Bucket privado "uploads"; leitura por URL assinada temporária. */
export const BUCKET = "uploads";
let client: S3Client | null = null;
function s3() {
  if (client) return client;
  // Atrás de proxy HTTPS (desenvolvimento), o SDK precisa do agente explicitamente; na Vercel não há proxy.
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const requestHandler = proxy
    ? new NodeHttpHandler({ httpsAgent: new HttpsProxyAgent(proxy) })
    : undefined;
  client = new S3Client({
    requestHandler,
    region: process.env.AWS_REGION || "us-east-1",
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    forcePathStyle: true,
    credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID!, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY! },
  });
  return client;
}
export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType }));
}
export async function signedGetUrl(key: string, seconds = 600) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn: seconds });
}
export async function removeObjects(keys: string[]) {
  if (keys.length) await s3().send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
}
export async function listObjects(prefix = "") {
  const out: string[] = [];
  let token: string | undefined;
  do {
    const r = await s3().send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }));
    (r.Contents || []).forEach((o) => o.Key && out.push(o.Key));
    token = r.IsTruncated ? r.NextContinuationToken : undefined;
  } while (token);
  return out;
}
