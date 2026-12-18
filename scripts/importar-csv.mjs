// Importa a planilha "Links de produtos em lote" do painel de afiliados da Shopee
// para dados/shopee-manual.json.  Uso: node scripts/importar-csv.mjs caminho/da/planilha.csv
import { readFile, writeFile } from "node:fs/promises";

const CATS = [
  ["beleza", /cabelo|barba|maquia|bb cream|corretivo|óleo finalizador|pomada|antifrizz|pasta|hálito|perfume|sérum/i],
  ["auto", /carro|\bmoto\b|motocicleta|capacete|ferrament|chave catraca|soquete|parafusadeira|calibrador|cera|shampoo v-floc|vonixx|pretinho|porta do carro/i],
  ["esporte", /creatina|whey|garrafa|copo term|academia|suplement/i],
  ["eletronicos", /fone|bluetooth|led|ventilador|carregador|smartwatch|caixa de som/i],
  ["moda", /chinelo|sandalia|bota|camisa|camiseta|macaquinho|vestido|tênis|coturno/i],
  ["casa", /.*/]
];

function linhas(txt) {
  const out = []; let row = [], cell = "", q = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (q) { if (c === '"' && txt[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && txt[i + 1] === "\n") i++; row.push(cell); out.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out.filter(r => r.some(x => x.trim()));
}
const num = s => Number(String(s).replace(/[^\d,]/g, "").replace(",", ".")) || 0;
const vendas = s => { const m = String(s).toLowerCase().match(/([\d.,]+)\s*(mil|mi)?/); if (!m) return 0; const n = num(m[1]); return m[2] === "mi" ? n * 1e6 : m[2] === "mil" ? n * 1e3 : n; };

const arq = process.argv[2];
if (!arq) { console.error("Uso: node scripts/importar-csv.mjs planilha.csv"); process.exit(1); }
const [cab, ...rows] = linhas((await readFile(arq, "utf8")).replace(/^\uFEFF/, ""));
const col = nome => cab.findIndex(h => h.trim().toLowerCase() === nome.toLowerCase());
const C = { id: col("ID do Item"), nome: col("Nome do Item"), preco: col("Preço"), vendas: col("Vendas"), loja: col("Nome da Loja"), link: col("Link de Oferta"), img: col("Imagem") };

let atual = []; try { atual = JSON.parse(await readFile("dados/shopee-manual.json", "utf8")); } catch {}
const porId = new Map(atual.filter(p => p.id && p.id !== "sp-exemplo").map(p => [p.id, p]));
const nomesVistos = new Set();
for (const r of rows) {
  const nome = r[C.nome]?.trim(), link = r[C.link]?.trim();
  if (!nome || !/^https:\/\/s\.shopee\.com\.br\//.test(link)) continue;
  const chave = nome.toLowerCase().slice(0, 40);
  if (nomesVistos.has(chave)) continue; // mesmo produto de lojas diferentes
  nomesVistos.add(chave);
  const id = "sp-" + r[C.id].trim();
  porId.set(id, {
    ...porId.get(id), id, nome, cat: CATS.find(([, re]) => re.test(nome))[0],
    preco: num(r[C.preco]), vendidos: vendas(r[C.vendas]), vendidosTxt: r[C.vendas].trim(),
    loja_nome: r[C.loja]?.trim(), link, ...(C.img >= 0 && r[C.img] ? { img: r[C.img].trim() } : {}), ativo: true
  });
}
await writeFile("dados/shopee-manual.json", JSON.stringify([...porId.values()], null, 1));
console.log(`${porId.size} produtos em dados/shopee-manual.json`);
