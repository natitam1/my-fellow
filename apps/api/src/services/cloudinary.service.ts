import cloudinary from "cloudinary";
import { Readable } from "stream";
import { randomUUID } from "crypto";
import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

// ============================================================================
// AletCloud S3 Object Storage (Primary) with Cloudinary Fallback
// ============================================================================
const isS3Configured = (): boolean =>
  Boolean(
    process.env.S3_BUCKET &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY,
  );

let s3ClientInstance: S3Client | null = null;

function getS3Config() {
  const bucket = process.env.S3_BUCKET || "";
  const endpoint = (
    process.env.S3_ENDPOINT ||
    process.env.AWS_ENDPOINT_URL_S3 ||
    "https://s3.aletcloud.com"
  ).replace(/\/+$/, "");
  const region =
    process.env.S3_REGION || process.env.AWS_REGION || "et-addis-1";
  return { bucket, endpoint, region };
}

function getS3Client(): S3Client {
  if (!s3ClientInstance) {
    const { endpoint, region } = getS3Config();
    s3ClientInstance = new S3Client({
      region,
      endpoint,
      forcePathStyle: process.env.AWS_S3_FORCE_PATH_STYLE !== "false",
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
    });
  }
  return s3ClientInstance;
}

function detectFileType(
  buffer: Buffer,
  resourceType: "image" | "video" | "raw" | "auto" = "auto",
): { ext: string; contentType: string } {
  if (buffer.length >= 4) {
    // PNG
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { ext: "png", contentType: "image/png" };
    }
    // JPEG
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { ext: "jpg", contentType: "image/jpeg" };
    }
    // GIF
    if (
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    ) {
      return { ext: "gif", contentType: "image/gif" };
    }
    // WEBP (RIFF....WEBP)
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    ) {
      return { ext: "webp", contentType: "image/webp" };
    }
    // PDF
    if (buffer.subarray(0, 4).toString("ascii") === "%PDF") {
      return { ext: "pdf", contentType: "application/pdf" };
    }
    // MP4 / M4A (ftyp at offset 4)
    if (
      buffer.length >= 8 &&
      buffer.subarray(4, 8).toString("ascii") === "ftyp"
    ) {
      return resourceType === "video"
        ? { ext: "mp4", contentType: "video/mp4" }
        : { ext: "m4a", contentType: "audio/mp4" };
    }
    // MP3 (ID3 or frame sync)
    if (
      buffer.subarray(0, 3).toString("ascii") === "ID3" ||
      (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
    ) {
      return { ext: "mp3", contentType: "audio/mpeg" };
    }
  }

  if (resourceType === "image") {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  if (resourceType === "video") {
    return { ext: "mp4", contentType: "video/mp4" };
  }
  return { ext: "bin", contentType: "application/octet-stream" };
}

async function uploadBufferToS3(
  fileBuffer: Buffer,
  options: UploadOptions = {},
): Promise<CloudinaryUploadResponse> {
  const { bucket, endpoint } = getS3Config();
  const folder = (options.folder || "media").replace(/^\/+|\/+$/g, "");
  const { ext, contentType } = detectFileType(
    fileBuffer,
    options.resource_type || "auto",
  );
  const rawName = options.public_id
    ? options.public_id.replace(/^\/+|\/+$/g, "")
    : randomUUID();
  const key = rawName.includes(".")
    ? `${folder}/${rawName}`
    : `${folder}/${rawName}.${ext}`;

  await getS3Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: fileBuffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );

  const publicUrl = `${endpoint}/${bucket}/${key}`;
  return {
    secure_url: publicUrl,
    public_id: key,
    format: ext,
    width: 0,
    height: 0,
    bytes: fileBuffer.length,
    variants: {
      original: publicUrl,
      sm: publicUrl,
      md: publicUrl,
      lg: publicUrl,
    },
  };
}

// Configure Cloudinary supporting either CLOUDINARY_URL or individual credentials
const cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
const apiKey = process.env.CLOUDINARY_API_KEY || "";
const apiSecret = process.env.CLOUDINARY_API_SECRET || "";
const cloudinaryUrl = process.env.CLOUDINARY_URL;

if (cloudinaryUrl) {
  cloudinary.v2.config({
    cloudinary_url: cloudinaryUrl,
    secure: true,
  });
} else {
  cloudinary.v2.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });
}

export interface MediaVariants {
  original: string;
  sm: string;
  md: string;
  lg: string;
  [key: string]: string;
}

export interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
  variants?: MediaVariants;
}

export interface UploadOptions {
  folder?: string;
  transformation?: any;
  resource_type?: "image" | "video" | "raw" | "auto";
  public_id?: string;
  overwrite?: boolean;
  invalidate?: boolean;
  tags?: string[];
  isAvatar?: boolean;
}

/**
 * Check if Cloudinary credentials are valid and reachable
 */
export const pingCloudinary = async (): Promise<boolean> => {
  try {
    const res = await cloudinary.v2.api.ping();
    return res?.status === "ok";
  } catch (err) {
    console.error("Cloudinary ping failed:", err);
    return false;
  }
};

/**
 * Generate responsive and optimized variant URLs adhering to Cloudinary best practices:
 * - c_fill,g_face for avatars so no face is ever cut off
 * - f_auto,q_auto for optimal format and bandwidth efficiency
 */
export const generateImageVariants = (
  publicId: string,
  isAvatar: boolean = false,
): MediaVariants => {
  if (isAvatar) {
    return {
      sm: cloudinary.v2.url(publicId, {
        secure: true,
        transformation: [
          { width: 150, height: 150, crop: "fill", gravity: "face" },
          { fetch_format: "auto", quality: "auto" },
        ],
      }),
      md: cloudinary.v2.url(publicId, {
        secure: true,
        transformation: [
          { width: 400, height: 400, crop: "fill", gravity: "face" },
          { fetch_format: "auto", quality: "auto" },
        ],
      }),
      lg: cloudinary.v2.url(publicId, {
        secure: true,
        transformation: [
          { width: 800, height: 800, crop: "fill", gravity: "face" },
          { fetch_format: "auto", quality: "auto" },
        ],
      }),
      original: cloudinary.v2.url(publicId, {
        secure: true,
        transformation: [{ fetch_format: "auto", quality: "auto" }],
      }),
    };
  }

  return {
    sm: cloudinary.v2.url(publicId, {
      secure: true,
      transformation: [
        { width: 320, crop: "limit" },
        { fetch_format: "auto", quality: "auto" },
      ],
    }),
    md: cloudinary.v2.url(publicId, {
      secure: true,
      transformation: [
        { width: 720, crop: "limit" },
        { fetch_format: "auto", quality: "auto" },
      ],
    }),
    lg: cloudinary.v2.url(publicId, {
      secure: true,
      transformation: [
        { width: 1280, crop: "limit" },
        { fetch_format: "auto", quality: "auto" },
      ],
    }),
    original: cloudinary.v2.url(publicId, {
      secure: true,
      transformation: [{ fetch_format: "auto", quality: "auto" }],
    }),
  };
};

export const uploadImageToCloudinary = async (
  fileBuffer: Buffer,
  options: UploadOptions = {},
): Promise<CloudinaryUploadResponse> => {
  try {
    if (isS3Configured()) {
      return await uploadBufferToS3(fileBuffer, {
        ...options,
        resource_type: options.resource_type || "image",
      });
    }

    const isConfigured =
      Boolean(process.env.CLOUDINARY_URL) ||
      (Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
        Boolean(process.env.CLOUDINARY_API_KEY) &&
        Boolean(process.env.CLOUDINARY_API_SECRET));

    if (!isConfigured) {
      throw new Error(
        "Cloudinary credentials not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables.",
      );
    }

    const {
      folder = "profile-images",
      transformation = {},
      resource_type = "image",
      public_id,
      overwrite = true,
      invalidate = true,
      tags,
      isAvatar = folder === "profile-images",
    } = options;

    return new Promise((resolve, reject) => {
      const uploadParams: any = {
        folder,
        resource_type,
        overwrite,
        invalidate,
      };

      if (public_id) uploadParams.public_id = public_id;
      if (tags && tags.length > 0) uploadParams.tags = tags;

      // Apply Cloudinary optimization best practices (f_auto, q_auto)
      if (transformation && Object.keys(transformation).length > 0) {
        uploadParams.transformation = {
          quality: "auto",
          fetch_format: "auto",
          ...transformation,
        };
      } else {
        uploadParams.transformation = {
          quality: "auto",
          fetch_format: "auto",
        };
      }

      const uploadStream = cloudinary.v2.uploader.upload_stream(
        uploadParams,
        (error, result) => {
          if (error) {
            reject(error);
            return;
          }

          if (!result) {
            reject(new Error("Upload succeeded but no result returned"));
            return;
          }

          const variants = generateImageVariants(result.public_id, isAvatar);

          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
            format: result.format || "",
            width: result.width || 0,
            height: result.height || 0,
            bytes: result.bytes || 0,
            variants,
          });
        },
      );

      const readableStream = new Readable();
      readableStream.push(fileBuffer);
      readableStream.push(null);
      readableStream.pipe(uploadStream);
    });
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    throw error;
  }
};

/**
 * Upload any file (audio, PDF, raw docs) to Cloudinary.
 * Uses resource_type "video" for audio, "raw" for PDFs/docs.
 */
export const uploadFileToCloudinary = async (
  fileBuffer: Buffer,
  options: UploadOptions = {},
): Promise<CloudinaryUploadResponse> => {
  try {
    if (isS3Configured()) {
      return await uploadBufferToS3(fileBuffer, options);
    }

    const isConfigured =
      Boolean(process.env.CLOUDINARY_URL) ||
      (Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
        Boolean(process.env.CLOUDINARY_API_KEY) &&
        Boolean(process.env.CLOUDINARY_API_SECRET));

    if (!isConfigured) {
      throw new Error(
        "Cloudinary credentials not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables.",
      );
    }

    const { folder = "devotions", resource_type = "auto" } = options;

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.v2.uploader.upload_stream(
        {
          folder,
          resource_type,
        },
        (error, result) => {
          if (error) {
            reject(error);
            return;
          }

          if (!result) {
            reject(new Error("Upload succeeded but no result returned"));
            return;
          }

          resolve({
            secure_url: result.secure_url,
            public_id: result.public_id,
            format: result.format || "",
            width: result.width || 0,
            height: result.height || 0,
            bytes: result.bytes || 0,
          });
        },
      );

      const readableStream = new Readable();
      readableStream.push(fileBuffer);
      readableStream.push(null);
      readableStream.pipe(uploadStream);
    });
  } catch (error) {
    console.error("Cloudinary file upload error:", error);
    throw error;
  }
};

export const deleteImageFromCloudinary = async (
  publicId: string,
  resourceType: "image" | "video" | "raw" = "image",
): Promise<void> => {
  try {
    if (isS3Configured()) {
      const { bucket } = getS3Config();
      await getS3Client().send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: publicId.replace(/^\/+/, ""),
        }),
      );
      return;
    }

    const isConfigured =
      Boolean(process.env.CLOUDINARY_URL) ||
      (Boolean(process.env.CLOUDINARY_CLOUD_NAME) &&
        Boolean(process.env.CLOUDINARY_API_KEY) &&
        Boolean(process.env.CLOUDINARY_API_SECRET));

    if (!isConfigured) {
      throw new Error(
        "Cloudinary credentials not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET environment variables.",
      );
    }

    await cloudinary.v2.uploader.destroy(publicId, {
      resource_type: resourceType,
    });
  } catch (error) {
    console.error("Cloudinary delete error:", error);
    throw error;
  }
};

export const getVideoThumbnailUrl = (publicId: string): string => {
  return cloudinary.v2.url(publicId, {
    resource_type: "video",
    secure: true,
    transformation: [
      { width: 640, height: 360, crop: "fill" },
      { fetch_format: "jpg" },
    ],
  });
};

/**
 * Extract public ID from any Cloudinary URL (images, audio, raw files).
 */
export const extractPublicIdFromUrl = (url: string): string | null => {
  try {
    // AletCloud S3 URL: https://s3.aletcloud.com/<bucket>/<key>
    const { bucket } = getS3Config();
    if (bucket && url.includes(`/${bucket}/`)) {
      const idx = url.indexOf(`/${bucket}/`);
      return url.slice(idx + bucket.length + 2).split("?")[0] || null;
    }
    // Matches /v<digits>/<public_id>.<extension>
    const match = url.match(/\/v\d+\/(.+)\.([a-zA-Z0-9]+)$/i);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};
