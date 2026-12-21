/**
 * Provai e Vede: o vídeo oficial de cada sábado vem do canal do YouTube
 * "Provai e Vede | Oficial". O título traz o sábado, por exemplo
 * "Preciosa Palavra | Provai e Vede  2027 (02/Jan)". As versões em Libras
 * ficam de fora.
 */
export const CANAL_PROVAI = "UCR5me469JF9P-ZkOG3TkPmg";
export const FEED_PROVAI = `https://www.youtube.com/feeds/videos.xml?channel_id=${CANAL_PROVAI}`;
export const PAGINA_PROVAI = `https://www.youtube.com/channel/${CANAL_PROVAI}/videos`;

export interface VideoProvai {
  data: string; // yyyy-MM-dd (sábado)
  video_id: string;
  titulo: string; // só o nome do episódio
}

const MESES: Record<string, number> = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;

/** Lê o sábado e o nome do episódio do título do vídeo; null se não for um Provai e Vede principal. */
export function lerTituloProvai(titulo: string): { data: string; titulo: string } | null {
  if (/libras/i.test(titulo)) return null;
  const m = /Provai e Vede\s+(\d{4})\s*\((\d{1,2})\/([A-Za-zç]{3})\w*\)/i.exec(titulo);
  if (!m) return null;
  const mes = MESES[m[3].toLowerCase()];
  const dia = Number(m[2]);
  if (!mes || dia < 1 || dia > 31) return null;
  const data = `${m[1]}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
  const d = new Date(`${data}T12:00:00Z`);
  if (d.getUTCDate() !== dia) return null; // 31/Fev etc.
  const nome = titulo.split("|")[0].trim();
  return { data, titulo: (nome || "Provai e Vede").slice(0, 200) };
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decodificar = (t: string) =>
  t.replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (e, c: string) =>
    c[0] === "#" ? String.fromCodePoint(c[1].toLowerCase() === "x" ? parseInt(c.slice(2), 16) : Number(c.slice(1))) : (ENTIDADES[c] ?? e),
  );

function montar(pares: { id: string; titulo: string }[]): VideoProvai[] {
  const saida = new Map<string, VideoProvai>();
  for (const { id, titulo } of pares) {
    const lido = ID_VIDEO.test(id) ? lerTituloProvai(titulo) : null;
    if (lido && !saida.has(lido.data)) saida.set(lido.data, { data: lido.data, video_id: id, titulo: lido.titulo });
  }
  return [...saida.values()];
}

/** Vídeos do feed RSS do canal (os 15 mais recentes). */
export function videosDoFeed(xml: string): VideoProvai[] {
  const pares = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].flatMap(([, e]) => {
    const id = /<yt:videoId>([^<]+)<\/yt:videoId>/.exec(e)?.[1];
    const titulo = /<title>([^<]*)<\/title>/.exec(e)?.[1];
    return id && titulo ? [{ id, titulo: decodificar(titulo) }] : [];
  });
  return montar(pares);
}

/** Vídeos da página "Vídeos" do canal (os ~30 mais recentes), lidos do ytInitialData. */
export function videosDaPagina(html: string): VideoProvai[] {
  const m = /var ytInitialData = (\{[\s\S]*?\});<\/script>/.exec(html);
  if (!m) return [];
  let dados: unknown;
  try {
    dados = JSON.parse(m[1]);
  } catch {
    return [];
  }
  const pares: { id: string; titulo: string }[] = [];
  const andar = (o: unknown) => {
    if (Array.isArray(o)) return o.forEach(andar);
    if (!o || typeof o !== "object") return;
    const r = o as Record<string, unknown>;
    const v = r.lockupViewModel as { contentId?: string; metadata?: { lockupMetadataViewModel?: { title?: { content?: string } } } } | undefined;
    const titulo = v?.metadata?.lockupMetadataViewModel?.title?.content;
    if (v?.contentId && titulo) pares.push({ id: v.contentId, titulo });
    Object.values(r).forEach(andar);
  };
  andar(dados);
  return montar(pares);
}

/** Capa do vídeo (servida pelo YouTube). */
export const capaProvai = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
export const linkProvai = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
