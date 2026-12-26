import info from '../../privacidad.json';

/**
 * Textos de «Privacidad y tus datos» (0.66). Están en privacidad.json porque la página de
 * descarga enseña los mismos. Lenguaje claro (RGPD arts. 12–14); el detalle técnico, en
 * docs/cumplimiento.md.
 */
export const PRIVACY_INTRO: string = info.intro;
export const PRIVACY_INFO: { label: string; value: string; detail: string }[] = info.items;
