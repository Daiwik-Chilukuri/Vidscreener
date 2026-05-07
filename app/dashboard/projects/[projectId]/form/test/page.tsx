"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { WORKER_API_BASE_URL } from "../../../../../lib/api";

type FormField = {
  label: string;
  type: string;
  required?: boolean;
  attachmentTypes?: string[];
};

type ErrorPayload = { error?: string };
type FormResponse = { fields?: FormField[] } & ErrorPayload;

function getApiError(payload: unknown, fallback: string) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}

const ACCEPT_MAP: Record<string, string> = {
  images: "image/*",
  pdf: "application/pdf,.pdf",
  video: "video/*",
  zip: ".zip,application/zip,application/x-zip-compressed",
};

type FileInfo = {
  formFieldKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  detectedType: string;
};

type CreateSubmissionResponse = { submissionId: number; error?: string };
type PresignedResponse = { uploads: PresignedUpload[]; error?: string };
type ConfirmResponse = { success: boolean; attachmentsStored: number; error?: string };

type PresignedUpload = {
  formFieldKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  detectedType: string;
  r2Key: string;
  uploadUrl: string;
  expiresAt: string;
};

export default function TestProjectFormPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = Number(params.projectId);

  const [fields, setFields] = useState<FormField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [attachmentsByField, setAttachmentsByField] = useState<Record<string, FileList | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/form`, {
          method: "GET",
          credentials: "include",
        });
        const payload = (await res.json()) as FormResponse;
        if (!res.ok) throw new Error(getApiError(payload, "Failed to load form"));
        setFields(payload.fields || []);
      } catch (e: any) {
        setError(e.message || "Failed to load form");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [projectId]);

  function setFieldValue(label: string, value: string) {
    setFieldValues((prev) => ({ ...prev, [label]: value }));
  }

  async function submitTestForm(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      // Build the list of files to upload
      const fileList: FileInfo[] = [];
      const attachmentFields = fields
        .map((field, index) => ({ ...field, index }))
        .filter((field) => field.type === "attachment");

      for (const field of attachmentFields) {
        const formFieldKey = `attachment_${field.index}`;
        const files = attachmentsByField[formFieldKey];
        if (!files) continue;
        for (const file of Array.from(files)) {
          if (!file.name || file.size === 0) continue;
          const detectedType = getAttachmentType(file);
          if (!detectedType) continue;
          fileList.push({
            formFieldKey,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            fileSize: file.size,
            detectedType,
          });
        }
      }

      if (fileList.length === 0) {
        throw new Error("No files to upload");
      }

      // Step 1: Create submission first
      const createRes = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/form/create-submission`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fields: fieldValues,
          createOnly: true, // Flag to create submission without processing files
        }),
      });

      if (!createRes.ok) {
        const errPayload = await createRes.json();
        throw new Error(getApiError(errPayload, "Failed to create submission"));
      }

      const { submissionId } = await createRes.json() as CreateSubmissionResponse;

      // Step 2: Get presigned URLs
      const presignedRes = await fetch(`${WORKER_API_BASE_URL}/api/upload/presigned`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, submissionId, files: fileList }),
      });

      if (!presignedRes.ok) {
        const errPayload = await presignedRes.json();
        throw new Error(getApiError(errPayload, "Failed to get upload URLs"));
      }

      const { uploads } = await presignedRes.json() as PresignedResponse;

      // Step 3: Upload files directly to R2 using presigned URLs
      const uploadPromises = uploads.map(async (upload) => {
        const file = Array.from(attachmentsByField[upload.formFieldKey] || new FileList()).find(
          (f) => f.name === upload.fileName
        );
        if (!file) throw new Error(`File not found: ${upload.fileName}`);

        const res = await fetch(upload.uploadUrl, {
          method: "PUT",
          body: file,
          headers: {
            "Content-Type": upload.mimeType,
          },
        });

        if (!res.ok) {
          throw new Error(`Failed to upload ${upload.fileName}: ${res.statusText}`);
        }

        return upload;
      });

      await Promise.all(uploadPromises);

      // Step 4: Confirm uploads to create attachment records
      const confirmRes = await fetch(`${WORKER_API_BASE_URL}/api/upload/confirm`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          submissionId,
          uploads: uploads.map(({ r2Key, formFieldKey, fileName, fileSize, mimeType, detectedType }) => ({
            r2Key,
            formFieldKey,
            fileName,
            fileSize,
            mimeType,
            detectedType,
          })),
        }),
      });

      if (!confirmRes.ok) {
        const errPayload = await confirmRes.json();
        throw new Error(getApiError(errPayload, "Failed to confirm uploads"));
      }

      const confirmData = await confirmRes.json() as ConfirmResponse;
      setSuccess(
        `Submitted successfully. Submission ID: ${submissionId}. Attachments stored: ${confirmData.attachmentsStored}.`
      );
      setAttachmentsByField({});
      setFieldValues({});
    } catch (e: any) {
      setError(e.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl p-6 md:p-7 flex items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Temporary Test Form</h1>
        <Link
          href={`/dashboard/projects/${projectId}/form`}
          className="rounded-xl border border-[var(--color-primary)]/40 bg-[var(--glow-primary-subtle)] px-3 py-2 text-sm font-medium text-[var(--color-primary)] transition hover:bg-[var(--glow-primary)]"
        >
          Back to Manage Form
        </Link>
      </section>

      <section className="surface-card rounded-2xl p-6">
        {loading ? <div className="text-sm text-muted">Loading form config...</div> : null}
        {error ? <div className="text-sm text-[var(--color-primary)] mb-3">{error}</div> : null}
        {success ? <div className="text-sm text-emerald-400 mb-3">{success}</div> : null}

      {!loading ? (
        <form onSubmit={submitTestForm} className="space-y-3">
          {fields.map((field, index) => {
            const key = `${field.label || "field"}-${index}`;
            const attachmentFieldKey = `attachment_${index}`;
            const attachmentAccept = (field.attachmentTypes || [])
              .map((type) => ACCEPT_MAP[type])
              .filter(Boolean)
              .join(",");
            return (
              <div key={key}>
                <label className="block text-sm mb-1 text-muted">
                  {field.label || "Untitled"} {field.required ? "*" : ""}
                </label>
                {field.type === "attachment" ? (
                  <div>
                    <input
                      className="input-base focus-ring w-full rounded-xl px-3 py-2"
                      type="file"
                      multiple
                      required={!!field.required}
                      accept={attachmentAccept || undefined}
                      onChange={(e) =>
                        setAttachmentsByField((prev) => ({
                          ...prev,
                          [attachmentFieldKey]: e.target.files,
                        }))
                      }
                    />
                    <div className="text-xs text-muted mt-1">
                      Allowed: {(field.attachmentTypes || []).length ? field.attachmentTypes?.join(", ") : "none"}
                    </div>
                  </div>
                ) : field.type === "textarea" ? (
                  <textarea
                    className="input-base focus-ring w-full rounded-xl px-3 py-2 min-h-20"
                    required={!!field.required}
                    value={fieldValues[key] || ""}
                    onChange={(e) => setFieldValue(key, e.target.value)}
                  />
                ) : (
                  <input
                    className="input-base focus-ring w-full rounded-xl px-3 py-2"
                    type={field.type === "number" ? "number" : field.type === "date" ? "date" : "text"}
                    required={!!field.required}
                    value={fieldValues[key] || ""}
                    onChange={(e) => setFieldValue(key, e.target.value)}
                  />
                )}
              </div>
            );
          })}

          <button
            type="submit"
            disabled={submitting}
            className="button-primary rounded-xl px-4 py-2 text-sm disabled:opacity-50"
          >
            {submitting ? "Uploading..." : "Submit Test Form"}
          </button>
        </form>
      ) : null}
      </section>
    </div>
  );
}

function getAttachmentType(file: File): string | null {
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (type.startsWith("image/")) return "images";
  if (type.startsWith("video/")) return "video";
  if (type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (type === "application/zip" || type === "application/x-zip-compressed" || name.endsWith(".zip")) return "zip";
  return null;
}
