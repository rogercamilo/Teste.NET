import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/structured-data";

// Áreas autenticadas / não-indexáveis. O proxy já protege via redirect, mas
// manter fora do crawl economiza budget do Googlebot e evita que URLs internas
// apareçam na SERP.
const AREAS_PRIVADAS = [
  "/api/",
  "/portal",
  "/dashboard",
  "/formandos",
  "/formacoes",
  "/grupos-formacao",
  "/grades",
  "/planos",
  "/agenda",
  "/comentarios",
  "/documentos",
  "/vocacional",
  "/vitrine",
  "/jornada-vocacional",
  "/livro-registro",
  "/livro-promessas",
  "/configuracoes",
  "/super-admin",
  "/onboarding",
  "/viewer",
  "/rsvp",
  "/materiais/", // páginas de fluxo de lead (obrigado/descadastro) — noindex
];

// Bots de IA de TREINO/SCRAPING (coletam o conteúdo para treinar modelos ou
// clonar o site). Bloqueados integralmente — não queremos nosso conteúdo em
// datasets de treinamento. NÃO incluímos aqui os bots de BUSCA/citação
// (OAI-SearchBot, Claude-SearchBot, PerplexityBot etc.): esses caem na regra
// "*" e continuam vendo a área de marketing, porque geram tráfego/leads.
// A Cloudflare ("AI Crawler and Agent access policies" + AI Labyrinth) faz o
// bloqueio na borda; este robots.txt é a camada declarativa/legal que pega os
// bots que respeitam o padrão e dá base aos Termos de Uso.
const AI_TRAINING_BOTS = [
  "GPTBot", // OpenAI — treino
  "ChatGPT-User", // OpenAI — agente a pedido do usuário
  "OAI-SearchBot?", // (não usado — SearchBot fica liberado; ver nota acima)
  "ClaudeBot", // Anthropic — treino
  "anthropic-ai",
  "Claude-Web",
  "CCBot", // Common Crawl (alimenta vários treinos)
  "Google-Extended", // Gemini/Vertex — treino (não afeta o Googlebot de busca)
  "Applebot-Extended", // Apple — treino
  "Bytespider", // ByteDance/TikTok
  "Meta-ExternalAgent", // Meta — treino
  "FacebookBot",
  "Amazonbot",
  "cohere-ai",
  "cohere-training-data-crawler",
  "Diffbot",
  "Omgilibot",
  "Omgili",
  "ImagesiftBot",
  "Timpibot",
  "YouBot",
  "AI2Bot",
  "PanguBot",
  "Webzio-Extended",
  "DuckAssistBot",
  "PerplexityBot", // Perplexity (mantido bloqueado: histórico de ignorar robots)
  "Perplexity-User",
].filter((ua) => !ua.endsWith("?"));

// robots.txt gerado pelo Next.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Crawlers gerais (Googlebot, Bingbot, bots de busca de IA não nomeados):
      // liberam o marketing, barram as áreas privadas.
      {
        userAgent: "*",
        allow: "/",
        disallow: AREAS_PRIVADAS,
      },
      // Bots de treino/scraping de IA: bloqueio total.
      {
        userAgent: AI_TRAINING_BOTS,
        disallow: "/",
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
