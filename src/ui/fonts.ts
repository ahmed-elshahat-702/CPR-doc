import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';

import { fontNames } from './theme';

export const fontAssets = {
  [fontNames.regular]: IBMPlexSansArabic_400Regular,
  [fontNames.semiBold]: IBMPlexSansArabic_600SemiBold,
  [fontNames.bold]: IBMPlexSansArabic_700Bold,
};
