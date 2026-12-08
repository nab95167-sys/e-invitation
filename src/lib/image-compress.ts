/**
 * Client-side adaptive image compressor.
 * Resizes and encodes images to WebP (with JPEG fallback) under target byte limits
 * so cover images stay < 250 KB and gallery images stay < 140 KB.
 */
export async function compressImageFile(
  file: File,
  targetMaxBytes = 250 * 1024,
  maxDimOverride?: number
): Promise<File> {
  const isImage =
    file.type.toLowerCase().startsWith("image/") ||
    /\.(jpe?g|png|webp|heic|heif|avif|bmp|tiff)$/i.test(file.name);

  if (!isImage || file.type.includes("svg") || file.type.includes("gif")) {
    return file;
  }

  if (file.size <= Math.min(targetMaxBytes, 140 * 1024)) {
    return file;
  }

  return new Promise((resolve) => {
    const processImage = (
      imgSource: CanvasImageSource,
      naturalWidth: number,
      naturalHeight: number
    ) => {
      try {
        let width = naturalWidth;
        let height = naturalHeight;
        const maxDim =
          maxDimOverride ?? (file.size > 8 * 1024 * 1024 ? 1280 : 1440);

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d", { willReadFrequently: false });
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(imgSource, 0, 0, width, height);

        const attemptEncode = (mimeType: "image/webp" | "image/jpeg", quality: number) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                if (mimeType === "image/webp") {
                  attemptEncode("image/jpeg", 0.8);
                } else {
                  resolve(file);
                }
                return;
              }

              // Some browsers fall back to huge PNG when WebP encoding isn't supported
              if (mimeType === "image/webp" && blob.type !== "image/webp") {
                attemptEncode("image/jpeg", 0.8);
                return;
              }

              if (blob.size > targetMaxBytes && quality > 0.5) {
                attemptEncode(mimeType, Number((quality - 0.1).toFixed(2)));
                return;
              }

              const ext = mimeType === "image/webp" ? ".webp" : ".jpg";
              const safeName = file.name.replace(/\.[^/.]+$/, ext);
              resolve(
                new File([blob], safeName, {
                  type: mimeType,
                  lastModified: Date.now(),
                })
              );
            },
            mimeType,
            quality
          );
        };

        attemptEncode("image/webp", 0.82);
      } catch (err) {
        console.warn("Canvas compression notice:", err);
        resolve(file);
      }
    };

    function fallbackWithImgElement() {
      let objectUrl = "";
      try {
        objectUrl = URL.createObjectURL(file);
      } catch {
        resolve(file);
        return;
      }
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        processImage(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        const reader = new FileReader();
        reader.onload = (e) => {
          const img2 = new Image();
          img2.onload = () =>
            processImage(img2, img2.naturalWidth || img2.width, img2.naturalHeight || img2.height);
          img2.onerror = () => resolve(file);
          img2.src = e.target?.result as string;
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
      };
      img.src = objectUrl;
    }

    if (typeof window !== "undefined" && "createImageBitmap" in window) {
      createImageBitmap(file)
        .then((bitmap) => {
          processImage(bitmap, bitmap.width, bitmap.height);
          bitmap.close?.();
        })
        .catch(() => {
          fallbackWithImgElement();
        });
    } else {
      fallbackWithImgElement();
    }
  });
}
