"use client";

import type { User } from "firebase/auth";
import { ImagePlus, Repeat2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState, type ChangeEvent } from "react";
import { MAX_PHONE_IMAGE_BYTES, prepareShopImage } from "@/lib/prepare-shop-image";
import { IMAGE_TYPES, imageUrl, isShopImage, type ShopImage, type ShopImageKind } from "@/lib/shop-image";
import { Spinner } from "./brand";

type UploadProgress = { phase: "Preparing photo" | "Uploading" | "Processing on server"; percent?: number };

function sendImage(
  kind: ShopImageKind, blob: Blob, token: string, signal: AbortSignal, onProgress: (work: UploadProgress) => void,
) {
  return new Promise<ShopImage>((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Upload cancelled."));
      return;
    }

    const request = new XMLHttpRequest();
    const cancel = () => request.abort();

    request.upload.onprogress = (event) => {
      const percent = event.lengthComputable ? Math.min(99, Math.round(event.loaded / event.total * 100)) : undefined;
      onProgress({ phase: "Uploading", percent });
    };
    request.upload.onload = () => onProgress({ phase: "Processing on server" });
    request.onload = () => {
      const data: { image?: unknown; message?: unknown } | null = request.response;
      if (request.status === 201 && isShopImage(data?.image)) resolve(data.image);
      else reject(new Error(typeof data?.message === "string" ? data.message : "Couldn’t upload this image. Please try again."));
    };
    request.onerror = () => reject(new Error("Couldn’t upload this image. Check your connection and try again."));
    request.ontimeout = () => reject(new Error("The upload took too long. Please try again."));
    request.onabort = () => reject(new Error("Upload cancelled."));
    request.onloadend = () => signal.removeEventListener("abort", cancel);

    request.open("POST", `/api/images?kind=${kind}`);
    request.responseType = "json";
    request.timeout = 60000;
    request.setRequestHeader("content-type", blob.type);
    request.setRequestHeader("authorization", `Bearer ${token}`);
    signal.addEventListener("abort", cancel, { once: true });
    request.send(blob);
  });
}

export function ImagePicker({
  user, kind, label, images, limit, enabled, onChange, onBusyChange,
}: {
  user: User;
  kind: ShopImageKind;
  label: string;
  images: ShopImage[];
  limit: number;
  enabled: boolean;
  onChange: (images: ShopImage[]) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const id = useId();
  const [work, setWork] = useState<UploadProgress & { preview?: string; index: number; total: number }>();
  const [error, setError] = useState("");
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceIndex = useRef(0);
  const activeUpload = useRef<AbortController | null>(null);

  useEffect(() => () => activeUpload.current?.abort(), []);

  async function upload(event: ChangeEvent<HTMLInputElement>, replacement?: number) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!enabled || !files.length || activeUpload.current) return;
    setError("");

    if (files.length > (replacement === undefined ? limit - images.length : 1)) {
      setError(`You can add up to ${limit} ${limit === 1 ? "image" : "images"}.`);
      return;
    }
    if (files.some((file) => !IMAGE_TYPES.some((type) => type === file.type) || file.size > MAX_PHONE_IMAGE_BYTES || !file.size)) {
      setError("Choose JPEG, PNG or WebP photos up to 25 MB each.");
      return;
    }

    const controller = new AbortController();
    activeUpload.current = controller;
    onBusyChange(true);
    const uploaded = [...images];
    let changed = false;
    let preview: string | undefined;
    setWork({ phase: "Preparing photo", index: 1, total: files.length });

    try {
      const token = await user.getIdToken();
      for (const [index, file] of files.entries()) {
        if (controller.signal.aborted) break;
        preview = URL.createObjectURL(file);
        const item = { preview, index: index + 1, total: files.length };
        setWork({ ...item, phase: "Preparing photo" });
        const blob = await prepareShopImage(file, kind);
        if (controller.signal.aborted) break;
        setWork({ ...item, phase: "Uploading", percent: 0 });
        const image = await sendImage(kind, blob, token, controller.signal, (progress) => setWork({ ...item, ...progress }));
        if (replacement === undefined) uploaded.push(image);
        else uploaded[replacement] = image;
        changed = true;
        URL.revokeObjectURL(preview);
        preview = undefined;
      }
    } catch (problem) {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : "Couldn’t upload this image.");
    } finally {
      if (preview) URL.revokeObjectURL(preview);
      activeUpload.current = null;
      if (!controller.signal.aborted) {
        if (changed) onChange(uploaded);
        setWork(undefined);
        onBusyChange(false);
      }
    }
  }

  return (
    <div className="merchant-field">
      <label htmlFor={id}>{label}</label>
      {images.length > 0 && (
        <ul className="merchant-media-thumbs">
          {images.map((image, index) => (
            <li key={image.publicId}>
              <Image src={imageUrl(image, 180)} alt={`${label} ${index + 1}`} width={90} height={80} unoptimized />
              {enabled && (
                <button type="button" className="merchant-icon-button" disabled={Boolean(work)}
                  aria-label={`Replace ${label.toLowerCase()} ${index + 1}`} title="Replace image"
                  onClick={() => { replaceIndex.current = index; replaceInput.current?.click(); }}>
                  <Repeat2 size={17} aria-hidden="true" />
                </button>
              )}
              <button type="button" className="merchant-icon-button" disabled={Boolean(work)}
                aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} title="Remove image"
                onClick={() => onChange(images.filter((_, position) => position !== index))}>
                <X size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input ref={replaceInput} type="file" hidden accept={IMAGE_TYPES.join(",")}
        onChange={(event) => { void upload(event, replaceIndex.current); }} />
      <input id={id} className="sr-only" type="file" accept={IMAGE_TYPES.join(",")}
        multiple={limit > 1} disabled={!enabled || Boolean(work) || images.length >= limit}
        onChange={(event) => { void upload(event); }} aria-describedby={`${id}-hint`} />
      {enabled && !work && images.length < limit && (
        <label htmlFor={id} className="merchant-upload-button">
          <ImagePlus size={18} aria-hidden="true" /> {limit === 1 ? "Choose image" : "Choose images"}
        </label>
      )}
      {work && (
        <div className="merchant-media-working">
          {work.preview && <Image src={work.preview} alt="Selected photo preview" width={80} height={72} unoptimized />}
          <div>
            <p className="merchant-inline-icon" role="status"><Spinner /> {work.phase} {work.index} of {work.total}</p>
            {work.phase === "Uploading" && <progress aria-label="Photo upload progress" max={100} value={work.percent} />}
          </div>
        </div>
      )}
      <p id={`${id}-hint`} className="merchant-field-hint">
        {enabled ? "JPEG, PNG or WebP. Large photos are resized before upload." : "Image uploads become available when hosting is connected."}
      </p>
      {error && <p className="merchant-field-error" role="alert">{error}</p>}
    </div>
  );
}
