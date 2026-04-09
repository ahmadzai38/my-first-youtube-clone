import * as functions from "firebase-functions/v1";
import {initializeApp, getApps} from "firebase-admin/app";
import {getFirestore} from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import {Storage} from "@google-cloud/storage";
import {onCall, HttpsError} from "firebase-functions/v2/https";

const rawVideoBucketName = "hamid-yt-raw-videos";
const videoCollectionId = "videos";


export interface Video {
  id?: string,
  uid?: string,
  filename?: string,
  status?: "processing" | "processed",
  title?: string,
  description?: string
}
export const createUser = functions.auth.user().onCreate(async (user) => {
  // 1. Lazy Initialization: Only initialize if it hasn't been done yet
  if (getApps().length === 0) {
    initializeApp();
  }

  const firestore = getFirestore();
  const userInfo = {
    uid: user.uid,
    email: user.email ?? null,
    photoUrl: user.photoURL ?? null,
  };

  await firestore.collection("users").doc(user.uid).set(userInfo);
  logger.info(`User Created: ${JSON.stringify(userInfo)}`);
  return;
});

export const generateUploadUrl = onCall({maxInstances: 1}, async (request) => {
  // 2. Lazy Initialization: Only initialize if it hasn't been done yet
  if (getApps().length === 0) {
    initializeApp();
  }

  const storage = new Storage();
  if (!request.auth) {
    throw new HttpsError(
      "failed-precondition",
      "The function must be called while authenticated."
    );
  }
  if (!request.data?.fileExtension) {
    throw new HttpsError(
      "invalid-argument",
      "You must provide a valid fileExtension."
    );
  }

  const auth = request.auth;
  const data = request.data;
  const bucket = storage.bucket(rawVideoBucketName);

  const fileName = `${auth.uid}-${Date.now()}.${data.fileExtension}`;

  const [url] = await bucket.file(fileName).getSignedUrl({
    version: "v4",
    action: "write",
    expires: Date.now() + 15 * 60 * 1000,
  });

  return {url, fileName};
});

export const getVideos = onCall({maxInstances: 1}, async () => {
  if (getApps().length === 0) {
    initializeApp();
  }
  const firestore = getFirestore();
  const querySnapshot =
    await firestore.collection(videoCollectionId).limit(10).get();
  return querySnapshot.docs.map((doc) => doc.data());
});
