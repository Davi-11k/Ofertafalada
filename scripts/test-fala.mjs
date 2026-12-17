// Bateria de testes da normalização do texto falado.
// Rode com: npm run test:fala
import assert from "node:assert";
import { normalizeSpokenText, buildScript, emptyDesign } from "../src/lib/oferta.ts";

const cases = [
  // O caso real: preço do folheto com "/un" não pode virar "u" no final.
  ["Coxinha da asa temperada R$ 15,99/un", "Coxinha da asa temperada quinze e noventa e nove"],
  ["Coxinha da asa temperada: quinze e noventa e nove un", "Coxinha da asa temperada: quinze e noventa e nove"],
  ["Frango inteiro R$ 9,99/kg", "Frango inteiro nove e noventa e nove o quilo"],
  ["Leite integral R$ 4,99/L", "Leite integral quatro e noventa e nove o litro"],
  ["Ovos brancos R$ 12,99/dz", "Ovos brancos doze e noventa e nove a dúzia"],
  ["Consórcio R$ 499,90/mês", "Consórcio quatrocentos e noventa e nove e noventa por mês"],
  ["50% OFF só até 20/12", "Cinquenta por cento de desconto só até dia vinte"],
  ["Botijão P13 R$ 110,00", "Botijão P treze cento e dez reais"],
  ["Arroz 5kg por R$ 21,90/pct", "Arroz cinco quilos por vinte e um e noventa o pacote"],
  ["Refrigerante 2L R$ 7,49", "Refrigerante dois litros sete e quarenta e nove"],
];

let failed = 0;
for (const [input, expected] of cases) {
  const got = normalizeSpokenText(input);
  try {
    assert.strictEqual(got, expected);
    console.log("OK  ", input, "->", got);
  } catch {
    failed++;
    console.log("FALHOU", input, "\n  esperado:", expected, "\n  obtido:  ", got);
  }
}

const script = buildScript(
  { name: "Mercadinho Bom Preço", niche: "mercado", whatsapp: "(11) 98765-4321", address: "", hours: "", logo: "", brandColor: "#075E3B" },
  [{ id: "1", name: "Coxinha da asa temperada", price: "15,99", oldPrice: "", unit: "un", photo: "", photoMode: "cover", callout: "" }],
  { ...emptyDesign },
);
console.log("\nRoteiro automático:", script);
assert.ok(!/\bun\b|\/|\bR\$/.test(script), "roteiro não pode ter unidade abreviada nem símbolo");
assert.ok(script.includes("quinze e noventa e nove"), "preço falado limpo");

if (failed) {
  console.error(`\n${failed} caso(s) falharam.`);
  process.exit(1);
}
console.log("\nTodos os casos passaram: preço falado certo, sem letra no final.");
