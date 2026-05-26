import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini Client with proper HTTP telemetry headers
const gApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (gApiKey) {
  ai = new GoogleGenAI({
    apiKey: gApiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// 1. Audit / Insight API route
app.post("/api/ai/insights", async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: "Serviço de Inteligência Artificial indisponível no momento (chave de API não configurada).",
      });
    }

    const { products, sales, sessions, currentSession } = req.body;

    // Build the diagnostic prompt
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

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "Você é um consultor de negócios sênior focado em eficiência tática, lucratividade e gestão de estoque de lanchonetes e livrarias.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: "Resumo executivo profissional de 3 a 4 frases avaliando a saúde financeira do negócio e comportamento do cliente.",
            },
            alerts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Alertas críticos importantes, tais como estoque de segurança violado, margens de lucro espremidas, ou problemas de fechamento.",
            },
            salesProjections: {
              type: Type.STRING,
              description: "Análise preditiva do volume de vendas, tendências de métodos de pagamento preferidos e horário de pico.",
            },
            pricingSuggestions: {
              type: Type.ARRAY,
              description: "Sugestões específicas de reajuste ou refinamento de preço para produtos específicos.",
              items: {
                type: Type.OBJECT,
                properties: {
                  productName: { type: Type.STRING },
                  currentPrice: { type: Type.NUMBER },
                  suggestedPrice: { type: Type.NUMBER },
                  reason: { type: Type.STRING, description: "Explicação econômica de custo/venda para apoiar o aumento/ajuste." },
                },
                required: ["productName", "currentPrice", "suggestedPrice", "reason"],
              },
            },
            promotionalIdeas: {
              type: Type.ARRAY,
              description: "Combos promocionais ou ideias de queima de estoque para produtos estagnados ou de alta margem.",
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  expectedBenefit: { type: Type.STRING },
                },
                required: ["title", "description", "expectedBenefit"],
              },
            },
            actionSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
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
    });

    const results = response.text ? JSON.parse(response.text.trim()) : {};
    return res.json(results);
  } catch (error: any) {
    console.error("Gemini Insights Error:", error);
    return res.status(500).json({
      error: "Houve um erro interno ao processar a inteligência de negócios. Tente novamente mais tarde.",
      details: error?.message || error,
    });
  }
});

// 2. Vite Dev Middleware & SPA configuration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Gestão Pro Fullstack] Servidor rodando na porta ${PORT}`);
  });
}

startServer();
