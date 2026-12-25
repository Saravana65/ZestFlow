import { Platform } from 'react-native';

export const hostedWeb = Platform.OS === 'web' && !__DEV__;
export const publicDemo = hostedWeb &&
  process.env.EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE?.trim().toLowerCase() !== 'connected';
