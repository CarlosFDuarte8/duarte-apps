"use client";

import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { PersonAvatar } from "./person-avatar";
import { PhotoCropper } from "./photo-cropper";
import { useOperationStatus } from "./activity";
import "./profile.css";

/** Shared selection, preview and crop for registration and profile editing. */
export function ProfilePhotoField({ name, photoUrl, disabled = false, onChange, onBusyChange }: {
  name: string;
  photoUrl?: string | null;
  disabled?: boolean;
  onChange: (file: File | null, remove: boolean) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cropImage, setCropImage] = useState<ImageBitmap | null>(null);
  const [error, setError] = useState("");
  useOperationStatus(processing, "Preparando foto…", error);
  useEffect(() => { onBusyChange(processing || !!cropImage); }, [processing, cropImage, onBusyChange]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => cropImage?.close(), [cropImage]);

  return <>
    <div className="vp-photo-editor">
      <PersonAvatar name={name || "Seu cadastro"} photoUrl={remove ? null : preview || photoUrl} large />
      <div>
        <h3>Foto de identificação</h3>
        <p>Opcional. Escolha uma foto em que seu rosto esteja visível.</p>
        <label className="vp-photo-picker">
          {processing ? "Preparando foto…" : "Escolher foto"}
          <Input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || processing || !!cropImage} aria-label="Escolher foto de identificação" onChange={async event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            if (file.size > 10 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
              setError("Escolha uma foto JPG, PNG ou WebP de até 10 MB."); return;
            }
            setProcessing(true); setError("");
            try {
              const image = await createImageBitmap(file);
              if (image.width * image.height > 40000000) { image.close(); throw Error(); }
              setCropImage(image);
            } catch { setError("Não foi possível abrir a foto. Tente outra imagem."); }
            finally { setProcessing(false); }
          }} />
        </label>
        {(photoUrl || preview) && !remove && <Button type="button" variant="ghost" disabled={disabled || processing} onClick={() => {
          setRemove(true); setPreview(""); onChange(null, true); setError("");
        }}>Remover foto</Button>}
        <small>JPG, PNG ou WebP · até 10 MB. A imagem é reduzida automaticamente e fica privada.</small>
      </div>
    </div>
    {error && <p role="alert" className="volley-error">{error}</p>}
    {cropImage && <PhotoCropper image={cropImage} onCancel={() => setCropImage(null)} onApply={file => {
      setPreview(URL.createObjectURL(file)); setRemove(false); onChange(file, false); setCropImage(null);
    }} />}
  </>;
}
