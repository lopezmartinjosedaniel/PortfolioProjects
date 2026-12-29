import Constants from 'expo-constants';

/** «Hogarín Dev» (app.config.js, HOGARIN_VARIANT=dev): la app de pruebas de develop. */
export const IS_DEV_VARIANT =
  (Constants.expoConfig?.extra as { variant?: string } | undefined)?.variant === 'dev';

/**
 * Página de descarga (GitHub Pages, la genera la CI con `descarga/generar.mjs`). La de Hogarín Dev
 * está en `develop/`: ahí mira si hay versión nueva y ahí llevan sus invitaciones.
 */
export const DOWNLOAD_PAGE = `https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/${
  IS_DEV_VARIANT ? 'develop/' : ''
}`;
