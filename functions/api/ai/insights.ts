// Cloudflare Pages Function for AI Insights
export async function onRequestPost(context: {
  request: Request;
  env: {
    GEMINI_API_KEY?: string;
    VITE_SUPABASE_URL?: string;
    VITE_SUPABASE_ANON_KEY?: string;
  };
}) {
  try {
    const apiKey = context.env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: "Serviço de Inteligência Artificial indisponível no momento (chave de API GEMINI_API_KEY não configurada no Cloudflare).",
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    const reqBody = await context.request.json() as any;
    const { products, sales, currentSession } = reqBody;

    // Build prompt exactly as the server.ts does
    const prompt = `
      Você é um consultor empresarial mestre e auditor de varejo e alimentação (foco em lanchonetes e livrarias/cafeterias).
      Analise os seguintes dados reais do estabelecimento:

      PRODUTOS EM ESTOQUE:
      ${JSON.stringify(
        products?.map((p: any) => ({
          name: p.name,
          category: p.category,
          cost: p.cost_price,
          price: p.sale_price,
          qty: p.stock_quantity,
          min_qty: p.min_stock_level,
        })) || []
      )}

      ÚLTIMAS VENDAS:
      ${JSON.stringify(
        sales?.slice(0, 30).map((s: any) => ({
          total: s.total_amount,
          method: s.payment_method,
          date: s.created_at,
          items: s.items?.map((i: any) => `${i.product_name} (x${i.quantity})`),
        })) || []
      )}

      SESSÃO DE CAIXA ATUAL:
      ${JSON.stringify(currentSession || "Nenhuma sessão ativa")}

      Gere uma análise diagnóstica extremamente profissional e acionável. Destaque alertas críticos, projeções, sugestões inteligentes de precificação, ideias promocionais criativas e uma lista concreta de próximos passos táticos.
    `;

    // Make direct HTTP REST request to Gemini API (fully compatible with Cloudflare Workers/Pages)
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`;

    const geminiPayload = {
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ],
      systemInstruction: {
        parts: [
          {
            text: "Você é um consultor de negócios sênior focado em eficiência tática, lucratividade e gestão de estoque de lanchonetes e livrarias.",
          },
        ],
      },
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            executiveSummary: {
              type: "STRING",
              description: "Resumo executivo profissional de 3 a 4 frases avaliando a saúde financeira do negócio e comportamento do cliente.",
            },
            alerts: {
              type: "ARRAY",
              items: { type: "STRING" },
              description: "Alertas críticos importantes, tais como estoque de segurança violado, margens de lucro espremidas, ou problemas de fechamento.",
            },
            salesProjections: {
              type: "STRING",
              description: "Análise preditiva do volume de vendas, tendências de métodos de pagamento preferidos e horário de pico.",
            },
            pricingSuggestions: {
              type: "ARRAY",
              description: "Sugestões específicas de reajuste ou refinamento de preço para produtos específicos.",
              items: {
                type: "OBJECT",
                properties: {
                  productName: { type: "STRING" },
                  currentPrice: { type: "NUMBER" },
                  suggestedPrice: { type: "NUMBER" },
                  reason: { type: "STRING", description: "Explicação econômica de custo/venda para apoiar o aumento/ajuste." },
                },
                required: ["productName", "currentPrice", "suggestedPrice", "reason"],
              },
            },
            promotionalIdeas: {
              type: "ARRAY",
              description: "Combos promocionais ou ideias de queima de estoque para produtos estagnados ou de alta margem.",
              items: {
                type: "OBJECT",
                properties: {
                  title: { type: "STRING" },
                  description: { type: "STRING" },
                  expectedBenefit: { type: "STRING" },
                },
                required: ["title", "description", "expectedBenefit"],
              },
            },
            actionSteps: {
              type: "ARRAY",
              items: { type: "STRING" },
              description: "Lista de 4 a 5 ações concretas urgentes a serem realizadas no PDV ou no controle de estoque nas próximas 24 horas.",
            },
          },
          required: [
            "executiveSummary",
            "alerts",
            "salesProjections",
            "pricingSuggestions",
            "promotionalIdeas",
            "actionSteps",
          ],
        },
      },
    };

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(geminiPayload),
    });

    if (!response.ok) {
      const errorText = await response.text();
      return new Response(
        JSON.stringify({
          error: "Erro ao comunicar com a API do Gemini.",
          details: errorText,
        }),
        {
          status: response.status,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    const geminiData = await response.json() as any;
    const resultText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!resultText) {
      return new Response(
        JSON.stringify({
          error: "A resposta do Gemini veio em formato inesperado.",
          data: geminiData,
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    // Parse the structured text string and return it as JSON
    const parsedReport = JSON.parse(resultText.trim());

    return new Response(JSON.stringify(parsedReport), {
      status: 200,
      headers: { "Content-Type": "application/json;charset=UTF-8" },
    });
  } catch (error: any) {
    console.error("Cloudflare Pages AI Insights Error:", error);
    return new Response(
      JSON.stringify({
        error: "Erro interno no processamento dos Insights via Cloudflare Pages.",
        details: error?.message || error,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json;charset=UTF-8" },
      }
    );
  }
}
