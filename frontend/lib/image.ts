// Browser-side photo resize, done before upload to make the file smaller.
// Phones often produce 4000+ px photos of 5-10 MB. Shrinking them to 2048 px
// JPEG saves bandwidth and storage, which supports the scalability design in CW1.

const MAX_SIZE_PX = 2048; // longest side, in pixels
const JPEG_QUALITY = 0.85;

// Load an image URL into an <img> so the browser can read its pixels.
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The browser could not read this image."));
    img.src = src;
  });
}

// Returns a resized JPEG File for image files. Videos and other files are returned unchanged.
// If the browser cannot decode the image (e.g. some HEIC files), the original file is sent instead.
export async function resizeImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);

    // Scale down only if the photo is bigger than the limit; never scale up.
    const longest = Math.max(img.naturalWidth, img.naturalHeight);
    const scale = Math.min(1, MAX_SIZE_PX / longest);
    const width = Math.round(img.naturalWidth * scale);
    const height = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      return file;
    }

    // JPEG has no transparency, so paint a white background first.
    // Without this, transparent PNG areas would turn black.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob) {
      return file;
    }

    // Keep the original name but use the .jpg extension, since the content is now JPEG.
    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    // Could not decode or resize: fall back to the original file so the upload still works.
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
