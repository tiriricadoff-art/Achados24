// Robô que busca ofertas na API oficial de afiliados da Shopee e grava ofertas.json.
// Roda sozinho no GitHub (veja .github/workflows/atualizar.yml).
// Precisa de duas variáveis secretas: SHOPEE_APP_ID e SHOPEE_SECRET.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql";
const APP_ID = process.env.SHOPEE_APP_ID;
const SECRET = process.env.SHOPEE_SECRET;

const lerJson = async (f, padrao) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return padrao; } };

async function shopee(query, variables) {
  const payload = JSON.stringify({ query, variables });
  const ts = Math.floor(Date.now() / 1000);
  const sig = createHash("sha256").update(APP_ID + ts + payload + SECRET).digest("hex");
  const r = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `SHA256 Credential=${APP_ID}, Timestamp=${ts}, Signature=${sig}` },
    body: payload
  });
  const j = await r.json();
  if (j.errors?.length) throw new Error(JSON.stringify(j.errors));
  return j.data;
}

const Q = `query($keyword:String,$sortType:Int,$page:Int,$limit:Int){
  productOfferV2(keyword:$keyword,sortType:$sortType,page:$page,limit:$limit){
    nodes{ itemId productName priceMin priceMax priceDiscountRate imageUrl offerLink ratingStar sales shopName }
  }
}`;

const num = v => Number(String(v ?? "").replace(",", ".")) || 0;

async function main() {
  const cfg = await lerJson("dados/categorias.json", { categorias: {}, porBusca: 12 });
  const hist = await lerJson("dados/historico.json", {});
  const ativos = l => l.filter(p => p.ativo !== false && p.link);
  const ml = ativos(await lerJson("dados/mercadolivre.json", []));
  const spManual = ativos(await lerJson("dados/shopee-manual.json", []));
  const vistos = new Map();

  if (!APP_ID || !SECRET) {
    console.log("Sem SHOPEE_APP_ID/SHOPEE_SECRET: pulando a busca automática, usando só os produtos da planilha.");
  } else {
    for (const [cat, buscas] of Object.entries(cfg.categorias)) {
      for (const keyword of buscas) {
        try {
          // sortType 2 = mais vendidos
          const d = await shopee(Q, { keyword, sortType: 2, page: 1, limit: cfg.porBusca || 12 });
          for (const n of d.productOfferV2?.nodes || []) {
            const id = "sp-" + n.itemId;
            if (vistos.has(id)) continue;
            const preco = num(n.priceMin);
            const desc = num(n.priceDiscountRate);
            if (!preco) continue;
            vistos.set(id, {
              id, nome: n.productName, cat, loja: "shopee", preco,
              de: desc > 0 ? Math.round(preco / (1 - desc / 100) * 100) / 100 : preco,
              nota: Math.round(num(n.ratingStar) * 10) / 10, vendidos: num(n.sales),
              img: n.imageUrl, link: n.offerLink, loja_nome: n.shopName
            });
          }
        } catch (e) { console.error(`Falha na busca "${keyword}":`, e.message); }
        await new Promise(r => setTimeout(r, 400));
      }
    }
  }

  for (const p of spManual) vistos.set(p.id, { ...p, loja: "shopee" });
  for (const p of ml) vistos.set(p.id, { ...p, loja: "ml" });

  // histórico de preço (1 registro por dia, últimos 30)
  const hoje = new Date().toISOString().slice(0, 10);
  const primeiro = await lerJson("dados/primeira-vez.json", {});
  const ofertas = [...vistos.values()].map(o => {
    const h = (hist[o.id] ||= []);
    if (h.at(-1)?.[0] === hoje) h.at(-1)[1] = o.preco; else h.push([hoje, o.preco]);
    if (h.length > 30) h.splice(0, h.length - 30);
    const postado = (primeiro[o.id] ||= new Date().toISOString());
    return { ...o, postado, hist: h.map(x => x[1]) };
  });
  for (const id of Object.keys(hist)) if (!vistos.has(id)) { delete hist[id]; delete primeiro[id]; }

  // destaques do dia: maiores descontos com boa nota, completando com os mais vendidos
  const desc = o => o.de > o.preco ? (o.de - o.preco) / o.de : 0;
  const dest = ofertas.filter(o => o.nota >= 4.5 && desc(o) > 0).sort((a, b) => desc(b) - desc(a)).slice(0, 3);
  for (const o of [...ofertas].sort((a, b) => (b.vendidos || 0) - (a.vendidos || 0))) if (dest.length < 3 && !dest.includes(o)) dest.push(o);
  dest.forEach(o => { o.relampago = true; });

  if (!ofertas.length) { console.log("Nenhuma oferta nova; mantendo o arquivo atual."); return; }
  await writeFile("ofertas.json", JSON.stringify({ atualizado: new Date().toISOString(), ofertas }, null, 1));
  await writeFile("dados/historico.json", JSON.stringify(hist));
  await writeFile("dados/primeira-vez.json", JSON.stringify(primeiro));
  console.log(`Gravadas ${ofertas.length} ofertas.`);
}
main().catch(e => { console.error(e); process.exit(1); });
