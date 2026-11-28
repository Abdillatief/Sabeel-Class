import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sabeel.sabeelclass',
  appName: 'Sabeel Class',
  webDir: 'dist',
  plugins: {
    // The Firebase Authentication plugin only creates a provider's
    // native handler when the provider is listed here. Without
    // "google.com" the Google handler stays null and every Google
    // sign-in call throws a NullPointerException before any Google
    // screen can open (that was the v1.0.1–v1.0.3 sign-in bug).
    FirebaseAuthentication: {
      skipNativeAuth: false,
      providers: ['google.com'],
    },
  },
};

export default config;
