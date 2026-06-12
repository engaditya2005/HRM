import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(__dirname, "../../.env") });

const run = async () => {
  console.log("R2_ACCESS_KEY_ID:", process.env.R2_ACCESS_KEY_ID);
  console.log("R2_SECRET_ACCESS_KEY:", process.env.R2_SECRET_ACCESS_KEY ? "Loaded (hidden)" : "Not loaded");
  console.log("R2_ENDPOINT:", process.env.R2_ENDPOINT);
  console.log("R2_BUCKET_NAME:", process.env.R2_BUCKET_NAME);

  if (!process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY || !process.env.R2_ENDPOINT || !process.env.R2_BUCKET_NAME) {
    console.error("Missing R2 credentials in .env file.");
    return;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });

  try {
    const response = await client.send(
      new ListObjectsV2Command({
        Bucket: process.env.R2_BUCKET_NAME,
      })
    );
    console.log("Success! Objects in bucket:");
    if (!response.Contents || response.Contents.length === 0) {
      console.log("No objects found (bucket is empty).");
    } else {
      response.Contents.forEach((obj) => {
        console.log(`- Key: ${obj.Key} (Size: ${obj.Size} bytes)`);
      });
    }
  } catch (err) {
    console.error("Error connecting to R2:", err);
  }
};

run();
