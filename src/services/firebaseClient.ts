import { firebaseConfig, isFirebaseConfigured } from '../config/firebaseConfig';

export interface FirebaseAuthSession {
  uid: string;
  email: string;
  idToken: string;
  refreshToken?: string;
  expiresIn?: string;
}

/**
 * Exchanges Google OAuth idToken for a Firebase Auth session (UID + Firebase ID token).
 * Uses the official Google Identity Toolkit REST API endpoint.
 */
export async function signInWithGoogleIdToken(googleIdToken: string): Promise<FirebaseAuthSession> {
  if (!isFirebaseConfigured()) {
    console.warn('[FirebaseAuth] Firebase credentials not configured; using offline demo session.');
    return {
      uid: 'demo_user_uid',
      email: 'demo@ss-stock.com',
      idToken: 'mock_token',
    };
  }

  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${firebaseConfig.apiKey}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      postBody: `id_token=${googleIdToken}&providerId=google.com`,
      requestUri: 'http://localhost',
      returnSecureToken: true,
      returnIdpCredential: true,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Firebase Auth failed (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  return {
    uid: data.localId,
    email: data.email,
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresIn: data.expiresIn,
  };
}

/**
 * Firebase Realtime Database REST API helper.
 */
export const firebaseRtdb = {
  async get<T>(path: string, authToken?: string): Promise<T | null> {
    if (!isFirebaseConfigured()) return null;

    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
    const url = `${firebaseConfig.databaseURL.replace(/\/$/, '')}/${cleanPath}.json${authQuery}`;

    const res = await fetch(url, { method: 'GET' });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`RTDB GET /${cleanPath} failed (${res.status})`);
    }
    return res.json();
  },

  async put<T>(path: string, data: T, authToken?: string): Promise<T> {
    if (!isFirebaseConfigured()) return data;

    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
    const url = `${firebaseConfig.databaseURL.replace(/\/$/, '')}/${cleanPath}.json${authQuery}`;

    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      throw new Error(`RTDB PUT /${cleanPath} failed (${res.status})`);
    }
    return res.json();
  },

  async patch<T extends object>(path: string, data: T, authToken?: string): Promise<T> {
    if (!isFirebaseConfigured()) return data;

    const cleanPath = path.startsWith('/') ? path.slice(1) : path;
    const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : '';
    const url = `${firebaseConfig.databaseURL.replace(/\/$/, '')}/${cleanPath}.json${authQuery}`;

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      throw new Error(`RTDB PATCH /${cleanPath} failed (${res.status})`);
    }
    return res.json();
  },
};
