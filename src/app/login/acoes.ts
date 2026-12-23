"use server";

import { createClient } from "@supabase/supabase-js";
import { emailAtivo, enviarEmail, htmlAvisoEscala } from "@/lib/email/enviar";
import { supabaseAdmin } from "@/lib/supabase/servidor";
import { URL_SITE } from "@/lib/url";

/**
 * "Esqueci minha senha": manda um link para criar uma senha nova
 * (/definir-senha). A resposta é a mesma exista ou não a conta, para não
 * revelar quais e-mails estão cadastrados. Com o Resend configurado, o
 * e-mail sai pelo 7Líder; sem ele, pelo envio do próprio Supabase.
 */
export async function pedirNovaSenha(emailBruto: string): Promise<{ erro?: string }> {
  const email = emailBruto.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erro: "Digite um e-mail válido." };

  const admin = supabaseAdmin();
  const { data: perfil } = await admin.from("perfis").select("id, nome").ilike("email", email.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
  if (!perfil) return {}; // sem conta: mesma resposta

  if (emailAtivo()) {
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
    if (error || !data.properties?.hashed_token) {
      console.error("Esqueci a senha: falha ao gerar o link", error);
      return { erro: "Não foi possível enviar agora. Tente de novo em alguns minutos." };
    }
    const link = `${URL_SITE}/definir-senha?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`;
    const corpo = "Recebemos um pedido para criar uma senha nova no 7Líder. Toque no botão para escolher a sua senha.";
    const rodape = "Se não foi você, ignore este e-mail: sua senha continua a mesma. O link vale por pouco tempo.";
    try {
      await enviarEmail(
        email,
        "Criar uma senha nova no 7Líder",
        htmlAvisoEscala({ titulo: "Senha nova", corpo, botao: "Criar senha nova", link, rodape }),
        `${corpo}\n\n${link}\n\n${rodape}`,
      );
      return {};
    } catch (e) {
      console.error("Esqueci a senha: falha no envio pelo Resend", e);
      // cai para o envio do Supabase abaixo
    }
  }

  // Envio do Supabase: o link volta para /definir-senha com a sessão no endereço.
  const publico = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  const { error } = await publico.auth.resetPasswordForEmail(email, { redirectTo: `${URL_SITE}/definir-senha?type=recovery` });
  if (error) {
    console.error("Esqueci a senha: falha no envio pelo Supabase", error);
    if (/rate|limit|seconds/i.test(error.message)) return { erro: "Muitos pedidos seguidos. Espere alguns minutos e tente de novo." };
    return { erro: "Não foi possível enviar agora. Tente de novo em alguns minutos." };
  }
  return {};
}
