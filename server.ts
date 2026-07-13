import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

/**
 * ============================================================================
 * AVISO IMPORTANTE DE ARQUITETURA (CLOUDFLARE PAGES vs SERVER.TS)
 * 
 * Este arquivo (server.ts) é usado EXCLUSIVAMENTE para desenvolvimento local 
 * e testes sandbox rodando na porta 3000 (via npm run dev).
 * 
 * Em ambiente de produção na Cloudflare Pages, o servidor Express NÃO é executado.
 * Ao invés disso, a Cloudflare Pages compila e executa as funções no diretório:
 * - /functions/api/ai/insights.ts
 * - /functions/api/reports/summary.ts
 * 
 * Mantemos estes dois endpoints duplicados aqui no Express para garantir que os
 * testes locais funcionem perfeitamente. Qualquer alteração de lógica deve ser
 * sincronizada com as respectivas Pages Functions.
 * ============================================================================
 */

// Initialize Gemini Client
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

// 1. Audit / Insight API route (Local Dev version)
app.post("/api/ai/insights", async (req, res) => {
  try {
    if (!ai) {
      return res.status(503).json({
        error: "Serviço de Inteligência Artificial indisponível no momento (chave de API não configurada).",
      });
    }

    const { products, sales, currentSession } = req.body;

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
    console.error("Gemini Insights Local Error:", error);
    return res.status(500).json({
      error: "Houve um erro interno ao processar a inteligência de negócios. Tente novamente mais tarde.",
      details: error?.message || error,
    });
  }
});

// 2. Report Summary API route (Local Dev version)
app.all("/api/reports/summary", async (req, res) => {
  try {
    const supabaseUrl = process.env.VITE_SUPABASE_URL;
    const expectedKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

    // Authorization check
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Missing or malformed Authorization header." });
    }

    const providedKey = authHeader.split(" ")[1];
    if (!expectedKey || providedKey !== expectedKey) {
      return res.status(401).json({ error: "Unauthorized. Invalid service role key." });
    }

    if (!supabaseUrl) {
      return res.status(500).json({ error: "Supabase URL is not configured in the local environment." });
    }

    const supabaseAdmin = createClient(supabaseUrl, expectedKey);

    // Fetch branches
    const { data: branches, error: bErr } = await supabaseAdmin
      .from("branches")
      .select("*");

    if (bErr) {
      return res.status(500).json({ error: "Error fetching branches", details: bErr });
    }

    // Fetch sales
    const { data: sales, error: sErr } = await supabaseAdmin
      .from("sales")
      .select("id, branch_id, total_amount, payment_method");

    if (sErr) {
      return res.status(500).json({ error: "Error fetching sales", details: sErr });
    }

    // Fetch products
    const { data: products, error: pErr } = await supabaseAdmin
      .from("products")
      .select("id, cost_price");

    if (pErr) {
      return res.status(500).json({ error: "Error fetching products", details: pErr });
    }

    // Fetch sale items
    const { data: saleItems, error: siErr } = await supabaseAdmin
      .from("sale_items")
      .select("sale_id, product_id, quantity");

    if (siErr) {
      return res.status(500).json({ error: "Error fetching sale items", details: siErr });
    }

    // Create cost maps
    const productCostMap = new Map<string, number>();
    if (products) {
      for (const p of products) {
        productCostMap.set(p.id, Number(p.cost_price) || 0);
      }
    }

    const saleItemsMap = new Map<string, any[]>();
    if (saleItems) {
      for (const item of saleItems) {
        if (!saleItemsMap.has(item.sale_id)) {
          saleItemsMap.set(item.sale_id, []);
        }
        saleItemsMap.get(item.sale_id)!.push(item);
      }
    }

    // Aggregations
    const branchReports = branches.map((branch) => {
      const branchSales = (sales || []).filter((s) => s.branch_id === branch.id);
      
      const salesByPaymentMethod = {
        dinheiro: 0,
        cartao: 0,
        pix: 0,
        outros: 0
      };

      let totalRevenue = 0;
      let totalCost = 0;

      for (const sale of branchSales) {
        const amount = Number(sale.total_amount) || 0;
        totalRevenue += amount;

        const method = (sale.payment_method || "").toLowerCase();
        if (method === "dinheiro") {
          salesByPaymentMethod.dinheiro += amount;
        } else if (method === "cartao" || method === "cartão") {
          salesByPaymentMethod.cartao += amount;
        } else if (method === "pix") {
          salesByPaymentMethod.pix += amount;
        } else {
          salesByPaymentMethod.outros += amount;
        }

        const items = saleItemsMap.get(sale.id) || [];
        for (const item of items) {
          const costPrice = productCostMap.get(item.product_id) || 0;
          totalCost += (Number(item.quantity) || 0) * costPrice;
        }
      }

      const margin = totalRevenue - totalCost;

      return {
        branch_id: branch.id,
        branch_name: branch.name,
        total_revenue: totalRevenue,
        total_cost: totalCost,
        margin: margin,
        sales_by_payment_method: salesByPaymentMethod,
      };
    });

    return res.json(branchReports);
  } catch (error: any) {
    console.error("Local Summary Report Error:", error);
    return res.status(500).json({
      error: "Internal server error calculating summary report.",
      details: error?.message || error,
    });
  }
});

// 3. Vite Dev Middleware & SPA configuration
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
