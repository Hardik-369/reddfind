import { initializeApp } from 'firebase/app';
import { doc, getDocFromServer, getFirestore, type Firestore } from 'firebase/firestore';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  };
}

interface FirebaseAppletConfig {
  projectId?: string;
  appId?: string;
  apiKey?: string;
  authDomain?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

const localConfigModules = import.meta.glob<{ default?: FirebaseAppletConfig }>(
  '../../firebase-applet-config.json',
  { eager: true }
);
const localModule = Object.values(localConfigModules)[0];
const localConfig: FirebaseAppletConfig = localModule?.default ?? (localModule as FirebaseAppletConfig) ?? {};

const envApiKey = import.meta.env.VITE_FIREBASE_API_KEY?.trim();
const envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim();

const resolvedConfig: FirebaseAppletConfig =
  envApiKey && envProjectId
    ? {
        apiKey: envApiKey,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || undefined,
        projectId: envProjectId,
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
        appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || undefined,
        firestoreDatabaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID?.trim() || undefined,
      }
    : localConfig;

const hasValidConfig = Boolean(resolvedConfig.apiKey && resolvedConfig.projectId);
const app = hasValidConfig ? initializeApp(resolvedConfig) : null;

export const db: Firestore | null = app
  ? resolvedConfig.firestoreDatabaseId
    ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
    : getFirestore(app)
  : null;

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: null,
      email: null,
      emailVerified: null,
      isAnonymous: null,
      tenantId: null,
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    // Permission-denied is expected when client rules are locked to server-only collections.
  }
}
