/**
 * Horário do pôr do sol (algoritmo simplificado da NOAA, erro de ~1-2 min).
 * Devolve os minutos do dia no horário local (Brasília = UTC-3, sem horário
 * de verão). Padrão: Londrina-PR.
 */
export const LONDRINA = { lat: -23.3045, lon: -51.1696 };

export function porDoSol(dataISO: string, local = LONDRINA, fusoHoras = -3): number {
  const [a, m, d] = dataISO.split("-").map(Number);
  const inicioAno = Date.UTC(a, 0, 1);
  const diaDoAno = Math.floor((Date.UTC(a, m - 1, d) - inicioAno) / 86_400_000) + 1;
  const g = ((2 * Math.PI) / 365) * (diaDoAno - 1);
  const equacaoTempo =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const declinacao =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const lat = (local.lat * Math.PI) / 180;
  const zenite = (90.833 * Math.PI) / 180;
  const anguloHorario = Math.acos(Math.cos(zenite) / (Math.cos(lat) * Math.cos(declinacao)) - Math.tan(lat) * Math.tan(declinacao));
  const utc = 720 - 4 * (local.lon - (anguloHorario * 180) / Math.PI) - equacaoTempo;
  return Math.round(utc + fusoHoras * 60);
}
