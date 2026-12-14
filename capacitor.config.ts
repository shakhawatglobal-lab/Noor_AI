import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.qalb.companion',
  appName: 'QALB',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'qalb',
  },
  ios: {
    path: 'ios',
    scheme: 'QALB',
    contentInset: 'automatic',
  },
  android: {
    path: 'android',
    allowMixedContent: false,
  },
};

export default config;
