import { describe, expect, it } from "vitest";
import { lerTituloProvai, videosDaPagina, videosDoFeed } from "../provai";

describe("lerTituloProvai", () => {
  it("lê o sábado e o nome do episódio", () => {
    expect(lerTituloProvai("Preciosa Palavra | Provai e Vede  2027 (02/Jan)")).toEqual({ data: "2027-01-02", titulo: "Preciosa Palavra" });
    expect(lerTituloProvai("Match point | Provai e Vede 2026 (01/Ago)")).toEqual({ data: "2026-08-01", titulo: "Match point" });
  });
  it("ignora Libras, outros vídeos e datas impossíveis", () => {
    expect(lerTituloProvai("O valor de cada centavo | Provai e Vede  2026 (12/Dez) - Libras")).toBeNull();
    expect(lerTituloProvai("Bastidores do programa")).toBeNull();
    expect(lerTituloProvai("X | Provai e Vede 2027 (31/Fev)")).toBeNull();
  });
});

describe("videosDoFeed", () => {
  it("extrai do RSS, decodifica entidades e fica com o principal", () => {
    const xml = `<feed>
<entry><yt:videoId>cqaNZlkyIEU</yt:videoId><title>Nem só | Provai e Vede  2026 (26/Dez) - Libras</title></entry>
<entry><yt:videoId>tAuVcBTnzHg</yt:videoId><title>Nem só de pão &amp; palavra | Provai e Vede  2026 (26/Dez)</title></entry>
<entry><yt:videoId>xx</yt:videoId><title>Y | Provai e Vede 2026 (19/Dez)</title></entry>
</feed>`;
    expect(videosDoFeed(xml)).toEqual([{ data: "2026-12-26", video_id: "tAuVcBTnzHg", titulo: "Nem só de pão & palavra" }]);
  });
});

describe("videosDaPagina", () => {
  it("lê os vídeos do ytInitialData da página do canal", () => {
    const dados = {
      contents: [
        { lockupViewModel: { contentId: "uZ_fXeFY1BI", metadata: { lockupMetadataViewModel: { title: { content: "Preciosa Palavra | Provai e Vede  2027 (02/Jan)" } } } } },
        { lockupViewModel: { contentId: "mWybTqpONPY", metadata: { lockupMetadataViewModel: { title: { content: "O filho da felicidade | Provai e Vede  2027 (09/Jan)" } } } } },
      ],
    };
    const html = `<script>var ytInitialData = ${JSON.stringify(dados)};</script>`;
    expect(videosDaPagina(html).map((v) => v.data)).toEqual(["2027-01-02", "2027-01-09"]);
    expect(videosDaPagina("<html></html>")).toEqual([]);
  });
});
