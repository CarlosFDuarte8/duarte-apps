import "server-only";
import sharp from "sharp";

/** Never trust a file extension or a declared MIME type from a browser. */
export async function prepareProfilePhoto(file: unknown): Promise<{ error: string; image?: Buffer }> {
  if (!(file instanceof File) || !file.size || file.size > 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type))
    return { error: "Escolha uma foto JPG, PNG ou WebP de até 1 MB." };
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40000000, animated: false });
    const metadata = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) return { error: "O arquivo não é uma foto válida." };
    const image = await input.rotate().resize(512, 512, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
    return { error: "", image };
  } catch { return { error: "Não foi possível ler esta foto. Escolha outra imagem." }; }
}
