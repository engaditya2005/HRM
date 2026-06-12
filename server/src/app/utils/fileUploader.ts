import { Request, Response, NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// ─── Environment Checks & Client Initialization ────────────────────────────────
export const isR2Enabled = (): boolean => {
  return !!(
    process.env.R2_ACCESS_KEY_ID &&
    process.env.R2_SECRET_ACCESS_KEY &&
    process.env.R2_ENDPOINT &&
    process.env.R2_BUCKET_NAME
  );
};

let s3ClientInstance: S3Client | null = null;
const getS3Client = (): S3Client => {
  if (!s3ClientInstance) {
    s3ClientInstance = new S3Client({
      region: "auto",
      endpoint: process.env.R2_ENDPOINT,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return s3ClientInstance;
};

// ─── R2 Helpers ────────────────────────────────────────────────────────────────
export const uploadToR2 = async (
  fileBuffer: Buffer,
  key: string,
  mimeType: string
): Promise<void> => {
  const client = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key.replace(/\\/g, "/"),
      Body: fileBuffer,
      ContentType: mimeType,
    })
  );
};

export const deleteFromR2 = async (key: string): Promise<void> => {
  try {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key.replace(/\\/g, "/"),
      })
    );
  } catch (err) {
    console.error("[R2] Failed to delete file:", key, err);
  }
};

export const getR2PresignedUrl = async (
  key: string,
  expiresIn = 3600
): Promise<string> => {
  try {
    const client = getS3Client();
    return await getSignedUrl(
      client,
      new GetObjectCommand({
        Bucket: process.env.R2_BUCKET_NAME,
        Key: key.replace(/\\/g, "/"),
      }),
      { expiresIn }
    );
  } catch (err) {
    console.error("[R2] Failed to generate presigned URL:", key, err);
    return "";
  }
};

// ─── Uploader Config Interface ──────────────────────────────────────────────────
export interface CentralUploaderConfig {
  getDestination: (req: Request, file: any) => string;
  getFilename: (req: Request, file: any) => string;
  allowedMimeTypes: Set<string>;
  allowedExtensions: Set<string>;
  maxSize: number;
}

// ─── Local Disk Storage Factory ────────────────────────────────────────────────
const localDiskStorage = (
  getDest: (req: Request, file: any) => string,
  getFilename: (req: Request, file: any) => string
) => {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = getDest(req, file);
      fs.mkdirSync(dest, { recursive: true });
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      cb(null, getFilename(req, file));
    },
  });
};

// ─── Factory: createDynamicUploader ───────────────────────────────────────────
export const createDynamicUploader = (config: CentralUploaderConfig) => {
  const fileFilter = (req: Request, file: any, cb: any) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mimeOk = config.allowedMimeTypes.has(file.mimetype);
    const extOk = config.allowedExtensions.has(ext);

    if (mimeOk && extOk) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type for "${file.fieldname}".`));
    }
  };

  const localMulter = multer({
    storage: localDiskStorage(config.getDestination, config.getFilename),
    fileFilter,
    limits: { fileSize: config.maxSize },
  });

  const r2Multer = multer({
    storage: multer.memoryStorage(),
    fileFilter,
    limits: { fileSize: config.maxSize },
  });

  const uploadFilesToR2 = async (req: Request) => {
    if (!isR2Enabled()) return;

    const filesToUpload: any[] = [];
    if (req.file) {
      filesToUpload.push({ file: req.file });
    }
    if (req.files) {
      if (Array.isArray(req.files)) {
        req.files.forEach((f) => filesToUpload.push({ file: f }));
      } else {
        Object.values(req.files).forEach((arr) => {
          arr.forEach((f) => filesToUpload.push({ file: f }));
        });
      }
    }

    // Dynamic mapping and parallel processing using Promise.all
    const uploadPromises = filesToUpload.map(async (item) => {
      const { file } = item;
      const destination = config.getDestination(req, file);
      const filename = config.getFilename(req, file);
      let key = path.join(destination, filename);

      if (path.isAbsolute(key)) {
        key = path.relative(process.cwd(), key);
      }
      key = key.replace(/\\/g, "/");

      // Upload buffers simultaneously
      await uploadToR2(file.buffer, key, file.mimetype);

      // Mutate object parameters seamlessly
      file.filename = filename;
      file.destination = destination;
      file.path = key;
    });

    await Promise.all(uploadPromises);
  };

  return {
    single: (fieldName: string) => {
      return (req: Request, res: Response, next: NextFunction) => {
        if (isR2Enabled()) {
          r2Multer.single(fieldName)(req, res, async (err) => {
            if (err) return next(err);
            try {
              await uploadFilesToR2(req);
              next();
            } catch (r2Err) {
              next(r2Err);
            }
          });
        } else {
          localMulter.single(fieldName)(req, res, next);
        }
      };
    },

    any: () => {
      return (req: Request, res: Response, next: NextFunction) => {
        if (isR2Enabled()) {
          r2Multer.any()(req, res, async (err) => {
            if (err) return next(err);
            try {
              await uploadFilesToR2(req);
              next();
            } catch (r2Err) {
              next(r2Err);
            }
          });
        } else {
          localMulter.any()(req, res, next);
        }
      };
    },

    fields: (fields: multer.Field[]) => {
      return (req: Request, res: Response, next: NextFunction) => {
        if (isR2Enabled()) {
          r2Multer.fields(fields)(req, res, async (err) => {
            if (err) return next(err);
            try {
              await uploadFilesToR2(req);
              next();
            } catch (r2Err) {
              next(r2Err);
            }
          });
        } else {
          localMulter.fields(fields)(req, res, next);
        }
      };
    },
  };
};

// ─── Universal Deletion Helper ────────────────────────────────────────────────
export const deleteFile = async (filePath: string): Promise<void> => {
  try {
    const absolutePath = path.isAbsolute(filePath)
      ? filePath
      : path.join(process.cwd(), filePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  } catch (err) {
    console.error("[Uploader] Failed to delete local file:", filePath, err);
  }

  if (isR2Enabled()) {
    let key = filePath;
    if (path.isAbsolute(key)) {
      key = path.relative(process.cwd(), key);
    }
    key = key.replace(/\\/g, "/").replace(/^\//, "");
    await deleteFromR2(key);
  }
};

// ─── R2 Static Serving Redirect Middleware ────────────────────────────────────
export const r2ServeMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<any> => {
  // Remove leading slash to prevent path.join errors on Windows/Linux systems
  const cleanPath = req.path.replace(/^\//, "");
  const localPath = path.join(process.cwd(), "uploads", cleanPath);

  if (fs.existsSync(localPath)) {
    return next();
  }

  if (isR2Enabled()) {
    let key = path.join("uploads", cleanPath);
    if (path.isAbsolute(key)) {
      key = path.relative(process.cwd(), key);
    }
    key = key.replace(/\\/g, "/");
    try {
      const presignedUrl = await getR2PresignedUrl(key);
      if (presignedUrl) {
        res.writeHead(302, { Location: presignedUrl });
        return res.end();
      }
    } catch (err) {
      console.error("[R2 Serve] Error generating presigned URL:", err);
    }
  }

  next();
};
// 
