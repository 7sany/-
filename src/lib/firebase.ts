import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function extractFriendlyErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('Quota exceeded')) {
    return 'تم الوصول للحد اليومي المجاني لقاعدة البيانات. يُعاد تفعيل الحد تلقائياً اليوم التالي.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'لا تملك صلاحية التعديل. تأكد من تسجيل الدخول بحساب الإدارة المعتمد.';
  }
  if (raw.includes('unauthorized-domain')) {
    return 'هذا الرابط غير مضاف في إعدادات Firebase (Authorized domains). أضف safir-visa.vercel.app ثم أعد المحاولة.';
  }
  if (raw.includes('popup-blocked')) {
    return 'المتصفح منع نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة (Pop-ups) أو افتح الرابط في Chrome / Safari.';
  }
  if (raw.includes('operation-not-allowed')) {
    return 'تسجيل الدخول بـ Google غير مفعّل في إعدادات Firebase Authentication.';
  }
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.';
  }
  if (raw.includes('network-request-failed') || raw.includes('offline')) {
    return 'تعذّر الاتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى.';
  }
  const codeMatch = raw.match(/auth\/[a-z0-9-]+/i);
  if (codeMatch) {
    return `تعذّر تسجيل الدخول (${codeMatch[0]}). يرجى المحاولة مرة أخرى.`;
  }
  return 'حدث خطأ أثناء تنفيذ العملية. يرجى المحاولة مرة أخرى.';
}

export async function signInAdminWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAdmin() {
  return signOut(auth);
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
