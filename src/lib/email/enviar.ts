import type { Resumo } from "../resumo";

export function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function htmlDoResumo(resumo: Resumo, urlApp: string): string {
  return `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#0f172a;max-width:600px;margin:auto;padding:16px">
<div style="white-space:pre-wrap;line-height:1.5">${escapar(resumo.texto)}</div>
<p style="margin-top:24px"><a href="${escapar(urlApp)}/minhas" style="background:#4f46e5;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Abrir minhas programações</a></p>
<p style="color:#64748b;font-size:12px;margin-top:24px">7Líder</p>
</body></html>`;
}

/** Envia pelo Resend (https://resend.com/docs/api-reference/emails/send-email). */
export async function enviarEmail(para: string, assunto: string, html: string, texto: string, responderPara?: string[]) {
  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_REMETENTE,
      to: [para],
      subject: assunto,
      html,
      text: texto,
      ...(responderPara?.length ? { reply_to: responderPara } : {}),
    }),
  });
  if (!resposta.ok) throw new Error(`Resend ${resposta.status}: ${await resposta.text()}`);
}

/** E-mail só funciona com a chave do Resend e o remetente configurados no servidor. */
export function emailAtivo(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_REMETENTE);
}

/** Aviso curto da escala (você está na escala / lembrete da véspera) com um botão. */
export function htmlAvisoEscala(opcoes: { titulo: string; corpo: string; botao: string; link: string; rodape: string }): string {
  const { titulo, corpo, botao, link, rodape } = opcoes;
  return `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;color:#0f172a">
<div style="max-width:520px;margin:auto;padding:24px 16px">
<p style="margin:0 0 16px;font-weight:700;font-size:16px"><span style="color:#4338ca">7</span>Líder</p>
<div style="background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:20px">
<h1 style="margin:0 0 8px;font-size:18px">${escapar(titulo)}</h1>
<p style="margin:0 0 20px;line-height:1.5;color:#334155">${escapar(corpo)}</p>
<a href="${escapar(link)}" style="display:inline-block;background:#4f46e5;color:#fff;padding:11px 18px;border-radius:10px;text-decoration:none;font-weight:600">${escapar(botao)}</a>
</div>
<p style="color:#94a3b8;font-size:12px;line-height:1.4;margin-top:16px">${escapar(rodape)}</p>
</div></body></html>`;
}
