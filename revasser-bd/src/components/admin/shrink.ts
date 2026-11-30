import { MAX_PHOTO_BYTES } from "@/lib/catalog-edit";

/** Shrinks a chosen picture to at most 1600px and saves it as JPEG, so pages stay fast. */
export async function shrink(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  for (const [side, quality] of [[1600, 0.85], [1400, 0.75], [1100, 0.7]]) {
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) });
    const g = canvas.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    const data = url.slice(url.indexOf(",") + 1);
    if (data.length * 0.75 < Math.min(MAX_PHOTO_BYTES, 900_000) || side === 1100) return { data, url };
  }
  throw new Error("too large");
}
