// API 1.60: ler o grupo e acompanhar as mudanças dele.
import { afterAll, beforeAll, expect, it } from "vitest";
import { criarCliente, type ArmazenamentoTokens, type EventoWebhook, type Grupo, type ParticipanteGrupo } from "../src";
import { CATALOGO_EVENTOS, contextoGrupo, contextoParticipantesGrupo } from "../src/catalogos";
import { criarNucleoFalso, type NucleoFalso } from "./nucleoFalso";
import { chaveTeste } from "./chaveTeste";

let nucleo: NucleoFalso;
beforeAll(async () => {
  nucleo = await criarNucleoFalso();
});
afterAll(() => nucleo.fechar());

const instalacoes: ArmazenamentoTokens = {
  obter: async companyId => ({
    accessToken: "acesso", refreshToken: "refresh", expiraEm: new Date(Date.now() + 3_600_000), escopos: [], companyId, instalacaoId: companyId
  }),
  salvar: async () => undefined
};
const ler = (evento: EventoWebhook["evento"], contexto?: EventoWebhook["contexto"]) => ({ evento, contexto });

it("grupo e participantes, esperando mais que o timeout do cliente", async () => {
  const grupo: Grupo = {
    conversaId: 9, contatoId: 4, whatsappId: 1, nome: "Obra 12", descricao: null, fotoUrl: null, totalParticipantes: 2,
    participa: true, administra: false, suspenso: false, deComunidade: false,
    regras: { soAdministradoresEnviam: false, soAdministradoresEditam: true, membrosAdicionam: false, aprovarEntrada: true },
    temporaria: { duracaoSegundos: 86400 }
  };
  const dados: ParticipanteGrupo[] = [{ id: "p_1", contatoId: null, nome: null, administrador: true, criador: true, daConexao: false }];
  nucleo.quando("GET", "/conversas/:id/grupo", (async () => {
    await new Promise(r => setTimeout(r, 250));
    return { status: 200, corpo: grupo } as never;
  }) as never);
  nucleo.quando("GET", "/conversas/:id/participantes", () => ({ status: 200, corpo: { dados } }));
  const e = criarCliente({ url: nucleo.url, clientId: "c", chave: chaveTeste, timeoutMs: 60, novasTentativas: 0, tokensInstalacao: instalacoes }).empresa(3);
  expect(await e.conversas.grupo(9)).toEqual(grupo);
  expect(nucleo.chamadas.at(-1)!.caminho).toBe("/conversas/9/grupo");
  expect((await e.conversas.participantes(9)).dados).toEqual(dados);
});

it("os dois eventos são da conversa e pedem conversas:ler", () => {
  for (const nome of ["grupo.atualizado", "grupo.participantes-alterados"] as const)
    expect(CATALOGO_EVENTOS[nome]).toMatchObject({ escopo: "conversas:ler", recursoTipo: "conversa" });
});

it("contextoGrupo: os campos; outro evento → null", () => {
  const contexto = { contatoId: 4, whatsappId: 1, campos: ["nome", "regras"] };
  expect(contextoGrupo(ler("grupo.atualizado", contexto))).toEqual(contexto);
  expect(contextoGrupo(ler("grupo.atualizado", {}))).toEqual({ contatoId: null, whatsappId: null, campos: [] });
  expect(contextoGrupo(ler("conversa.atualizada", contexto))).toBeNull();
});

it("contextoParticipantesGrupo: ação desconhecida e outro evento → null; item inválido fica de fora", () => {
  const participantes = [{ id: "p_1", contatoId: 7 }, { id: "p_2", contatoId: null }];
  const contexto = { contatoId: 4, whatsappId: 1, acao: "saiu", total: 2, participantes };
  expect(contextoParticipantesGrupo(ler("grupo.participantes-alterados", contexto))).toEqual(contexto);
  expect(contextoParticipantesGrupo(ler("grupo.participantes-alterados", { ...contexto, acao: "outra" }))).toBeNull();
  expect(contextoParticipantesGrupo(ler("grupo.atualizado", contexto))).toBeNull();
  const comLixo = { ...contexto, participantes: [null, { contatoId: 1 }, participantes[0]] as never };
  expect(contextoParticipantesGrupo(ler("grupo.participantes-alterados", comLixo))!.participantes).toEqual([participantes[0]]);
});
