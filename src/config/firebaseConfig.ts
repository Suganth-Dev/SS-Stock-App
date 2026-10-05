/**
 * Firebase Project Configuration for SS-Stock.
 *
 * To connect to your Firebase project:
 * 1. Go to https://console.firebase.google.com/
 * 2. Open Project settings -> General -> "Your apps" -> Web app (or Android app)
 * 3. Copy the config values and paste them below.
 * 4. Enable Google Sign-In in Firebase Authentication -> Sign-in method.
 * 5. Create a Firebase Realtime Database in Build -> Realtime Database.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyCy8ZD_bsb4pVkoGN0YskBrjh7aSWT_Oyw',
  authDomain: 'ss-stock-9be05.firebaseapp.com',
  databaseURL: 'https://ss-stock-9be05-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'ss-stock-9be05',
  storageBucket: 'ss-stock-9be05.firebasestorage.app',
  messagingSenderId: '411323985010',
  appId: '1:411323985010:android:8105b5e25ac093e07da6eb',
};

/**
 * Returns true if the user has replaced placeholder credentials with their actual Firebase project values.
 */
export function isFirebaseConfigured(): boolean {
  return (
    Boolean(firebaseConfig.apiKey) &&
    firebaseConfig.apiKey !== 'YOUR_FIREBASE_API_KEY' &&
    Boolean(firebaseConfig.databaseURL) &&
    !firebaseConfig.databaseURL.includes('YOUR_PROJECT_ID')
  );
}

/**
 * Administrator contact details shown to users on the Activation Screen.
 */
export const adminContactConfig = {
  name: 'SS-Stock Admin Support',
  whatsappNumber: '+919876543210', // Replace with your WhatsApp phone number with country code (e.g. +91...)
  whatsappMessage: 'Hello Admin, I have installed SS-Stock and need an activation code for my account:',
};

export function getAdminWhatsAppNumber(): string {
  return adminContactConfig.whatsappNumber;
}

