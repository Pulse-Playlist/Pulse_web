export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

// Public Firebase web configuration for PULSE (access control is enforced by Firestore Security Rules)
export const DEFAULT_FIREBASE_CONFIG: FirebasePublicConfig = {
  apiKey: 'AIzaSyDDq2C53a2bZ5Que_gBh4BEWvwv1J0zX60',
  authDomain: 'pulse-763f9.firebaseapp.com',
  projectId: 'pulse-763f9',
  storageBucket: 'pulse-763f9.firebasestorage.app',
  messagingSenderId: '798973120629',
  appId: '1:798973120629:web:5c141044e44d763e6a283c',
  measurementId: 'G-QG63N1KFRV',
};

export function getFirebaseConfig(): FirebasePublicConfig {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || DEFAULT_FIREBASE_CONFIG.apiKey,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || DEFAULT_FIREBASE_CONFIG.authDomain,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || DEFAULT_FIREBASE_CONFIG.projectId,
    storageBucket:
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || DEFAULT_FIREBASE_CONFIG.storageBucket,
    messagingSenderId:
      process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||
      DEFAULT_FIREBASE_CONFIG.messagingSenderId,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || DEFAULT_FIREBASE_CONFIG.appId,
    measurementId:
      process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || DEFAULT_FIREBASE_CONFIG.measurementId,
  };
}

export function getFirestoreRestBase(config: FirebasePublicConfig = getFirebaseConfig()): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(config.projectId)}/databases/(default)/documents`;
}
