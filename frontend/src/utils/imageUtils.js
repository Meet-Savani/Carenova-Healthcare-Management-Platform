/**
 * Resize and compress image files in the browser so profile photo uploads
 * complete quickly and render immediately across panels.
 */
export const compressImage = (file, { maxDimension = 1024, quality = 0.82 } = {}) =>
  new Promise((resolve) => {
    if (!file || !file.type?.startsWith("image/") || file.size <= 120 * 1024) {
      resolve(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const finalizeBlob = (blob, ext, mimeType) => {
          URL.revokeObjectURL(objectUrl);
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^/.]+$/, "") || "image";
          resolve(new File([blob], `${baseName}.${ext}`, { type: mimeType }));
        };

        canvas.toBlob(
          (webpBlob) => {
            if (webpBlob && webpBlob.type === "image/webp" && webpBlob.size < file.size) {
              finalizeBlob(webpBlob, "webp", "image/webp");
              return;
            }
            canvas.toBlob(
              (jpegBlob) => finalizeBlob(jpegBlob, "jpg", "image/jpeg"),
              "image/jpeg",
              quality
            );
          },
          "image/webp",
          quality
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });

/**
 * Preload an image URL so swapping from a local FileReader preview
 * to the server URL happens without flicker or visible delay.
 */
export const preloadImage = (url) =>
  new Promise((resolve) => {
    if (!url) {
      resolve(false);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = url;
  });
