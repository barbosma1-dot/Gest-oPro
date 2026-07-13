import { createClient } from "@supabase/supabase-js";

export async function onRequest(context: {
  request: Request;
  env: {
    VITE_SUPABASE_URL?: string;
    VITE_SUPABASE_ANON_KEY?: string;
    SUPABASE_SERVICE_ROLE_KEY?: string;
  };
}) {
  try {
    const serviceRoleKey = context.env.SUPABASE_SERVICE_ROLE_KEY || context.env.VITE_SUPABASE_ANON_KEY;
    const supabaseUrl = context.env.VITE_SUPABASE_URL;

    // 1. Authorization check
    const authHeader = context.request.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Missing or malformed Authorization header." }),
        {
          status: 401,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    const providedKey = authHeader.split(" ")[1];
    
    // We validate against SUPABASE_SERVICE_ROLE_KEY if set, otherwise fallback to VITE_SUPABASE_ANON_KEY for development
    const expectedKey = context.env.SUPABASE_SERVICE_ROLE_KEY || context.env.VITE_SUPABASE_ANON_KEY;
    if (!expectedKey || providedKey !== expectedKey) {
      return new Response(
        JSON.stringify({ error: "Unauthorized. Invalid service role key." }),
        {
          status: 401,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    if (!supabaseUrl) {
      return new Response(
        JSON.stringify({ error: "Supabase URL is not configured in the environment." }),
        {
          status: 500,
          headers: { "Content-Type": "application/json;charset=UTF-8" },
        }
      );
    }

    // 2. Initialize Supabase Admin Client
    const supabaseAdmin = createClient(supabaseUrl, expectedKey);

    // 3. Fetch data from Supabase
    // Fetch all branches
    const { data: branches, error: bErr } = await supabaseAdmin
      .from("branches")
      .select("*");

    if (bErr) {
      return new Response(
        JSON.stringify({ error: "Error fetching branches", details: bErr }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Fetch all sales
    const { data: sales, error: sErr } = await supabaseAdmin
      .from("sales")
      .select("id, branch_id, total_amount, payment_method");

    if (sErr) {
      return new Response(
        JSON.stringify({ error: "Error fetching sales", details: sErr }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Fetch all products to match cost_price
    const { data: products, error: pErr } = await supabaseAdmin
      .from("products")
      .select("id, cost_price");

    if (pErr) {
      return new Response(
        JSON.stringify({ error: "Error fetching products", details: pErr }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Fetch all sale items to calculate cost of sold goods (COGS)
    const { data: saleItems, error: siErr } = await supabaseAdmin
      .from("sale_items")
      .select("sale_id, product_id, quantity");

    if (siErr) {
      return new Response(
        JSON.stringify({ error: "Error fetching sale items", details: siErr }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create a product cost map for fast O(1) lookups
    const productCostMap = new Map<string, number>();
    if (products) {
      for (const p of products) {
        productCostMap.set(p.id, Number(p.cost_price) || 0);
      }
    }

    // Map sale items to their sales for quick access
    const saleItemsMap = new Map<string, any[]>();
    if (saleItems) {
      for (const item of saleItems) {
        if (!saleItemsMap.has(item.sale_id)) {
          saleItemsMap.set(item.sale_id, []);
        }
        saleItemsMap.get(item.sale_id)!.push(item);
      }
    }

    // 4. Aggregate data by branch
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

        // Group by payment method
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

        // Calculate cost for this sale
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

    return new Response(JSON.stringify(branchReports), {
      status: 200,
      headers: {
        "Content-Type": "application/json;charset=UTF-8",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error: any) {
    console.error("Summary Report Function Error:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error calculating summary report.",
        details: error?.message || error,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json;charset=UTF-8" },
      }
    );
  }
}
