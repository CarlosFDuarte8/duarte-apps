import { expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
import { prepareProfilePhoto } from "./profile-photo";

it("valida e reprocessa a foto para WebP de 512 px sem os metadados originais", async () => {
  const bytes = await sharp({ create: { width: 900,height: 600,channels: 3,background: "#00599c" } }).withMetadata().jpeg().toBuffer();
  const result = await prepareProfilePhoto(new File([new Uint8Array(bytes)],"foto.jpg",{ type: "image/jpeg" }));
  expect(result.error).toBe("");
  const metadata = await sharp(result.image!).metadata();
  expect(metadata).toMatchObject({ format: "webp",width: 512,height: 512 });
  expect(metadata.exif).toBeUndefined();
});
it("recusa arquivo vazio, formato disfarçado ou maior que o limite antes de criar cadastro", async () => {
  for (const file of [null,"foto.png",new File([],"foto.png",{ type: "image/png" }),new File([new Uint8Array(1024*1024+1)],"foto.png",{ type: "image/png" }),new File(["não é uma imagem"],"foto.png",{ type: "image/png" }),new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'],"foto.png",{ type: "image/png" })])
    expect((await prepareProfilePhoto(file)).image).toBeUndefined();
});
